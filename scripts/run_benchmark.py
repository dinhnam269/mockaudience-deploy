"""Chạy 2 thí nghiệm benchmark cho MockAudience: Human-vs-AI và Price Sensitivity.

1. Human-vs-AI Benchmark:
   - Đọc `data/benchmark_human_baseline.json` (2 sản phẩm thật + baseline người thật).
   - Chạy `focus_group_graph` + `extract_insights` trực tiếp trên hệ thống.
   - So sánh tỷ lệ `buy / consider / no_buy` (độ lệch %) và tính `Insight Recall`.
2. Price Sensitivity Test:
   - Chạy cùng 1 sản phẩm và cùng nhóm Persona ở 3 mức giá: `150.000đ`, `450.000đ`, `1.200.000đ`.
   - Ghi nhận phân bổ quyết định mua (%) và lý do phản biện ở từng mức giá.

Kết quả raw JSON được lưu vào `data/benchmark_results.json`.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from unittest.mock import patch

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from langchain_core.messages import AIMessage  # noqa: E402

from src.agents.focus_group_graph import (  # noqa: E402
    _IntermediateTurnOutput,
    focus_group_graph,
    init_focus_group_state,
)
from src.agents.insight_extractor import extract_insights  # noqa: E402
from src.models.schemas import (  # noqa: E402
    AgentTurnOutput,
    RecommendedFix,
    ReportExtracted,
    ReportPoint,
)

BASELINE_PATH = ROOT_DIR / "data" / "benchmark_human_baseline.json"
SEED_PERSONAS_PATH = ROOT_DIR / "data" / "seed_personas.json"
OUTPUT_PATH = ROOT_DIR / "data" / "benchmark_results.json"

PRICE_TIERS: tuple[str, ...] = ("150.000đ", "450.000đ", "1.200.000đ")

_VI_STOPWORDS: set[str] = {
    "và", "hoặc", "nhưng", "tuy", "nhiên", "với", "cho", "của", "là", "có", "không",
    "được", "trong", "khi", "nếu", "thì", "mà", "để", "về", "từ", "tại", "rất",
    "hơn", "nhiều", "ít", "hơi", "vẫn", "đang", "đã", "sẽ", "cần", "nên", "này",
    "đó", "các", "những", "một", "người", "mình", "tôi", "bạn", "sản", "phẩm",
}


def _load_personas(limit: int) -> list[dict[str, Any]]:
    raw = json.loads(SEED_PERSONAS_PATH.read_text(encoding="utf-8"))[:limit]
    return [{**p, "id": idx} for idx, p in enumerate(raw, start=1)]


def _normalize_decision(decision: str | None) -> str:
    if decision == "not_buy":
        return "no_buy"
    if decision in ("buy", "consider", "no_buy"):
        return decision
    return "consider"


def _compute_human_distribution(human_responses: list[dict[str, Any]]) -> dict[str, Any]:
    counts = {"buy": 0, "consider": 0, "no_buy": 0}
    for resp in human_responses:
        dec = _normalize_decision(resp.get("decision"))
        counts[dec] += 1
    total = len(human_responses) or 1
    rates = {k: round(v / total * 100, 1) for k, v in counts.items()}
    return {"total": len(human_responses), "counts": counts, "rates_pct": rates}


def _compute_ai_distribution(breakdown: dict[str, int]) -> dict[str, Any]:
    counts = {
        "buy": int(breakdown.get("buy", 0)),
        "consider": int(breakdown.get("consider", 0)),
        "no_buy": int(breakdown.get("not_buy", 0)),
    }
    total = sum(counts.values()) or 1
    rates = {k: round(v / total * 100, 1) for k, v in counts.items()}
    return {"total": sum(counts.values()), "counts": counts, "rates_pct": rates}


def _keywords(text: str) -> set[str]:
    tokens = re.findall(r"[0-9a-zA-ZÀ-ỹ]+", text.lower())
    return {t for t in tokens if len(t) >= 2 and t not in _VI_STOPWORDS}


def _compute_insight_recall(
    human_responses: list[dict[str, Any]],
    ai_report: dict[str, Any],
    ai_messages: list[dict[str, Any]],
) -> dict[str, Any]:
    """Tính tỷ lệ các ý khen/chê chính của người thật mà AI nhắc trúng (qua keyword overlap)."""
    ai_corpus_parts: list[str] = []
    for point in ai_report.get("pros", []):
        ai_corpus_parts.append(str(point.get("point", "")))
    for point in ai_report.get("cons", []):
        ai_corpus_parts.append(str(point.get("point", "")))
    for msg in ai_messages:
        ai_corpus_parts.append(str(msg.get("content", "")))
    ai_tokens = _keywords(" ".join(ai_corpus_parts))

    human_points: list[str] = []
    for resp in human_responses:
        for item in resp.get("pros", []):
            if isinstance(item, str) and item.strip():
                human_points.append(item.strip())
        for item in resp.get("cons", []):
            if isinstance(item, str) and item.strip():
                human_points.append(item.strip())

    matched: list[str] = []
    missed: list[str] = []
    for hp in human_points:
        hp_tokens = _keywords(hp)
        if not hp_tokens:
            continue
        overlap = hp_tokens & ai_tokens
        ratio = len(overlap) / len(hp_tokens)
        if len(overlap) >= 2 or ratio >= 0.4:
            matched.append(hp)
        else:
            missed.append(hp)

    total_points = len(matched) + len(missed)
    recall_pct = round((len(matched) / total_points) * 100, 1) if total_points > 0 else 0.0
    return {
        "total_human_points": total_points,
        "matched_count": len(matched),
        "missed_count": len(missed),
        "insight_recall_pct": recall_pct,
        "sample_matched": matched[:5],
        "sample_missed": missed[:5],
    }


def _run_single_session(
    campaign: dict[str, Any],
    personas: list[dict[str, Any]],
    rounds: int,
) -> dict[str, Any]:
    """Chạy 1 phiên Focus Group + Insight Extractor và đo thời gian."""
    started = time.perf_counter()
    state = init_focus_group_state(campaign=campaign, personas=personas, rounds=rounds)
    final_state = focus_group_graph.invoke(state)
    raw_messages = final_state.get("messages", [])
    numbered_messages = [{**m, "id": idx} for idx, m in enumerate(raw_messages, start=1)]
    report = extract_insights(numbered_messages)
    elapsed_sec = round(time.perf_counter() - started, 2)
    return {
        "elapsed_sec": elapsed_sec,
        "graph_token_used": int(final_state.get("token_used", 0)),
        "messages": numbered_messages,
        "report": report,
    }


def _run_dry_mocks():
    """Patch LLM bằng mock nhẹ cho chế độ --dry-run (kiểm tra luồng script không tốn API)."""

    class _FakePersonaStructured:
        def __init__(self, schema: Any):
            self.schema = schema

        async def ainvoke(self, messages: list[Any], config: Any = None) -> dict[str, Any]:
            human_text = messages[1].content[0]["text"]
            if "1.200.000" in human_text:
                dec, emo = "not_buy", "negative"
                text = "Giá 1.200.000đ quá cao so với nhu cầu thực tế, mình không mua."
            elif "150.000" in human_text:
                dec, emo = "buy", "positive"
                text = "Giá 150.000đ rất hợp lý và dễ tiếp cận, mình sẵn sàng mua ngay."
            else:
                dec, emo = "consider", "neutral"
                text = "Chất lượng ổn, ít đường/tiện dụng nhưng mức giá vẫn cần cân nhắc thêm."

            if self.schema is _IntermediateTurnOutput:
                parsed = _IntermediateTurnOutput(content=text, emotion=emo)
            else:
                parsed = AgentTurnOutput(content=text, decision=dec, emotion=emo)
            return {
                "parsed": parsed,
                "raw": AIMessage(content="", usage_metadata={"input_tokens": 30, "output_tokens": 20, "total_tokens": 50}),
            }

    class _FakeExtractorStructured:
        def invoke(self, messages: list[Any], config: Any = None) -> dict[str, Any]:
            parsed = ReportExtracted(
                overall_sentiment="neutral",
                pros=[ReportPoint(point="Thiết kế tiện dụng, ít đường dễ uống", citations=[1])],
                cons=[ReportPoint(point="Giá bán còn cần cân nhắc, hạn sử dụng ngắn", citations=[1])],
                recommended_fixes=[
                    RecommendedFix(
                        title="Tối ưu mức giá trải nghiệm",
                        new_price="Giảm 15% cho đơn đầu",
                        new_message=None,
                        reason="Giảm rào cản giá từ phản hồi người dùng.",
                    )
                ],
            )
            return {
                "parsed": parsed,
                "raw": AIMessage(content="", usage_metadata={"input_tokens": 40, "output_tokens": 30, "total_tokens": 70}),
            }

    fake_persona_llm = SimpleNamespace(with_structured_output=lambda s, **kw: _FakePersonaStructured(s))
    fake_extractor_llm = SimpleNamespace(with_structured_output=lambda *a, **kw: _FakeExtractorStructured())
    return (
        patch("src.agents.focus_group_graph._get_persona_llm", return_value=fake_persona_llm),
        patch("src.agents.focus_group_graph._get_fallback_persona_llm", return_value=fake_persona_llm),
        patch("src.agents.focus_group_graph.check_output_guardrails", return_value=(True, None)),
        patch("src.agents.insight_extractor._get_extractor_llm", return_value=fake_extractor_llm),
        patch("src.agents.insight_extractor._get_fallback_extractor_llm", return_value=fake_extractor_llm),
    )


def run_benchmark(
    *,
    persona_count: int = 5,
    rounds: int = 2,
    dry_run: bool = False,
) -> dict[str, Any]:
    baseline = json.loads(BASELINE_PATH.read_text(encoding="utf-8"))
    products = baseline["products"]
    personas = _load_personas(persona_count)

    # --- Thí nghiệm 1: Human-vs-AI Benchmark ---
    exp1_results: list[dict[str, Any]] = []
    for prod in products:
        campaign = {
            "product_name": prod["name"],
            "description": prod["description"],
            "price": prod["price"],
            "message": f"Trải nghiệm {prod['name']} — giá {prod['price']}",
            "image_urls": [],
        }
        session_out = _run_single_session(campaign, personas, rounds)
        report = session_out["report"]
        human_dist = _compute_human_distribution(prod["human_responses"])
        ai_dist = _compute_ai_distribution(report["decision_breakdown"])

        deviation_pct = {
            k: round(abs(ai_dist["rates_pct"][k] - human_dist["rates_pct"][k]), 1)
            for k in ("buy", "consider", "no_buy")
        }
        mae_pct = round(sum(deviation_pct.values()) / 3, 1)
        recall = _compute_insight_recall(prod["human_responses"], report, session_out["messages"])

        exp1_results.append(
            {
                "product_id": prod["product_id"],
                "product_name": prod["name"],
                "price": prod["price"],
                "is_sample_human_baseline": bool(prod.get("_is_sample_placeholder")),
                "elapsed_sec": session_out["elapsed_sec"],
                "token_used": session_out["graph_token_used"] + int(report.get("token_used", 0)),
                "human_distribution": human_dist,
                "ai_distribution": ai_dist,
                "absolute_deviation_pct": deviation_pct,
                "mean_absolute_error_pct": mae_pct,
                "insight_recall": recall,
                "ai_report": report,
                "ai_transcript": session_out["messages"],
            }
        )

    # --- Thí nghiệm 2: Price Sensitivity Test ---
    base_product = {
        "product_name": "Bình giữ nhiệt thông minh SmartFlask",
        "description": (
            "Bình giữ nhiệt inox 304 dung tích 500ml, có màn hình LED hiển thị nhiệt độ nước "
            "trên nắp và nhắc uống nước định kỳ."
        ),
        "message": "Giữ nhiệt chuẩn từng độ — Nhắc bạn uống nước mỗi ngày",
        "image_urls": [],
    }
    exp2_results: list[dict[str, Any]] = []
    for price in PRICE_TIERS:
        campaign = {**base_product, "price": price}
        session_out = _run_single_session(campaign, personas, rounds)
        report = session_out["report"]
        ai_dist = _compute_ai_distribution(report["decision_breakdown"])
        final_round_reasons = [
            {
                "persona_name": m["persona_name"],
                "decision": m["decision"],
                "content": m["content"],
            }
            for m in session_out["messages"]
            if m.get("round_number") == rounds
        ]
        exp2_results.append(
            {
                "price": price,
                "elapsed_sec": session_out["elapsed_sec"],
                "token_used": session_out["graph_token_used"] + int(report.get("token_used", 0)),
                "purchase_intent_rate_pct": report["purchase_intent_rate"],
                "decision_rates_pct": ai_dist["rates_pct"],
                "decision_counts": ai_dist["counts"],
                "top_cons": report["cons"],
                "final_round_reasons": final_round_reasons,
            }
        )

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "mode": "dry_run" if dry_run else "live_llm",
        "config": {
            "persona_count": len(personas),
            "rounds": rounds,
            "price_tiers": list(PRICE_TIERS),
        },
        "experiment_1_human_vs_ai": exp1_results,
        "experiment_2_price_sensitivity": {
            "product_name": base_product["product_name"],
            "tiers": exp2_results,
        },
    }
    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Chạy benchmark Human-vs-AI & Price Sensitivity")
    parser.add_argument("--personas", type=int, default=5, help="Số persona mỗi phiên (mặc định: 5)")
    parser.add_argument("--rounds", type=int, default=2, help="Số vòng mỗi phiên (mặc định: 2)")
    parser.add_argument("--dry-run", action="store_true", help="Chạy với mock LLM để test luồng không tốn API")
    args = parser.parse_args()

    if args.dry_run:
        p1, p2, p3, p4, p5 = _run_dry_mocks()
        with p1, p2, p3, p4, p5:
            result = run_benchmark(persona_count=args.personas, rounds=args.rounds, dry_run=True)
    else:
        result = run_benchmark(persona_count=args.personas, rounds=args.rounds, dry_run=False)

    print(f"=== BENCHMARK HOÀN TẤT ({result['mode']}) -> {OUTPUT_PATH} ===")
    for item in result["experiment_1_human_vs_ai"]:
        print(
            f"[Exp 1] {item['product_name']}: "
            f"Human={item['human_distribution']['rates_pct']} | "
            f"AI={item['ai_distribution']['rates_pct']} | "
            f"MAE={item['mean_absolute_error_pct']}% | "
            f"Recall={item['insight_recall']['insight_recall_pct']}%"
        )
    for tier in result["experiment_2_price_sensitivity"]["tiers"]:
        print(
            f"[Exp 2] Price={tier['price']}: "
            f"Rates={tier['decision_rates_pct']} | "
            f"Elapsed={tier['elapsed_sec']}s"
        )


if __name__ == "__main__":
    main()
