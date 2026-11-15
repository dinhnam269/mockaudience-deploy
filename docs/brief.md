# MockAudience — Brief

**Mã đề:** AIP-06   **Đội:** P-167   **Ngày:** 15/11/2026

## Bài toán
Các Marketing Agency và đội Product R&D tốn nhiều tuần và hàng chục triệu đồng để tổ chức một buổi Focus Group phỏng vấn người thật nhằm test ý tưởng sản phẩm. Khi thử dùng các chatbot AI thông thường để đóng vai khách hàng, AI rất dễ bị thoát vai (`Persona Drift` / `Out-of-character`), trả lời dài dòng như văn mẫu không thể thống kê định lượng, đồng thời doanh nghiệp không kiểm soát được `Token Cost` và `Latency` khi cho nhiều Agent thảo luận cùng lúc.

## Người dùng mục tiêu
- **Vai trò 1 — Marketer / Product Manager:** Tạo nhóm khách hàng ảo (`AI Personas`) từ mô tả ngắn, chạy phiên thảo luận nhóm về sản phẩm và nhận báo cáo định lượng; đo bằng thời gian hoàn thành một đợt khảo sát và số chiến dịch chạy thử.
- **Vai trò 2 — Admin (AI Engineer):** Quản lý cấu hình `Guardrails`, duyệt `Persona` vào thư viện chung, và giám sát `Token Cost` / `Latency` qua `Trace Log`; đo bằng chi phí trung bình mỗi phiên thảo luận và tỷ lệ câu trả lời đúng vai.

## Giải pháp
Nền tảng SaaS giúp giả lập phòng thảo luận Focus Group bằng hệ thống `Multi-Agent`:
- **Meta-Agent Builder:** Nhận mô tả chân dung khách hàng (độ tuổi, nghề nghiệp, thói quen chi tiêu) để tự động sinh cấu hình `System Prompt` và bộ ảnh avatar theo cảm xúc cho từng `Persona`.
- **Multi-Agent Focus Group:** Cho phép 3–5 `Persona Agent` thảo luận trực tiếp với nhau về hình ảnh và giá bán sản phẩm do Marketer tải lên.
- **Guardrails & Model Routing:** Lớp kiểm duyệt kiểm tra đầu ra (`Latency` < 200ms với lớp rule/classifier nhẹ) để chặn câu trả lời bị `Out-of-character` và yêu cầu sinh lại ngầm; kết hợp `Model Routing` giữa model nhỏ và model lớn để tối ưu chi phí.
- **Insight Extractor:** Tự động tổng hợp lịch sử chat thành Dashboard JSON (tỷ lệ muốn mua, `Sentiment`, từ khóa chính) kèm trích dẫn (`Citation`) tới từng câu nói cụ thể trong phòng chat.

## Vì sao cần AI
- **Bắt buộc dùng LLM / Agent:** Sinh cấu hình tính cách từ mô tả tự nhiên, duy trì lập luận đa chiều giữa các `Persona` dựa trên hình ảnh/thông tin sản phẩm, phân loại cảm xúc câu nói để đổi biểu cảm avatar, và bóc tách hội thoại tự do thành báo cáo có cấu trúc (`Structured Output`).
- **Phần mềm thường:** Giao diện phòng chat, đổi ảnh tĩnh theo trạng thái cảm xúc, quản lý hạn mức `Token Budget`, lưu lịch sử vào PostgreSQL và vẽ biểu đồ trên Dashboard.

## Không làm (Non-goals)
- Không render nhân vật 3D hay lip-sync video (chỉ đổi ảnh avatar tĩnh 2D theo trạng thái cảm xúc).
- Không tự fine-tune LLM mới hay thu thập dữ liệu cá nhân của người dùng thật (chỉ dùng `Prompt Engineering`, `Structured Output` và `Guardrails` trên các model sẵn có).
- Không tự động chạy quảng cáo hay đăng bài lên mạng xã hội (chỉ dừng ở môi trường sandbox khảo sát nội bộ).

## Đo thành công bằng gì
- **Thời gian khảo sát:** Giảm thời gian từ lúc nhập mô tả `Persona` đến khi xuất xong Dashboard báo cáo xuống **< 10 phút / phiên**.
- **Độ giữ vai (`Persona Adherence`):** **≥ 95%** lượt phản hồi trong phòng chat đạt chuẩn giữ vai trên bộ test `DeepEval` sau khi đi qua `Guardrails`.
- **Tối ưu chi phí (`Token Cost`):** Giảm **≥ 30%** chi phí token mỗi phiên thảo luận nhờ `Model Routing` so với việc gọi 100% model lớn mà không làm giảm điểm đánh giá chất lượng hội thoại.
