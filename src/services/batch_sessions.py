"""Nghiệp vụ Chạy đa nhóm song song, Báo cáo tổng hợp (BE-10) và So sánh A/B 2 phiên (BE-11)."""

from __future__ import annotations

import logging
import math
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor, as_completed
from uuid import uuid4

from sqlalchemy import bindparam, text
from sqlalchemy.engine import Connection

from src.models.schemas import (
    AggregateReportRead,
    BatchGroupRead,
    BatchRunRead,
    BatchRunRequest,
    CompareSessionSnapshot,
    DecisionBreakdown,
    ReportPoint,
    ReportRead,
    SessionCompareRead,
    SessionRead,
)
from src.services.session_reports import generate_report
from src.services.session_store import Viewer, estimate_cost_usd, owned_session, transaction

logger = logging.getLogger(__name__)

_MAX_TOP_POINTS = 5
_PERSONAS_EXIST = text("SELECT id FROM public.personas WHERE id IN :ids").bindparams(
    bindparam("ids", expanding=True)
)


class BatchValidationError(ValueError):
    """Dữ liệu đầu vào của batch không hợp lệ (trùng Persona, thiếu Persona, sai số lượng)."""


class BatchCampaignNotFoundError(LookupError):
    """Không tìm thấy Campaign thuộc quyền truy cập hoặc Campaign đang bị xóa mềm."""


class BatchSessionsNotFoundError(LookupError):
    """Campaign chưa có phiên thảo luận nào để tổng hợp báo cáo."""


class BatchStillRunningError(RuntimeError):
    """Một hoặc nhiều nhóm trong đợt thảo luận vẫn chưa kết thúc."""


def split_persona_groups(persona_ids: list[int]) -> list[list[int]]:
    """Chia danh sách 6–15 Persona thành 2–3 nhóm cân bằng, đảm bảo mỗi nhóm có đúng 3–5 người.

    Quy tắc chia toán học:
    - Tổng 6..10 Persona -> ceil(N / 5) = 2 nhóm (VD: 6 -> [3, 3]; 7 -> [4, 3]; 9 -> [5, 4]; 10 -> [5, 5]).
    - Tổng 11..15 Persona -> ceil(N / 5) = 3 nhóm (VD: 11 -> [4, 4, 3]; 12 -> [4, 4, 4]; 15 -> [5, 5, 5]).
    """
    total = len(persona_ids)
    if total < 6 or total > 15:
        raise BatchValidationError("Chạy đa nhóm yêu cầu từ 6 đến 15 Persona.")
    if len(set(persona_ids)) != total:
        raise BatchValidationError("Mỗi Persona trong đợt chạy đa nhóm chỉ được chọn một lần.")

    num_groups = math.ceil(total / 5)  # Luôn bằng 2 hoặc 3 với 6 <= total <= 15
    base_size, remainder = divmod(total, num_groups)

    groups: list[list[int]] = []
    cursor = 0
    for idx in range(num_groups):
        size = base_size + (1 if idx < remainder else 0)
        groups.append(list(persona_ids[cursor : cursor + size]))
        cursor += size
    return groups


def create_batch_sessions(
    conn: Connection,
    *,
    campaign_id: int,
    actor: Viewer,
    request: BatchRunRequest,
) -> BatchRunRead:
    """Xác thực quyền sở hữu, chia 6–15 Persona thành 2–3 phiên con và đánh dấu running trong 1 transaction."""
    camp_row = (
        conn.execute(
            text("""
                SELECT id, persona_ids
                FROM public.campaigns
                WHERE id = :id AND (user_id = :owner OR :is_admin) AND deleted_at IS NULL
                FOR UPDATE
            """),
            {"id": campaign_id, "owner": actor.user_id, "is_admin": actor.role == "admin"},
        )
        .mappings()
        .one_or_none()
    )
    if camp_row is None:
        raise BatchCampaignNotFoundError("Không tìm thấy Campaign.")

    chosen_ids = (
        [int(pid) for pid in request.persona_ids]
        if request.persona_ids is not None
        else [int(pid) for pid in (camp_row["persona_ids"] or [])]
    )
    groups = split_persona_groups(chosen_ids)

    # Kiểm tra toàn bộ Persona tồn tại thực tế trong bảng public.personas.
    found_ids = set(conn.execute(_PERSONAS_EXIST, {"ids": chosen_ids}).scalars())
    if missing := sorted(set(chosen_ids) - found_ids):
        raise BatchValidationError(f"Persona không tồn tại: {missing}.")

    # Cập nhật campaigns.persona_ids lên tập 6–15 người để FE mở nhãn & tab Báo cáo đa nhóm.
    conn.execute(
        text("UPDATE public.campaigns SET persona_ids = :ids WHERE id = :id"),
        {"id": campaign_id, "ids": chosen_ids},
    )

    batch_id = uuid4().hex
    created_sessions: list[SessionRead] = []
    created_groups: list[BatchGroupRead] = []

    for group_idx, group_pids in enumerate(groups, start=1):
        # Dùng cùng công thức ước tính ngân sách chuẩn với phiên đơn cho từng nhóm con 3–5 người.
        default_tokens = int(len(group_pids) * request.rounds * 4000 * 1.3 + 2000)
        effective_tokens = (
            int(request.max_tokens_per_session)
            if request.max_tokens_per_session is not None
            else default_tokens
        )
        cost = estimate_cost_usd(effective_tokens)

        sess_row = (
            conn.execute(
                text("""
                    INSERT INTO public.sessions (
                        campaign_id, rounds, estimated_tokens, estimated_cost_usd,
                        budget_confirmed, status, persona_ids, batch_id
                    )
                    VALUES (
                        :campaign_id, :rounds, :tokens, :cost,
                        true, 'running', :persona_ids, :batch_id
                    )
                    RETURNING *
                """),
                {
                    "campaign_id": campaign_id,
                    "rounds": request.rounds,
                    "tokens": effective_tokens,
                    "cost": cost,
                    "persona_ids": group_pids,
                    "batch_id": batch_id,
                },
            )
            .mappings()
            .one()
        )
        sess = SessionRead.model_validate(sess_row)
        created_sessions.append(sess)
        created_groups.append(
            BatchGroupRead(
                group_index=group_idx,
                session_id=sess.id,
                persona_ids=list(group_pids),
            )
        )

    return BatchRunRead(
        campaign_id=campaign_id,
        batch_id=batch_id,
        total_groups=len(created_groups),
        total_personas=len(chosen_ids),
        groups=created_groups,
        sessions=created_sessions,
    )


def run_batch_workers_parallel(worker: Callable[[int], None], session_ids: list[int]) -> None:
    """Chạy song song tất cả worker của một đợt batch trên các luồng độc lập."""
    if not session_ids:
        return
    with ThreadPoolExecutor(max_workers=len(session_ids)) as executor:
        futures = {executor.submit(worker, sid): sid for sid in session_ids}
        for future in as_completed(futures):
            sid = futures[future]
            try:
                future.result()
            except Exception as exc:  # noqa: BLE001
                logger.error("Batch worker cho session %s gặp lỗi ngoài dự kiến: %s", sid, type(exc).__name__)


def _merge_top_points(point_lists: list[list[ReportPoint]], limit: int = _MAX_TOP_POINTS) -> list[ReportPoint]:
    """Gộp và xếp hạng các nhận định khen/chê trùng ý giữa các nhóm theo tần suất xuất hiện & số trích dẫn."""
    buckets: dict[str, dict[str, object]] = {}
    for points in point_lists:
        seen_in_group: set[str] = set()
        for item in points:
            cleaned_text = item.point.strip()
            if not cleaned_text:
                continue
            norm_key = " ".join(cleaned_text.lower().split())
            entry = buckets.get(norm_key)
            if entry is None:
                entry = {
                    "point": cleaned_text,
                    "citations": [],
                    "group_hits": 0,
                }
                buckets[norm_key] = entry

            if norm_key not in seen_in_group:
                entry["group_hits"] = int(entry["group_hits"]) + 1
                seen_in_group.add(norm_key)

            existing_cids = list(entry["citations"])  # type: ignore[arg-type]
            existing_set = {str(c) for c in existing_cids}
            for cid in item.citations:
                if str(cid) not in existing_set:
                    existing_cids.append(cid)
                    existing_set.add(str(cid))
            entry["citations"] = existing_cids

    # Ưu tiên ý kiến xuất hiện ở nhiều nhóm thảo luận độc lập nhất, sau đó đến số lượng trích dẫn.
    ranked = sorted(
        buckets.values(),
        key=lambda e: (-int(e["group_hits"]), -len(list(e["citations"]))),  # type: ignore[arg-type]
    )
    return [
        ReportPoint(point=str(item["point"]), citations=list(item["citations"]))  # type: ignore[arg-type]
        for item in ranked[:limit]
    ]


def build_campaign_aggregate_report(campaign_id: int, actor: Viewer) -> AggregateReportRead:
    """Tổng hợp báo cáo của toàn bộ các nhóm thuộc đợt batch mới nhất của Campaign."""
    with transaction() as conn:
        camp = (
            conn.execute(
                text("""
                    SELECT id, persona_ids
                    FROM public.campaigns
                    WHERE id = :id AND (user_id = :owner OR :is_admin)
                """),
                {"id": campaign_id, "owner": actor.user_id, "is_admin": actor.role == "admin"},
            )
            .mappings()
            .one_or_none()
        )
        if camp is None:
            raise BatchCampaignNotFoundError("Không tìm thấy Campaign.")

        # Ưu tiên lấy các phiên thuộc đợt run-batch mới nhất của Campaign.
        latest_batch_id = conn.execute(
            text("""
                SELECT batch_id FROM public.sessions
                WHERE campaign_id = :id AND batch_id IS NOT NULL
                ORDER BY id DESC LIMIT 1
            """),
            {"id": campaign_id},
        ).scalar_one_or_none()

        if latest_batch_id is not None:
            rows = (
                conn.execute(
                    text("""
                        SELECT id, status, COALESCE(persona_ids, ARRAY[]::integer[]) AS persona_ids
                        FROM public.sessions
                        WHERE campaign_id = :id AND batch_id = :batch_id
                        ORDER BY id ASC
                    """),
                    {"id": campaign_id, "batch_id": latest_batch_id},
                )
                .mappings()
                .all()
            )
        else:
            # Fallback: nếu chưa chạy qua run-batch, gộp tất cả các phiên đã chạy của Campaign (bỏ phiên nháp 'created').
            rows = (
                conn.execute(
                    text("""
                        SELECT id, status, COALESCE(persona_ids, :camp_pids) AS persona_ids
                        FROM public.sessions
                        WHERE campaign_id = :id AND status <> 'created'
                        ORDER BY id ASC
                    """),
                    {"id": campaign_id, "camp_pids": list(camp["persona_ids"] or [])},
                )
                .mappings()
                .all()
            )

    if not rows:
        raise BatchSessionsNotFoundError("Chiến dịch chưa có phiên thảo luận nào hoàn tất để tổng hợp.")

    unfinished = [r for r in rows if r["status"] in ("created", "running")]
    if unfinished:
        done_count = len(rows) - len(unfinished)
        raise BatchStillRunningError(
            f"Các nhóm thảo luận vẫn đang chạy ({done_count}/{len(rows)} nhóm hoàn tất). Vui lòng thử lại sau."
        )

    session_ids = [int(r["id"]) for r in rows]
    distinct_personas: set[int] = set()
    total_speaker_slots = 0
    for r in rows:
        pids = [int(x) for x in (r["persona_ids"] or [])]
        distinct_personas.update(pids)
        total_speaker_slots += len(pids)
    total_personas = len(distinct_personas) or total_speaker_slots or len(camp["persona_ids"] or [])

    # Lấy (hoặc tạo nếu chưa cache) ReportRead cho từng nhóm ngoài transaction khóa.
    reports: list[ReportRead] = [generate_report(sid) for sid in session_ids]

    total_buy = sum(rep.decision_breakdown.buy for rep in reports)
    total_consider = sum(rep.decision_breakdown.consider for rep in reports)
    total_not_buy = sum(rep.decision_breakdown.not_buy for rep in reports)
    total_decisions = total_buy + total_consider + total_not_buy

    weighted_intent = round(total_buy / total_decisions * 100, 1) if total_decisions > 0 else 0.0
    avg_group_intent = round(sum(rep.purchase_intent_rate for rep in reports) / len(reports), 1)

    return AggregateReportRead(
        campaign_id=campaign_id,
        batch_id=latest_batch_id,
        session_ids=session_ids,
        total_groups=len(reports),
        total_sessions=len(reports),
        total_personas=total_personas,
        purchase_intent_rate=weighted_intent,
        average_purchase_intent_rate=avg_group_intent,
        decision_breakdown=DecisionBreakdown(
            buy=total_buy,
            consider=total_consider,
            not_buy=total_not_buy,
        ),
        top_pros=_merge_top_points([rep.pros for rep in reports]),
        top_cons=_merge_top_points([rep.cons for rep in reports]),
    )


def _normalize_point(text_value: str) -> str:
    return " ".join(text_value.strip().lower().split())


def compare_two_sessions(session_a_id: int, session_b_id: int, actor: Viewer) -> SessionCompareRead:
    """Đối chiếu báo cáo A/B giữa hai phiên thảo luận thuộc quyền xem của người dùng (US-08)."""
    with transaction() as conn:
        sess_a = owned_session(conn, session_a_id, actor)
        if sess_a is None:
            raise LookupError(f"Không tìm thấy phiên #{session_a_id}.")
        sess_b = owned_session(conn, session_b_id, actor)
        if sess_b is None:
            raise LookupError(f"Không tìm thấy phiên #{session_b_id}.")

        if sess_a.status in ("created", "running") or sess_b.status in ("created", "running"):
            raise BatchStillRunningError("Cả hai phiên cần kết thúc trước khi so sánh A/B.")

        camp_rows = {
            int(row["sid"]): dict(row)
            for row in conn.execute(
                text("""
                    SELECT s.id AS sid, c.id AS campaign_id, c.product_name, c.price, c.message
                    FROM public.sessions s
                    JOIN public.campaigns c ON c.id = s.campaign_id
                    WHERE s.id IN (:a, :b)
                """),
                {"a": session_a_id, "b": session_b_id},
            ).mappings()
        }

    report_a = generate_report(session_a_id)
    report_b = generate_report(session_b_id)

    meta_a = camp_rows[session_a_id]
    meta_b = camp_rows[session_b_id]

    delta = round(report_b.purchase_intent_rate - report_a.purchase_intent_rate, 1)
    if delta > 0:
        winner = "b"
        conclusion = (
            f"Phiên B (#{session_b_id} • {meta_b['price']}) có tỷ lệ muốn mua cao hơn "
            f"Phiên A (#{session_a_id} • {meta_a['price']}) +{delta}%."
        )
    elif delta < 0:
        winner = "a"
        conclusion = (
            f"Phiên A (#{session_a_id} • {meta_a['price']}) có tỷ lệ muốn mua cao hơn "
            f"Phiên B (#{session_b_id} • {meta_b['price']}) +{abs(delta)}%."
        )
    else:
        winner = "tie"
        conclusion = (
            f"Hai phiên A (#{session_a_id}) và B (#{session_b_id}) có tỷ lệ muốn mua tương đương nhau "
            f"({report_a.purchase_intent_rate}%)."
        )

    pros_norm_a = {_normalize_point(p.point) for p in report_a.pros}
    cons_norm_a = {_normalize_point(c.point) for c in report_a.cons}
    pros_norm_b = {_normalize_point(p.point) for p in report_b.pros}
    cons_norm_b = {_normalize_point(c.point) for c in report_b.cons}

    unique_pros_a = [p.point for p in report_a.pros if _normalize_point(p.point) not in pros_norm_b]
    unique_cons_a = [c.point for c in report_a.cons if _normalize_point(c.point) not in cons_norm_b]
    unique_pros_b = [p.point for p in report_b.pros if _normalize_point(p.point) not in pros_norm_a]
    unique_cons_b = [c.point for c in report_b.cons if _normalize_point(c.point) not in cons_norm_a]

    return SessionCompareRead(
        session_a=CompareSessionSnapshot(
            session_id=session_a_id,
            campaign_id=meta_a["campaign_id"],
            product_name=meta_a["product_name"],
            price=meta_a["price"],
            message=meta_a["message"],
            purchase_intent_rate=report_a.purchase_intent_rate,
            overall_sentiment=report_a.overall_sentiment,
            decision_breakdown=report_a.decision_breakdown,
            pros=report_a.pros,
            cons=report_a.cons,
        ),
        session_b=CompareSessionSnapshot(
            session_id=session_b_id,
            campaign_id=meta_b["campaign_id"],
            product_name=meta_b["product_name"],
            price=meta_b["price"],
            message=meta_b["message"],
            purchase_intent_rate=report_b.purchase_intent_rate,
            overall_sentiment=report_b.overall_sentiment,
            decision_breakdown=report_b.decision_breakdown,
            pros=report_b.pros,
            cons=report_b.cons,
        ),
        purchase_intent_delta=delta,
        winner=winner,
        conclusion=conclusion,
        unique_pros_a=unique_pros_a,
        unique_cons_a=unique_cons_a,
        unique_pros_b=unique_pros_b,
        unique_cons_b=unique_cons_b,
    )
