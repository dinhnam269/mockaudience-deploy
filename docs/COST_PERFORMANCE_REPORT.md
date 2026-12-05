# Báo cáo Chi phí & Hiệu năng (Cost & Performance Report — Gate 3)

Tài liệu này ghi nhận số liệu đo lường **thực tế 100%** (không mock) bằng script [scripts/run_cost_perf_benchmark.py](file:///Users/mac/P-167/scripts/run_cost_perf_benchmark.py):

```bash
PYTHONPATH=. python scripts/run_cost_perf_benchmark.py
```

---

## 1. Tóm tắt Đạt chuẩn Gate 3

| Tiêu chí | Ngưỡng yêu cầu | Kết quả thực tế | Trạng thái |
| :--- | :---: | :---: | :---: |
| **Guardrails Rule-based Latency (p95)** | `< 200 ms` | **`0.0177 ms`** (`avg = 0.0119 ms`) | **PASS** |
| **Chi phí mỗi phiên Focus Group (3×3 + Vision + Insight)** | `<= $0.05` | **`$0.006555`** | **PASS** |
| **Mức tiết kiệm so với 100% `gpt-4o`** | `>= 30%` | **`94.53%`** | **PASS** |

---

## 2. So sánh Chi phí: Model Routing vs 100% `gpt-4o`

**Kịch bản đo:** 1 phiên đầy đủ gồm **3 Persona × 3 vòng** (9 lượt trả lời + 1 lượt retry guardrail = 10 LLM calls) có ảnh sản phẩm (`detail="low"`) + **1 lần `insight_extractor`**.

| Phương án | Input Tokens | Output Tokens | Total Tokens | Đơn giá áp dụng | Chi phí / phiên (USD) |
| :--- | :---: | :---: | :---: | :--- | :---: |
| **Model Routing (Hiện tại)**<br>`gpt-4o-mini` + Hardcoded Moderator + Rule-based Guardrails (`$0`) + Vision `detail="low"` | 39,135 | 1,141 | **40,276** | `$0.15` / 1M in<br>`$0.60` / 1M out | **`$0.006555`** |
| **Baseline 100% `gpt-4o`**<br>Cùng lượng token + LLM Judge `gpt-4o` cho 9 lượt (`+3,150 in / +270 out`) | 42,285 | 1,411 | 43,696 | `$2.50` / 1M in<br>`$10.00` / 1M out | `$0.119822` |
| **Mức tiết kiệm** | — | — | — | — | **Giảm `94.53%`** |

### Phân bổ Token theo từng thành phần (Model Routing)
| Thành phần | Số lần gọi LLM | Input Tokens | Output Tokens | Total Tokens | Chi phí (USD) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `moderator_node` (Hardcoded) | 0 | 0 | 0 | 0 | `$0.000000` |
| `focus_group_guardrails` (Lớp 1 Rule-based) | 0 | 0 | 0 | 0 | `$0.000000` |
| `persona_agent_node` (`gpt-4o-mini` + Vision `low`) | 10 | 37,828 | 974 | 38,802 | `$0.006259` |
| `insight_extractor` (`gpt-4o-mini` Structured Output) | 1 | 1,307 | 167 | 1,474 | `$0.000296` |
| **Tổng cộng** | **11** | **39,135** | **1,141** | **40,276** | **`$0.006555`** |

---

## 3. Hiệu năng & Độ trễ (Latency)

| Thành phần | Quy mô đo | Latency TB | p95 Latency | Max / Tổng thời gian |
| :--- | :---: | :---: | :---: | :---: |
| **Guardrails Rule-based** (`check_input_safety` + `check_output_guardrails`) | 20 mẫu (10 hợp lệ + 10 lỗi/Injection) | **`0.0119 ms`** | **`0.0177 ms`** | `0.1272 ms` |
| **1 lượt `persona_agent`** (kèm Vision `detail="low"` + Structured Output) | 9 lượt chính thức | **`2.91 s`** | — | — |
| **Toàn bộ Focus Group (3 Persona × 3 vòng)** | 9 lượt + 1 retry | — | — | **`26.19 s`** |
| **Insight Extractor + Citation Validator** | 9 messages | — | — | **`3.135 s`** |
| **Tổng thời gian cả phiên End-to-End** | Focus Group + Report | — | — | **`29.325 s`** |

---

## 4. Output Log Thực tế từ Terminal

```json
All checks passed!
=== 1. BENCHMARK GUARDRAILS RULE-BASED LATENCY (20 MẪU) ===
{
  "samples": 20,
  "avg_ms": 0.0119,
  "p95_ms": 0.0177,
  "max_ms": 0.1272
}

=== 2. BENCHMARK REAL SESSION (3 PERSONAS x 3 VÒNG + VISION + INSIGHT EXTRACTOR) ===
{
  "turns": 9,
  "fg_duration_s": 26.19,
  "ie_duration_s": 3.135,
  "total_duration_s": 29.325,
  "avg_turn_s": 2.91,
  "fg_usage": {
    "calls": 10,
    "input_tokens": 37828,
    "output_tokens": 974,
    "total_tokens": 38802
  },
  "ie_usage": {
    "calls": 1,
    "input_tokens": 1307,
    "output_tokens": 167,
    "total_tokens": 1474
  },
  "total_input_tokens": 39135,
  "total_output_tokens": 1141,
  "total_tokens": 40276,
  "routing_cost_usd": 0.006555,
  "gpt4o_cost_usd": 0.119822,
  "cost_reduction_pct": 94.53,
  "purchase_intent_rate": 0.0,
  "overall_sentiment": "neutral"
}
```
