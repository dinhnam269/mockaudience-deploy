"""Router cho Chạy đa nhóm song song, Báo cáo gộp (BE-10) và So sánh A/B phiên (BE-11)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Body, HTTPException, Path, Query, Request
from sqlalchemy.exc import ArgumentError, InterfaceError, OperationalError, TimeoutError

from src.api.session_budget import CONFLICT, ERRORS, Actor, api_transaction
from src.config import get_settings
from src.models.schemas import (
    AggregateReportRead,
    BatchRunRead,
    BatchRunRequest,
    SessionCompareRead,
)
from src.services import batch_sessions
from src.services.session_reports import EmptyTranscriptError, ExtractionError, ReportPendingError

router = APIRouter()
ResourceId = Annotated[int, Path(ge=1, le=2_147_483_647)]
QuerySessionId = Annotated[int, Query(ge=1, le=2_147_483_647)]


@router.post(
    "/campaigns/{id}/run-batch",
    tags=["Campaigns"],
    response_model=BatchRunRead,
    status_code=202,
    responses={**ERRORS, 422: {"description": "Danh sách Persona không hợp lệ cho chế độ đa nhóm"}},
)
def run_campaign_batch(
    id: ResourceId,
    actor: Actor,
    request: Request,
    tasks: BackgroundTasks,
    payload: Annotated[BatchRunRequest | None, Body()] = None,
) -> BatchRunRead:
    """Chia 6–15 Persona thành 2–3 nhóm (3–5 người/nhóm) và khởi chạy song song tất cả các phiên."""
    worker = getattr(request.app.state, "run_session", None)
    if worker is None:
        raise HTTPException(503, "Worker phiên chưa sẵn sàng.")
    if not get_settings().openai_api_key.strip():
        raise HTTPException(503, "Chưa cấu hình model cho phiên.")

    effective_payload = payload or BatchRunRequest()
    with api_transaction(actor) as conn:
        try:
            batch_result = batch_sessions.create_batch_sessions(
                conn,
                campaign_id=id,
                actor=actor,
                request=effective_payload,
            )
        except batch_sessions.BatchCampaignNotFoundError as exc:
            raise HTTPException(404, str(exc)) from exc
        except batch_sessions.BatchValidationError as exc:
            raise HTTPException(422, str(exc)) from exc

    session_ids = [int(sess.id) for sess in batch_result.sessions]
    # Đưa 1 task điều phối chạy ThreadPoolExecutor để các nhóm thực thi song song thực sự.
    tasks.add_task(batch_sessions.run_batch_workers_parallel, worker, session_ids)
    return batch_result


@router.get(
    "/campaigns/{id}/aggregate-report",
    tags=["Campaigns"],
    response_model=AggregateReportRead,
    responses={**ERRORS, 409: CONFLICT, 502: {"description": "Insight Extractor chưa tạo được báo cáo"}},
)
def get_campaign_aggregate_report(id: ResourceId, actor: Actor) -> AggregateReportRead:
    """Trả báo cáo tổng hợp đa nhóm (% muốn mua, decision_breakdown, top pros/cons) của Campaign."""
    # Xác thực người dùng trước khi tổng hợp.
    with api_transaction(actor):
        pass

    try:
        return batch_sessions.build_campaign_aggregate_report(id, actor)
    except (
        batch_sessions.BatchCampaignNotFoundError,
        batch_sessions.BatchSessionsNotFoundError,
        EmptyTranscriptError,
    ) as exc:
        raise HTTPException(404, str(exc) or "Chưa có dữ liệu phiên thảo luận để tổng hợp.") from exc
    except (batch_sessions.BatchStillRunningError, ReportPendingError) as exc:
        raise HTTPException(409, str(exc) or "Báo cáo đa nhóm đang được tổng hợp. Vui lòng thử lại.") from exc
    except ExtractionError as exc:
        raise HTTPException(502, "Chưa tạo được báo cáo cho một hoặc nhiều nhóm. Vui lòng thử lại.") from exc
    except (ArgumentError, InterfaceError, OperationalError, TimeoutError) as exc:
        raise HTTPException(503, "PostgreSQL tạm thời không khả dụng.") from exc


@router.get(
    "/sessions/compare",
    tags=["Sessions"],
    response_model=SessionCompareRead,
    responses={**ERRORS, 409: CONFLICT, 502: {"description": "Insight Extractor chưa tạo được báo cáo"}},
)
def compare_sessions(
    a: QuerySessionId,
    b: QuerySessionId,
    actor: Actor,
) -> SessionCompareRead:
    """So sánh A/B cạnh nhau giữa 2 phiên thảo luận (US-08: chênh lệch % muốn mua & điểm khen/chê khác biệt)."""
    with api_transaction(actor):
        pass

    try:
        return batch_sessions.compare_two_sessions(a, b, actor)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from exc
    except (batch_sessions.BatchStillRunningError, ReportPendingError) as exc:
        raise HTTPException(409, str(exc) or "Phiên thảo luận chưa kết thúc hoặc báo cáo đang được tạo.") from exc
    except EmptyTranscriptError as exc:
        raise HTTPException(404, "Một trong hai phiên chưa có tin nhắn để tạo báo cáo.") from exc
    except ExtractionError as exc:
        raise HTTPException(502, "Chưa tạo được báo cáo để so sánh. Vui lòng thử lại.") from exc
    except (ArgumentError, InterfaceError, OperationalError, TimeoutError) as exc:
        raise HTTPException(503, "PostgreSQL tạm thời không khả dụng.") from exc
