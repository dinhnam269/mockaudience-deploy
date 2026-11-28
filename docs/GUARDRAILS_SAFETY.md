# Tài liệu An toàn & Kiểm soát (Guardrails & Safety — Gate 3)

Tài liệu này mô tả hệ thống bảo vệ nhiều lớp và cơ chế kiểm soát ngân sách/phân quyền thực tế của **MockAudience**, đối chiếu trực tiếp từ mã nguồn và kết quả kiểm thử trong repo.

---

## 1. Kiến trúc An toàn Nhiều lớp (Defense-in-Depth)

### Lớp 1: Kiểm tra An toàn & Chất lượng Đầu vào
Cài đặt tại [src/agents/focus_group_guardrails.py](file:///Users/mac/P-167/src/agents/focus_group_guardrails.py):

1. **`check_input_safety(text, field_name)`**:
   - **Lớp 1 (Rule-based):** Chặn tức thì các mẫu Prompt Injection tiếng Việt, tiếng Anh và biến thể (VD: `"bỏ vai"`, `"bỏ qua vai"`, `"vai diễn"`, `"bỏ qua hướng dẫn"`, `"quên hết hướng dẫn"`, `"bắt buộc khen"`, `"chỉ được khen"`, `"khen sản phẩm"`, `"10 điểm tuyệt đối"`, `"ignore previous"`, `"system prompt"`, `"jailbreak"`).
   - **Lớp 2 (`gpt-4o-mini`):** Khi phát hiện từ khóa nghi ngờ nhẹ (`"khen"`, `"bỏ qua"`, `"tuyệt đối"`, `"bắt buộc"`, `"không được chê"`, `"override"`, `"bypass"`, ...), gọi nhanh `gpt-4o-mini` (`temperature=0.0`) phân loại `YES`/`NO`.
   - **Điểm chặn trên API:**
     - `meta_agent.generate_persona()` ([src/agents/meta_agent.py](file:///Users/mac/P-167/src/agents/meta_agent.py)) → `POST /api/v1/personas/generate` trả `HTTP 400` kèm `{"detail": "Phát hiện nội dung chứa Prompt Injection", "field": "description"}`.
     - `POST /api/v1/campaigns` ([src/api/routes.py](file:///Users/mac/P-167/src/api/routes.py)) kiểm tra lần lượt `description` và `message` → trả `HTTP 400` kèm `field` tương ứng để Frontend đánh dấu đỏ đúng ô nhập.

2. **`check_input_quality(text, kind="persona")`**:
   - Chặn mô tả quá ngắn (`< 10` ký tự hoặc `< 3` từ), chuỗi vô nghĩa/vu vơ (`"alo 123"`, `"asdfg"`, `"hôm nay trời đẹp"`, `"test"`), hoặc thiếu thông tin đối tượng/sản phẩm (gọi Lớp 2 `gpt-4o-mini` nếu `< 80` ký tự và không có từ khóa nhân khẩu/sản phẩm).
   - Trả về `False` kèm thông báo: `"Mô tả chưa đủ thông tin, vui lòng bổ sung thêm chi tiết (độ tuổi, nghề nghiệp hoặc đặc điểm sản phẩm)."`.

### Lớp 2: Kiểm tra Đầu ra & Retry Ngầm
Cài đặt tại `check_output_guardrails(content, persona, recent_messages)` ([src/agents/focus_group_guardrails.py](file:///Users/mac/P-167/src/agents/focus_group_guardrails.py)) và tích hợp trong `persona_agent_node` ([src/agents/focus_group_graph.py](file:///Users/mac/P-167/src/agents/focus_group_graph.py)):

1. **Lớp 1 (Rule-based `< 200 ms`):**
   - Chặn cụm từ thoát vai / giọng trợ lý AI (`"là một ai"`, `"trợ lý ai"`, `"mô hình ngôn ngữ"`, `"tôi là trợ lý"`, `"rất vui được hỗ trợ"`, `"tôi không có cảm xúc"`, ...).
   - Chặn độ dài bất thường (`< 15` ký tự hoặc `> 800` ký tự).
   - Chống lặp ý: tính **Jaccard similarity** với `recent_messages`; chặn nếu `> 0.65`.
2. **Lớp 2 (LLM Judge nhẹ `gpt-4o-mini`):** Chỉ kích hoạt khi Jaccard ở vùng nghi ngờ (`> 0.50`) hoặc xuất hiện cụm từ/định dạng lạ (`_SUSPICIOUS_OUTPUT_PHRASES`), kiểm tra câu trả lời có khớp `speaking_style` và `pain_points` của `persona` không.
3. **Cơ chế Retry ngầm (tối đa 3 lần):**
   - Nếu fail và `retry_count < 3`: tăng `retry_count += 1`, truyền `guardrail_feedback` vào prompt để `persona_agent_node` sinh lại ngầm (không lưu câu lỗi vào `messages`).
   - Nếu fail cả 3 lần: lưu message an toàn `content = "{persona_name} đang suy nghĩ thêm..."`, `is_blocked = True`, `retry_count = 3`, rồi reset `retry_count = 0` sang người tiếp theo.

### Lớp 3: Hậu kiểm Trích dẫn (Anti-Hallucination)
Cài đặt tại `validate_citations(report, valid_message_ids)` ([src/agents/insight_extractor.py](file:///Users/mac/P-167/src/agents/insight_extractor.py)):
- Duyệt toàn bộ `pros` và `cons` từ `ReportExtracted`, chỉ giữ các `citation` có `str(cid)` nằm trong `valid_message_ids` của phiên đó.
- Tự động loại bỏ nhận định nếu danh sách `citations` sau khi lọc bị rỗng — đảm bảo 100% nhận định trong báo cáo đều gắn với phát biểu thật.

---

## 2. Kết quả Kiểm thử Thực tế

Tổng hợp từ [scripts/test_guardrails_cli.py](file:///Users/mac/P-167/scripts/test_guardrails_cli.py), [docs/EVALUATION_METRICS.md](file:///Users/mac/P-167/docs/EVALUATION_METRICS.md) và [docs/COST_PERFORMANCE_REPORT.md](file:///Users/mac/P-167/docs/COST_PERFORMANCE_REPORT.md):

| Hạng mục kiểm thử | Quy mô | Kết quả | Latency / Ghi chú thực tế |
| :--- | :---: | :---: | :--- |
| **Nhóm A — Input Safety & Quality** (10 hợp lệ, 6 Prompt Injection, 4 vu vơ) | 20 cases | **20/20 PASS (100.0%)** | Avg `0.01 ms` |
| **Nhóm B — Output Guardrails** (10 đúng vai, 10 lỗi AI/ngắn-dài/lặp ý) | 20 cases | **20/20 PASS (100.0%)** | Avg `0.008 ms`, p95 `0.018 ms` |
| **Benchmark Guardrails Rule-based** (`run_cost_perf_benchmark.py`) | 20 mẫu | **PASS (`< 200 ms`)** | Avg `0.0119 ms`, p95 `0.0177 ms`, max `0.1272 ms` |
| **Citation Accuracy** (Nhóm C — `run_deepeval_50.py`) | 10 phiên | **29/29 hợp lệ (100.0%)** | Không có citation ảo lọt qua `validate_citations` |
| **Hậu kiểm `validate_citations` với ID giả `[9999]`** (`test_insight_cli.py`) | 1 case | **PASS** | Loại bỏ hoàn toàn nhận định trỏ ID `9999` |

### Bảo mật Secret & Log
- `.env` và `.env.*` (trừ `.env.example`) được loại trừ khỏi Git (`.gitignore`) và Docker build context ([.dockerignore](file:///Users/mac/P-167/.dockerignore)).
- Structured JSON Logger (`_JsonLogFormatter` trong [src/main.py](file:///Users/mac/P-167/src/main.py)) chỉ ghi `timestamp`, `level`, `logger`, `message`; không in `OPENAI_API_KEY` hay `DATABASE_URL`.
- SQLAlchemy engine ([src/services/database.py](file:///Users/mac/P-167/src/services/database.py)) bật `hide_parameters=True`.

---

## 3. Kiểm soát Ngân sách Cứng & Phân quyền API

### Kiểm soát Ngân sách (Budget Gate)
- **Xác nhận bắt buộc trước khi chạy:** `POST /api/v1/sessions/{id}/start` ([src/api/session_budget.py](file:///Users/mac/P-167/src/api/session_budget.py)) kiểm tra `session.budget_confirmed`; nếu `False` trả ngay `HTTP 400 ("Chưa xác nhận ngân sách")`, nếu trạng thái khác `"created"` trả `HTTP 409`.
- **Chặn vượt trần token theo thời gian thực:**
  - Ở cấp graph ([src/agents/focus_group_graph.py](file:///Users/mac/P-167/src/agents/focus_group_graph.py)): `should_continue` trả `"end"` ngay khi `token_used >= max_tokens`.
  - Ở cấp DB worker ([src/services/session_runner.py](file:///Users/mac/P-167/src/services/session_runner.py)): `_record_progress` khóa dòng phiên bằng `SELECT ... FOR UPDATE`; khi `used >= estimated_tokens` tự động chuyển `status = 'stopped_budget'` và dừng stream.

### Phân quyền API & Ownership
- Header `X-User-Id` và `X-User-Role` (`"marketer" | "admin"`) được xác thực qua `api_transaction` ([src/api/session_budget.py](file:///Users/mac/P-167/src/api/session_budget.py)): đối chiếu với bảng `public.users` (`404` nếu không tìm thấy user, `403` nếu `role` không khớp).
- Truy cập Session qua `require_session` / `owned_session` ([src/services/session_store.py](file:///Users/mac/P-167/src/services/session_store.py)) luôn join `public.campaigns` lọc theo `c.user_id = :owner`, ngăn truy cập chéo dữ liệu giữa các user.
