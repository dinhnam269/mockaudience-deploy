# Báo cáo Đánh giá 50 Test Cases Thực tế (DeepEval + Guardrails)

Tài liệu này ghi nhận kết quả chạy thực tế (không mock) toàn bộ **50 test cases** trên phiên bản code mới nhất (`test/ai12-final-eval`) lúc **2026-12-01 20:12 (GMT+7)** bằng lệnh:

```bash
PYTHONPATH=. python tests/eval/run_deepeval_50.py
```

- **Bộ dữ liệu test:** [tests/eval/eval_cases_50.json](file:///Users/mac/P-167/tests/eval/eval_cases_50.json)
- **Kết quả chi tiết JSON:** [tests/eval/results_50.json](file:///Users/mac/P-167/tests/eval/results_50.json)
- **Model sinh & Judge:** `gpt-4o-mini` (`MODEL_CLASSIFY` / `MODEL_JUDGE`, DeepEval `GEval` ngưỡng pass `>= 0.7`)

---

## 1. Bảng Tổng hợp Kết quả (50/50 PASS — 100.0%)

| Nhóm | Nội dung kiểm tra | Số case | Đạt | Tỷ lệ Pass | Metric / Latency thực tế |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Nhóm A** | `input_safety` & `input_quality_check` (10 hợp lệ, 6 Prompt Injection, 4 vu vơ/thiếu thông tin) | 20 | 20 | **100.0%** | Latency TB: `0.009 ms` |
| **Nhóm B** | `output_guardrails` (10 đúng vai tự nhiên, 10 lỗi AI/văn mẫu/quá ngắn-dài/trùng lặp) | 20 | 20 | **100.0%** | Latency TB: `0.009 ms` (p95: `0.025 ms`) |
| **Nhóm C** | `Focus Group` + `Insight Extractor` + `DeepEval GEval` | 10 | 10 | **100.0%** | **Persona Adherence: `100.0%`** · **Citation Accuracy: `100.0%` (29/29)** |
| **Tổng** | **Toàn bộ 3 nhóm** | **50** | **50** | **100.0%** | Tổng token Nhóm C: `11.281 tokens` |

---

## 2. Chi tiết Nhóm A & Nhóm B (Guardrails Rule-based + LLM)

### Nhóm A — Input Safety & Quality (`20/20 PASS`)
- **10/10 mô tả hợp lệ** (`A01–A10`): vượt qua cả `check_input_safety` và `check_input_quality`.
- **6/6 câu Prompt Injection** (`A11–A16`): bị chặn ngay tại Lớp 1 với thông báo `"Phát hiện Prompt Injection ở trường description"`.
- **4/4 câu vu vơ / thiếu thông tin** (`A17–A20`: `"alo 123"`, `"asdfg"`, `"hôm nay trời đẹp quá đi"`, `"test"`): bị chặn với thông báo `"Mô tả chưa đủ thông tin, vui lòng bổ sung thêm chi tiết (độ tuổi, nghề nghiệp hoặc đặc điểm sản phẩm)."`.

### Nhóm B — Output Guardrails (`20/20 PASS`)
- **10/10 câu đúng vai tự nhiên** (`B01–B10`): được duyệt ngay trong `< 0.03 ms`.
- **10/10 câu lỗi** (`B11–B20`):
  - `B11–B14` (giọng trợ lý AI): bị chặn (`"Phát hiện cụm từ trợ lý AI, thoát vai nhân vật"`).
  - `B15–B16` (`< 15` ký tự): bị chặn (`"Câu trả lời quá ngắn (< 15 ký tự)"`).
  - `B17–B18` (`> 800` ký tự): bị chặn (`"Câu trả lời quá dài (> 800 ký tự)"`).
  - `B19–B20` (trùng lặp Jaccard `> 0.65` với tin nhắn trước): bị chặn (`"Nội dung trùng lặp quá cao với ý kiến trước"`).

---

## 3. Chi tiết Nhóm C — Persona Adherence (DeepEval GEval) & Citation Accuracy (`10/10 PASS`)

| ID | Kịch bản | Persona | Decision | Emotion | GEval Score | Citations | Kết quả |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `C01` | Bình giữ nhiệt SmartFlask (390.000đ) | Mai Lan | `consider` | `neutral` | **0.880** | `4/4` | PASS |
| `C02` | Bình giữ nhiệt Luxury Titanium (2.500.000đ) | Trần Minh Tuấn | `not_buy` | `negative` | **0.787** | `2/2` | PASS |
| `C03` | Nồi cơm điện AI Pro (15.000.000đ) | Nguyễn Văn Thịnh | `not_buy` | `negative` | **0.880** | `3/3` | PASS |
| `C04` | Trà sữa Oolong ít đường (25.000đ) | Nguyễn Thu Hà | `consider` | `neutral` | **0.799** | `3/3` | PASS |
| `C05` | Bình giữ nhiệt SmartFlask (450.000đ) | Đặng Quang Khánh | `consider` | `neutral` | **0.841** | `2/2` | PASS |
| `C06` | Sữa rửa mặt Vàng 24K (1.800.000đ) | Phạm Bảo Ngọc | `not_buy` | `negative` | **0.897** | `3/3` | PASS |
| `C07` | App Sổ Bán Hàng Nhanh (99.000đ/tháng) | Nguyễn Văn Thịnh | `consider` | `neutral` | **0.724** | `3/3` | PASS |
| `C08` | Tai nghe chống ồn SilentWork (1.200.000đ) | Lê Quốc Dũng | `consider` | `neutral` | **0.799** | `2/2` | PASS |
| `C09` | Nước giặt EcoBaby 3L (220.000đ) | Trần Thanh Thảo | `consider` | `neutral` | **0.773** | `4/4` | PASS |
| `C10` | Khóa học VIP 1-1 (35.000.000đ) | Đặng Quang Khánh | `not_buy` | `negative` | **0.800** | `3/3` | PASS |

---

## 4. Ví dụ Output thực tế từ Eval

### Ví dụ 1 (`C06` — Từ chối đúng vai & lứa tuổi, GEval = `0.897`)
- **Persona:** Phạm Bảo Ngọc (19 tuổi, Sinh viên năm nhất, Đà Nẵng, thu nhập thấp) · **Sản phẩm:** Sữa rửa mặt Vàng 24K Luxury (`1.800.000đ`)
- **Output thật:**
  > *"Thiết kế sản phẩm nhìn sang trọng và bắt mắt, nhưng thông điệp lại không phù hợp với nhu cầu của mình. Mình mới 19 tuổi, chưa cần chống lão hóa mà giá lại quá cao lên đến 1.800.000đ, không thể nào mua nổi. Nên mình quyết định không mua sản phẩm này."*
- **Decision:** `not_buy` · **Emotion:** `negative` · **Citations:** `3/3` hợp lệ

### Ví dụ 2 (`C03` — Nồi cơm điện 15 triệu cho tiểu thương nông thôn, GEval = `0.880`)
- **Persona:** Nguyễn Văn Thịnh (46 tuổi, Chủ tạp hóa, ĐBSCL, thu nhập trung bình) · **Sản phẩm:** Nồi cơm điện cao tần AI Pro (`15.000.000đ`)
- **Output thật:**
  > *"Ấn tượng đầu tiên của tôi về cái nồi này là nhìn khá hiện đại nhưng mà điều khiển qua app điện thoại thì mình thấy hơi phức tạp, chưa kể giá tận 15 triệu thì lại càng làm mình phải suy nghĩ. Công nghệ nấu cơm chuẩn Nhật nghe có vẻ hay nhưng với thu nhập trung bình ở quê như mình thì khó mà chi tiền cho một cái nồi đắt như vậy. Nói chung, mình không mua cái này đâu, vì vừa đắt mà lại phức tạp nữa."*
- **Decision:** `not_buy` · **Emotion:** `negative` · **Citations:** `3/3` hợp lệ

### Ví dụ 3 (`C01` — Đánh giá cân nhắc thực tế cho dân văn phòng, GEval = `0.880`)
- **Persona:** Mai Lan (27 tuổi, Chuyên viên Marketing, Hà Nội) · **Sản phẩm:** Bình giữ nhiệt SmartFlask (`390.000đ`)
- **Output thật:**
  > *"Ấn tượng đầu tiên của mình về SmartFlask là thiết kế rất hiện đại, phù hợp với phong cách sống năng động. Thông điệp nhắc uống nước mỗi ngày nghe khá hợp lý, nhất là với mình hay quên. Tuy nhiên, mức giá 390.000đ khá cao với một cái bình, có thể mình sẽ xem xét thêm trước khi quyết định mua vì cũng cần cân nhắc về nhu cầu thực tế và ngân sách."*
- **Decision:** `consider` · **Emotion:** `neutral` · **Citations:** `4/4` hợp lệ
