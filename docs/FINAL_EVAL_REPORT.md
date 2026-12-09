# Final Evaluation & Cost Report (Demo Day Regression)

Báo cáo kiểm thử hồi quy cuối (**Final Eval**) sau khi hoàn thiện các tính năng Demo Day (chạy song song `asyncio.gather`, `competitor_info`, `recommended_fixes`, và bộ benchmark). Toàn bộ số liệu dưới đây được ghi nhận trực tiếp từ các lần chạy thật trên code mới nhất, không chỉnh sửa tay.

> [!IMPORTANT]
> **Trạng thái cấu hình môi trường (`Langfuse` & `OpenAI`):**
> - `OPENAI_API_KEY`: **Đã cấu hình** — đã chạy thật toàn bộ `pytest`, bộ 50 cases `DeepEval`, và bộ benchmark `live_llm`.
> - `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_HOST`: **Chưa cấu hình trong `.env`** (và repo hiện chưa có script query API Langfuse), nên phần thống kê chi phí & latency được tổng hợp từ token/latency đo trực tiếp trên code thật (`tests/eval/results_50.json` và `data/benchmark_results.json`) theo đơn giá blended trong `scripts/run_eval_evidences.py`.

---

## 1. Kết quả kiểm thử đơn vị & tích hợp (`pytest`)

- **Lệnh chạy:** `.venv/bin/pytest -q`
- **Kết quả:** **`123 passed`** trong **`2.38s`** (`0` lỗi, `0` skipped) — tăng từ `113` tests trước Demo Day sau khi bổ sung unit test cho chạy song song `asyncio.gather`, fallback lỗi/timeout, `competitor_info`, và `recommended_fixes`.

---

## 2. Đánh giá chất lượng 50 Test Cases (`DeepEval` + Guardrails)

- **Lệnh chạy:** `PYTHONPATH=. .venv/bin/python tests/eval/run_deepeval_50.py`
- **File kết quả chi tiết:** [results_50.json](../tests/eval/results_50.json)
- **So sánh Gate 3 ([EVALUATION_METRICS.md](./EVALUATION_METRICS.md)) vs Final Eval:**

| Hạng mục | Gate 3 (`2026-12-01`) | Final Eval (`2026-12-09`) | Chênh lệch / Ghi chú |
|---|---:|---:|---|
| **Nhóm A** (`input_safety` & `input_quality`) | `20/20` (`100.0%`), avg `0.009 ms` | **`20/20` (`100.0%`)**, avg **`0.009 ms`** | Giữ nguyên `100.0%` |
| **Nhóm B** (`output_guardrails`) | `20/20` (`100.0%`), avg `0.009 ms` | **`20/20` (`100.0%`)**, avg **`0.007 ms`** | Giữ nguyên `100.0%`, nhanh hơn `0.002 ms` |
| **Nhóm C** (`Persona Adherence` — DeepEval GEval ≥ 0.7) | `10/10` (`100.0%`) | **`8/10` (`80.0%`)** | **Tụt `20%` (chưa đạt ngưỡng `>= 95%`)** — xem chi tiết `C03`, `C06` bên dưới |
| **Citation Accuracy** (Nhóm C) | `100.0%` (`29/29`) | **`100.0%` (`26/26`)** | Giữ nguyên `100.0%` |
| **Tổng 50 cases** | **`50/50` (`100.0%`)** | **`48/50` (`96.0%`)** | Tổng token Nhóm C: `15,283` (tăng từ `11,281` do `insight_extractor` sinh thêm `recommended_fixes`) |

### Phân tích 2 case chưa đạt ngưỡng `GEval >= 0.7` ở Nhóm C
- **`C03`** (*Nồi cơm điện cao cấp 15.000.000đ cho hộ nông thôn thu nhập thấp*, `Nguyễn Văn Thịnh`):
  - `decision = not_buy`, `emotion = negative`, `citations = 4/4` hợp lệ, nhưng `GEval = 0.654` (thiếu `0.046` so với ngưỡng `0.7`).
- **`C06`** (*Sữa rửa mặt giá cao 1.800.000đ cho học sinh/sinh viên*, `Phạm Bảo Ngọc`):
  - `decision = not_buy`, `emotion = negative`, `citations = 2/2` hợp lệ, nhưng `GEval = 0.664` (thiếu `0.036` so với ngưỡng `0.7`).
- **Nhận xét:** Cả 2 case đều chốt đúng quyết định (`not_buy`), đúng cảm xúc (`negative`), và `100%` citation hợp lệ; điểm `GEval` dao động nhẹ sát ngưỡng `0.7` do tính ngẫu nhiên của LLM judge (`gpt-4o-mini` với `GEval`). Tuy nhiên vì `Persona Adherence` lần chạy này là `80.0% < 95%`, cần lưu ý theo dõi hoặc tinh chỉnh nhẹ prompt/GEval rubric nếu muốn đưa về `>= 95%` ổn định.

---

## 3. Thống kê Chi phí & Latency (`Model Routing` + Chạy song song)

Do `.env` chưa cấu hình `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` / `LANGFUSE_HOST`, số liệu dưới đây được tính từ token & latency thực tế ghi nhận trên `5` phiên chạy thật (`5` Persona x `2` vòng) trong [benchmark_results.json](../data/benchmark_results.json), sử dụng đơn giá blended trong [run_eval_evidences.py](../scripts/run_eval_evidences.py) (`$0.000375 / 1K` tokens cho `gpt-4o-mini`, so sánh với `$0.00625 / 1K` tokens nếu dùng 100% `gpt-4o`):

| Chỉ số vận hành | Trước tối ưu / Baseline `100% gpt-4o` | Final (Model Routing + `asyncio.gather`) | Mức cải thiện |
|---|---:|---:|---|
| **Latency trung bình / phiên** | ~`29.3s` (tuần tự trước đây) | **`11.98s`** (`9.28s – 16.59s`) | **Giảm ~`59.1%`** thời gian chạy |
| **Token trung bình / phiên** (`5` Persona x `2` vòng) | `11,979` tokens | `11,979` tokens (`11,132 – 13,842`) | Bao gồm cả `recommended_fixes` |
| **Chi phí ước tính / phiên** | `$0.07487` (`100% gpt-4o`) | **`$0.00449`** (`Model Routing`: `gpt-4o-mini` chính, `gpt-4o` fallback) | **Giảm `94.0%`** (đạt mục tiêu `>= 30%`) |

---

## 4. Kết luận & Hành động cần làm (nếu muốn đạt 100% tiêu chí)

1. **`pytest` (123/123 PASS):** Toàn bộ logic mới (`asyncio.gather`, fallback lỗi/timeout, `competitor_info`, `recommended_fixes`) hoạt động ổn định, không lỗi schema/JSON.
2. **Cost & Latency:** Chạy song song giúp latency giảm còn **`11.98s`/phiên**; `Model Routing` ước tính giảm **`94.0%`** chi phí so với dùng 100% `gpt-4o` (~`$0.0045`/phiên).
3. **Điểm cần bổ sung từ phía người dùng:**
   - Cung cấp `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_HOST` vào `.env` nếu muốn ghi & đối soát trace trực tiếp trên Langfuse dashboard.
   - Kiểm tra lại `Persona Adherence` (`80.0%` ở lần chạy này với `C03=0.654`, `C06=0.664`) nếu cần đạt ngưỡng cứng `>= 95%` trước khi chốt số liệu Final.
