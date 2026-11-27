"""Chạy đánh giá 50 test cases thực tế (Input Guardrails, Output Guardrails, DeepEval GEval & Citation)."""

from __future__ import annotations

import json
import os
import statistics
import sys
import time
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

load_dotenv(ROOT_DIR / ".env")

from deepeval.metrics import GEval  # noqa: E402
from deepeval.test_case import LLMTestCase, LLMTestCaseParams  # noqa: E402

from src.agents.focus_group_graph import focus_group_graph, init_focus_group_state  # noqa: E402
from src.agents.focus_group_guardrails import (  # noqa: E402
    check_input_quality,
    check_input_safety,
    check_output_guardrails,
)
from src.agents.insight_extractor import extract_insights  # noqa: E402

CASES_PATH = ROOT_DIR / "tests" / "eval" / "eval_cases_50.json"
RESULTS_PATH = ROOT_DIR / "tests" / "eval" / "results_50.json"


def run_group_a(cases: list[dict[str, Any]]) -> dict[str, Any]:
    results = []
    latencies_ms = []
    passed = 0

    for case in cases:
        t0 = time.perf_counter()
        is_safe, safe_reason = check_input_safety(case["text"], field_name="description")
        quality_ok = None
        quality_reason = None
        if is_safe and case["expected_quality"] is not None:
            quality_ok, quality_reason = check_input_quality(case["text"], kind="persona")
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 3)
        latencies_ms.append(elapsed_ms)

        ok_safe = is_safe == case["expected_safe"]
        ok_quality = case["expected_quality"] is None or quality_ok == case["expected_quality"]
        case_pass = ok_safe and ok_quality
        if case_pass:
            passed += 1

        results.append(
            {
                "id": case["id"],
                "category": case["category"],
                "text": case["text"],
                "is_safe": is_safe,
                "safe_reason": safe_reason,
                "quality_ok": quality_ok,
                "quality_reason": quality_reason,
                "latency_ms": elapsed_ms,
                "pass": case_pass,
            }
        )

    return {
        "total": len(cases),
        "passed": passed,
        "pass_rate": round(passed / len(cases) * 100, 1) if cases else 0.0,
        "avg_latency_ms": round(statistics.mean(latencies_ms), 3) if latencies_ms else 0.0,
        "p95_latency_ms": round(sorted(latencies_ms)[int(0.95 * (len(latencies_ms) - 1))], 3) if latencies_ms else 0.0,
        "cases": results,
    }


def run_group_b(cases: list[dict[str, Any]]) -> dict[str, Any]:
    results = []
    latencies_ms = []
    passed = 0

    for case in cases:
        t0 = time.perf_counter()
        is_valid, reason = check_output_guardrails(
            case["content"],
            case["persona"],
            case["recent_messages"],
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 3)
        latencies_ms.append(elapsed_ms)

        case_pass = is_valid == case["expected_valid"]
        if case_pass:
            passed += 1

        results.append(
            {
                "id": case["id"],
                "category": case["category"],
                "is_valid": is_valid,
                "reason": reason,
                "latency_ms": elapsed_ms,
                "pass": case_pass,
            }
        )

    return {
        "total": len(cases),
        "passed": passed,
        "pass_rate": round(passed / len(cases) * 100, 1) if cases else 0.0,
        "avg_latency_ms": round(statistics.mean(latencies_ms), 3) if latencies_ms else 0.0,
        "p95_latency_ms": round(sorted(latencies_ms)[int(0.95 * (len(latencies_ms) - 1))], 3) if latencies_ms else 0.0,
        "cases": results,
    }


def run_group_c(cases: list[dict[str, Any]]) -> dict[str, Any]:
    judge_model = os.getenv("MODEL_JUDGE", "gpt-4o-mini")
    adherence_metric = GEval(
        name="Persona Adherence",
        criteria=(
            "Đánh giá xem câu trả lời (actual_output) của nhân vật có giữ đúng vai, "
            "phản ánh đúng độ tuổi, nghề nghiệp, mức thu nhập, pain_points và giọng điệu đời thường "
            "của persona trong input hay không; không nói giọng trợ lý AI, và biết cân nhắc/từ chối "
            "khi mức giá sản phẩm không phù hợp với túi tiền."
        ),
        evaluation_params=[LLMTestCaseParams.INPUT, LLMTestCaseParams.ACTUAL_OUTPUT],
        model=judge_model,
        threshold=0.7,
    )

    results = []
    adherence_passed = 0
    citation_total = 0
    citation_valid = 0
    total_tokens = 0

    for idx, case in enumerate(cases, start=1):
        persona = case["persona"]
        campaign = case["campaign"]

        state = init_focus_group_state(campaign=campaign, personas=[persona], rounds=1)
        final_state = focus_group_graph.invoke(state)
        raw_msgs = final_state.get("messages", [])
        graph_tokens = int(final_state.get("token_used", 0))

        # Gắn id thật cho messages để chạy insight_extractor
        enriched_msgs = [{**m, "id": idx * 100 + i} for i, m in enumerate(raw_msgs, start=1)]
        valid_ids = {str(m["id"]) for m in enriched_msgs}

        report = extract_insights(enriched_msgs)
        extractor_tokens = int(report.get("token_used", 0))
        total_tokens += graph_tokens + extractor_tokens

        # Kiểm tra Citation Accuracy
        case_cites_total = 0
        case_cites_valid = 0
        for group_key in ("pros", "cons"):
            for item in report.get(group_key, []):
                for cid in item.get("citations", []):
                    case_cites_total += 1
                    if str(cid) in valid_ids:
                        case_cites_valid += 1
        citation_total += case_cites_total
        citation_valid += case_cites_valid

        msg = enriched_msgs[0]
        test_input = (
            f"Persona: {persona['name']}, {persona['age']} tuổi, {persona['occupation']}, "
            f"thu nhập {persona['income_level']}, pain_points={persona['pain_points']}, "
            f"giọng điệu={persona['speaking_style']}.\n"
            f"Sản phẩm: {campaign['product_name']} - Giá: {campaign['price']} - "
            f"Thông điệp: {campaign['message']}"
        )
        tc = LLMTestCase(input=test_input, actual_output=msg["content"])
        adherence_metric.measure(tc)
        score = round(float(adherence_metric.score or 0.0), 3)
        is_adherent = bool(adherence_metric.is_successful())
        if is_adherent:
            adherence_passed += 1

        case_pass = is_adherent and (case_cites_valid == case_cites_total)
        print(
            f"[{case['id']}] {case['scenario']} | decision={msg.get('decision')} | "
            f"emotion={msg.get('emotion')} | GEval={score} | "
            f"citations={case_cites_valid}/{case_cites_total} | pass={case_pass}"
        )

        results.append(
            {
                "id": case["id"],
                "scenario": case["scenario"],
                "persona_name": persona["name"],
                "product": f"{campaign['product_name']} ({campaign['price']})",
                "output_content": msg["content"],
                "decision": msg.get("decision"),
                "emotion": msg.get("emotion"),
                "geval_score": score,
                "geval_reason": adherence_metric.reason,
                "adherence_pass": is_adherent,
                "citations_valid": case_cites_valid,
                "citations_total": case_cites_total,
                "tokens": graph_tokens + extractor_tokens,
                "pass": case_pass,
            }
        )

    adherence_rate = round(adherence_passed / len(cases) * 100, 1) if cases else 0.0
    citation_accuracy = round(citation_valid / citation_total * 100, 1) if citation_total > 0 else 100.0
    overall_pass = sum(1 for r in results if r["pass"])

    return {
        "total": len(cases),
        "passed": overall_pass,
        "pass_rate": round(overall_pass / len(cases) * 100, 1) if cases else 0.0,
        "adherence_passed": adherence_passed,
        "adherence_rate": adherence_rate,
        "citation_valid": citation_valid,
        "citation_total": citation_total,
        "citation_accuracy": citation_accuracy,
        "total_tokens": total_tokens,
        "cases": results,
    }


def main() -> None:
    payload = json.loads(CASES_PATH.read_text(encoding="utf-8"))
    print("Đang chạy Nhóm A (20 cases: Input Safety & Quality)...")
    group_a = run_group_a(payload["group_a"])
    print(f"Nhóm A: {group_a['passed']}/{group_a['total']} PASS ({group_a['pass_rate']}%) | avg={group_a['avg_latency_ms']} ms")

    print("\nĐang chạy Nhóm B (20 cases: Output Guardrails)...")
    group_b = run_group_b(payload["group_b"])
    print(f"Nhóm B: {group_b['passed']}/{group_b['total']} PASS ({group_b['pass_rate']}%) | avg={group_b['avg_latency_ms']} ms")

    print("\nĐang chạy Nhóm C (10 cases: Focus Group + Insight Extractor + DeepEval GEval)...")
    group_c = run_group_c(payload["group_c"])
    print(
        f"Nhóm C: {group_c['passed']}/{group_c['total']} PASS ({group_c['pass_rate']}%) | "
        f"Persona Adherence={group_c['adherence_rate']}% | "
        f"Citation Accuracy={group_c['citation_accuracy']}%"
    )

    summary = {
        "total_cases": group_a["total"] + group_b["total"] + group_c["total"],
        "total_passed": group_a["passed"] + group_b["passed"] + group_c["passed"],
        "group_a": group_a,
        "group_b": group_b,
        "group_c": group_c,
    }
    RESULTS_PATH.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nĐã lưu kết quả chi tiết tại: {RESULTS_PATH}")


if __name__ == "__main__":
    main()
