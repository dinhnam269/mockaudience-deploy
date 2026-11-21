# Worklog — Team P-167 (MockAudience)

Ghi lại tất cả công việc đã làm theo ngày. Ai làm gì, kết quả gì.

> **Ký hiệu Status:** `✅ Done` | `🔄 WIP` | `❌ Blocked` | `⬜ Todo`

---

## [2026-11-20] — Ngày 1: Chốt Schema, Lõi AI & DB/API Cơ bản

| Member | Task | Status | Output | Time |
| :--- | :--- | :--- | :--- | :--- |
| Cả team (TV1, TV2, TV3) | `ALL-01`: Chốt `schemas.py` (6 bảng DB, API contract) & test OpenAI key trong `.env` | ⬜ Todo | *(Link commit `schemas.py`)* | - |
| [TV1 - Bạn] | `AI-01`: Tải 10–20 mẫu đa dạng từ `nvidia/Nemotron-Personas-Vietnam` | ⬜ Todo | `data/nemotron_samples.json` | - |
| [TV1 - Bạn] | `AI-02`: Viết `Meta-Agent` (few-shot Nemotron) + xuất 5–10 mẫu seed | ⬜ Todo | `meta_agent.py`, `data/seed_personas.json` | - |
| [TV1 - Bạn] | `AI-03`: Dựng `LangGraph` Focus Group 3 vòng (Vòng 3 có nhãn `decision`) | ⬜ Todo | `focus_group_graph.py`, `test_cli.py` | - |
| [TV2 - TranQuangHa] | `BE-01`: Dựng Postgres 6 bảng (`User`, `Persona`, `Campaign`, `Session`, `Message`, `Report`) + seed user | ✅ Done| Migration + `seed.py` | - |
| [TV2 - TranQuangHa] | `BE-02`: Import `seed_personas.json` + viết API `POST /personas/generate`, `POST/GET /personas` | ✅ Done | Import 8 Persona mẫu, chạy lại thêm 0. Đã nghiệm thu trên Swagger việc sinh nháp bằng OpenAI thật, lưu và đọc lại Persona. | - |
| [TV2 - TranQuangHa] | `BE-03`: Viết `POST /campaigns` (validate 1–3 ảnh <= 5MB, 3–5 `Persona`, `description`) | ⬜ Todo | API `POST /campaigns` | - |
| [TV3 - Tên] | `FE-01`: Dựng Màn hình 1 (`/personas`: tạo bằng AI, form sửa, danh sách thư viện) | ⬜ Todo | Page `/personas` (mock data) | - |
| [TV3 - Tên] | `FE-02`: Dựng Màn hình 2 (`/campaigns/new`: upload ảnh, mô tả, chọn 3–5 `Persona`) | ⬜ Todo | Page `/campaigns/new` (mock data) | - |

**Tổng kết ngày:** *(Điền cuối ngày — VD: Đã chốt xong Schema & API, AI chạy được 3 vòng trên CLI, BE xong API Persona/Campaign, FE xong khung 2 màn hình đầu).*

---

## [2026-11-21] — Ngày 2: Guardrails, Token Budget, Báo cáo Citation & Nối End-to-End

| Member | Task | Status | Output | Time |
| :--- | :--- | :--- | :--- | :--- |
| [TV1 - Bạn] | `AI-04`: Viết `input_safety` (chặn `Prompt Injection`) + node `guardrails` (2 lớp, retry tối đa 3 lần) | ⬜ Todo | `guardrails.py` gắn vào graph | - |
| [TV1 - Bạn] | `AI-05`: Viết `insight_extractor.py` + hậu kiểm xóa `Citation` trỏ `message_id` ảo | ⬜ Todo | `insight_extractor.py` | - |
| [TV2 - Tên] | `BE-04`: Viết `POST /sessions/estimate`, `/confirm-budget`, `/start` (chặn `400` nếu chưa confirm) | ⬜ Todo | 3 API quản lý ngân sách phiên | - |
| [TV2 - Tên] | `BE-05`: Nối `LangGraph` + `Insight Extractor` vào `/start`, lưu `Message` từng lượt, đếm `token_used` dừng cứng | ⬜ Todo | Background runner + `/stop` | - |
| [TV2 - Tên] | `BE-06`: Viết `GET /sessions/{id}/messages` & `GET /sessions/{id}/report` (tính `%` mua từ `decision`) | ⬜ Todo | 2 API Realtime & Report | - |
| [TV3 - Tên] | `FE-03`: Dựng Màn hình Xác nhận Budget + Phòng chat Realtime (polling 1.5s, nút Dừng, `id="msg-{id}"`) | ⬜ Todo | Page `/sessions/[id]` | - |
| [TV3 - Tên] | `FE-04`: Dựng khối `Report` + nút `[Trích dẫn]` bấm vào cuộn/highlight đúng `#msg-{id}` | ⬜ Todo | Component `Report` + `Citation` | - |
| TV2 + TV3 | `ALL-02`: Nối toàn bộ Frontend vào API thật của Backend (bỏ sạch mock) | ⬜ Todo | Bản chạy End-to-End local | - |

**Tổng kết ngày:** *(Điền cuối ngày — VD: Đã nối thông toàn bộ luồng thật từ trình duyệt đến DB/AI, chạy được 1 phiên hoàn chỉnh ra Report có Citation).*

---

## [2026-11-22] — Ngày 3: Test Lỗi Bắt Buộc, Tinh Chỉnh & Chốt Demo G2

| Member | Task | Status | Output | Time |
| :--- | :--- | :--- | :--- | :--- |
| [TV1 - Bạn] | `AI-06`: Test 2–3 sản phẩm thật chống `sycophancy` + chạy 10–15 test case `Guardrails` | ⬜ Todo | `eval_g2_log.txt` | - |
| [TV2 - Tên] | `BE-07`: Test 3 ca chặn cứng (chưa confirm budget, chạm trần token, `Prompt Injection`) + đo chi phí/thời gian | ⬜ Todo | Log 3 ca test + bảng số liệu | - |
| [TV3 - Tên] | `FE-05`: Hoàn thiện UI báo lỗi (`Prompt Injection`, *"đang suy nghĩ thêm..."*, hết ngân sách) + banner giới hạn AI | ⬜ Todo | UI xử lý đủ lỗi theo PRD | - |
| Cả team (TV1, TV2, TV3) | `ALL-03`: Đóng băng code, nghiệm thu 100% Checklist G2 trên 2 sản phẩm thật + quay video backup | ⬜ Todo | `demo_g2_backup.mp4` | - |

**Tổng kết ngày:** *(Điền cuối ngày — VD: Pass 100% checklist nghiệm thu G2, thời gian chạy X phút/phiên, chi phí $0.0X/phiên, đã có video backup).*