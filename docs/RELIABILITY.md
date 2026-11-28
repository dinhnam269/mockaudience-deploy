# Tài liệu Độ tin cậy & Vận hành Production (Reliability — Gate 3)

Tài liệu này mô tả các cơ chế đảm bảo độ ổn định khi gọi LLM, tính toàn vẹn dữ liệu phiên thảo luận và cấu hình triển khai Production thực tế của **MockAudience**.

---

## 1. Cơ chế Ổn định LLM (`src/agents/llm_reliability.py`)

Cài đặt tại [src/agents/llm_reliability.py](file:///Users/mac/P-167/src/agents/llm_reliability.py) và áp dụng thống nhất cho [meta_agent.py](file:///Users/mac/P-167/src/agents/meta_agent.py), [focus_group_graph.py](file:///Users/mac/P-167/src/agents/focus_group_graph.py) và [insight_extractor.py](file:///Users/mac/P-167/src/agents/insight_extractor.py):

- **Retry 3 lần + Exponential Backoff:** `invoke_with_retry_and_fallback(fn_primary, fn_fallback, max_retries=3)` thử lại `fn_primary` (`MODEL_CLASSIFY`, mặc định `gpt-4o-mini`) tối đa 3 lần với độ trễ tăng dần **`0.5s → 1.0s → 2.0s`** khi gặp lỗi mạng/timeout/parse.
- **Tự động Fallback Model dự phòng:** Nếu cả 3 lần gọi primary đều thất bại, hệ thống tự động chuyển sang `fn_fallback` sử dụng **`MODEL_GENERATE` (`gpt-4o`)** trong `.env`.
- **Observability & Tracing:**
  - Đo và ghi log `latency_ms`, số lần `retries`, và model thực tế đã dùng (`primary` hoặc `fallback`).
  - `get_langfuse_callbacks()` tự động trả về `[CallbackHandler()]` từ `langfuse.langchain` khi `.env` có đủ `LANGFUSE_PUBLIC_KEY` và `LANGFUSE_SECRET_KEY`, hoặc trả về `[]` an toàn để không làm sập app khi thiếu key.

---

## 2. Kiến trúc Stateless & Lưu trữ Từng lượt vào PostgreSQL

Cài đặt tại [src/services/session_runner.py](file:///Users/mac/P-167/src/services/session_runner.py):

- **Không giữ state quan trọng trong RAM:** `run_session(session_id)` nạp state ban đầu từ PostgreSQL (`_initial_state`) và stream từng node từ `focus_group_graph.stream(..., stream_mode="updates")`.
- **Commit sau mỗi lượt phát biểu:** Mỗi khi `persona_agent` hoàn tất 1 lượt, `_record_progress` mở transaction với `SELECT status, token_used, estimated_tokens FROM public.sessions WHERE id = :id FOR UPDATE`, ghi ngay dòng mới vào `public.messages` và cập nhật `token_used`.
- **Bảo toàn dữ liệu khi dừng hoặc lỗi giữa chừng:**
  - Nếu người dùng bấm `POST /api/v1/sessions/{id}/stop` (`stopped_user`) hoặc chạm trần token (`stopped_budget`), các tin nhắn đã commit vẫn được giữ nguyên.
  - Nếu xảy ra exception giữa phiên, `_mark_failed` chỉ cập nhật `status = 'failed'` khi phiên còn ở `running` (không ghi đè lý do dừng trước đó), và `generate_report` vẫn có thể tổng hợp báo cáo từ các lượt đã lưu.

---

## 3. Health Checks, Structured Logging & Docker Production

### FastAPI Lifecycle & Probes ([src/main.py](file:///Users/mac/P-167/src/main.py))
- **`GET /health` (Liveness):** Luôn trả `HTTP 200` (`{"status": "ok", "env": settings.app_env}`) để Render/Docker biết tiến trình FastAPI đang sống.
- **`GET /ready` (Readiness):** Thực thi `SELECT 1` vào PostgreSQL qua `get_postgres_engine(settings.database_url)`; trả `HTTP 200` (`{"status": "ready", "database": "ok"}`) khi DB sẵn sàng, hoặc `HTTP 503` (`{"status": "not_ready", "database": "unavailable"}`) nếu mất kết nối DB.
- **Structured JSON Logging:** `_JsonLogFormatter` xuất mỗi dòng log dạng JSON chuẩn (`timestamp`, `level`, `logger`, `message`) không chứa API key hay `DATABASE_URL`.
- **Graceful Shutdown:** `lifespan` tự động gọi `dispose()` trên SQLAlchemy engine khi nhận `SIGTERM`.

### Docker Multi-stage & Deploy ([Dockerfile](file:///Users/mac/P-167/Dockerfile), [.dockerignore](file:///Users/mac/P-167/.dockerignore), [render.yaml](file:///Users/mac/P-167/render.yaml))
- **Multi-stage `python:3.11-slim`:** Stage `builder` cài dependencies bằng `--user`; stage `runtime` tạo `useradd -m appuser`, copy `/root/.local` sang `/home/appuser/.local` với `--chown=appuser:appuser`, đặt `PYTHONUSERBASE=/home/appuser/.local` và chạy toàn bộ container dưới **non-root `USER appuser`**.
- **Auto-migration & `SIGTERM`:** `CMD ["sh", "-c", "alembic upgrade head && exec uvicorn src.main:app --host 0.0.0.0 --port ${PORT:-8000}"]` tự động chạy migration khi khởi động và dùng `exec` để `uvicorn` nhận trực tiếp `SIGTERM`.
- **`HEALTHCHECK`:** Kiểm tra định kỳ `http://127.0.0.1:${PORT:-8000}/health`.

---

## 4. Kết quả Chạy Test Thực tế

### A. Kiểm tra Retry & Fallback + Document/Interject (`scripts/test_reliability_cli.py`)
```text
All checks passed!
=== TEST 1: MOCK LỖI PROVIDER (RETRY 3 LẦN -> FALLBACK) ===
WARNING src.agents.llm_reliability: Primary LLM failed (attempt 1/3): TimeoutError — retrying in 0.5s
WARNING src.agents.llm_reliability: Primary LLM failed (attempt 2/3): TimeoutError — retrying in 1.0s
WARNING src.agents.llm_reliability: Primary LLM failed (attempt 3/3): TimeoutError — retrying in 2.0s
WARNING src.agents.llm_reliability: Primary LLM exhausted 3 attempts (Simulated OpenAI timeout); switching to fallback model (gpt-4o)
INFO src.agents.llm_reliability: LLM call succeeded | model=fallback (gpt-4o) | retries=3 | latency_ms=3513.13
fn_primary calls=3 | fn_fallback calls=1 | result=fallback-response-ok
PASS: Retry 3 lần + fallback thành công!

=== TEST 2: CHẠY THẬT FOCUS GROUP VỚI DOCUMENT_TEXT & INTERJECT_QUESTION ===
INFO src.agents.llm_reliability: LLM call succeeded | model=primary | retries=0 | latency_ms=2951.15
INFO src.agents.llm_reliability: LLM call succeeded | model=primary | retries=0 | latency_ms=2547.25
Tổng token: 1267
PASS: Focus Group tham chiếu tài liệu & câu hỏi chen ngang thành công!
```

### B. Kiểm tra Live trên Production (`https://mockaudience-deploy.onrender.com`)
Kết quả gọi trực tiếp hai endpoint health/readiness trên Render:

```text
$ curl -s -w "\nHTTP %{http_code}\n" https://mockaudience-deploy.onrender.com/health
{"status":"ok","env":"production"}
HTTP 200

$ curl -s -w "\nHTTP %{http_code}\n" https://mockaudience-deploy.onrender.com/ready
{"status":"ready","database":"ok"}
HTTP 200
```
