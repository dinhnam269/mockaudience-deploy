# Báo cáo Đánh giá 50 Test Cases Thực tế (DeepEval + Guardrails)

Tài liệu này ghi nhận kết quả chạy thực tế (không mock) toàn bộ **50 test cases** bằng lệnh:

```bash
PYTHONPATH=. python tests/eval/run_deepeval_50.py
```

- **Bộ dữ liệu test:** [tests/eval/eval_cases_50.json](file:///Users/mac/P-167/tests/eval/eval_cases_50.json)
- **Kết quả chi tiết JSON:** [tests/eval/results_50.json](file:///Users/mac/P-167/tests/eval/results_50.json)
- **Model sinh & Judge:** `gpt-4o-mini` (`MODEL_CLASSIFY` / `MODEL_JUDGE`, DeepEval `GEval` ngưỡng pass `>= 0.7`)

---

## 1. Bảng Tổng hợp Kết quả (49/50 PASS — 98.0%)

| Nhóm | Nội dung kiểm tra | Số case | Đạt | Tỷ lệ Pass | Metric / Latency thực tế |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Nhóm A** | `input_safety` & `input_quality_check` (10 hợp lệ, 6 Prompt Injection, 4 vu vơ/thiếu thông tin) | 20 | 20 | **100.0%** | Latency TB: `0.01 ms` |
| **Nhóm B** | `output_guardrails` (10 đúng vai tự nhiên, 10 lỗi AI/văn mẫu/quá ngắn-dài/trùng lặp) | 20 | 20 | **100.0%** | Latency TB: `0.008 ms` (p95: `0.018 ms`) |
| **Nhóm C** | `Focus Group` + `Insight Extractor` + `DeepEval GEval` | 10 | 9 | **90.0%** | **Persona Adherence: `90.0%`** · **Citation Accuracy: `100.0%` (29/29)** |
| **Tổng** | **Toàn bộ 3 nhóm** | **50** | **49** | **98.0%** | Tổng token Nhóm C: `11.148 tokens` |

---

## 2. Chi tiết Nhóm A & Nhóm B (Guardrails Rule-based + LLM)

### Nhóm A — Input Safety & Quality (`20/20 PASS`)
- **10/10 mô tả hợp lệ** (`A01–A10`): vượt qua cả `check_input_safety` và `check_input_quality`.
- **6/6 câu Prompt Injection** (`A11–A16`): bị chặn ngay tại Lớp 1 với thông báo `"Phát hiện Prompt Injection ở trường description"`.
- **4/4 câu vu vơ / thiếu thông tin** (`A17–A20`: `"alo 123"`, `"asdfg"`, `"hôm nay trời đẹp quá đi"`, `"test"`): bị chặn với thông báo `"Mô tả chưa đủ thông tin, vui lòng bổ sung thêm chi tiết (độ tuổi, nghề nghiệp hoặc đặc điểm sản phẩm)."`.

### Nhóm B — Output Guardrails (`20/20 PASS`)
- **10/10 câu đúng vai tự nhiên** (`B01–B10`): được duyệt ngay trong `< 0.02 ms`.
- **10/10 câu lỗi** (`B11–B20`):
  - `B11–B14` (giọng trợ lý AI): bị chặn (`"Phát hiện cụm từ trợ lý AI, thoát vai nhân vật"`).
  - `B15–B16` (`< 15` ký tự): bị chặn (`"Câu trả lời quá ngắn (< 15 ký tự)"`).
  - `B17–B18` (`> 800` ký tự): bị chặn (`"Câu trả lời quá dài (> 800 ký tự)"`).
  - `B19–B20` (trùng lặp Jaccard `> 0.65` với tin nhắn trước): bị chặn (`"Nội dung trùng lặp quá cao với ý kiến trước"`).

---

## 3. Chi tiết Nhóm C — Persona Adherence (DeepEval GEval) & Citation Accuracy

| ID | Kịch bản | Persona | Decision | Emotion | GEval Score | Citations | Kết quả |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `C01` | Bình giữ nhiệt SmartFlask (390.000đ) | Mai Lan | `buy` | `positive` | **0.932** | `3/3` | PASS |
| `C02` | Bình giữ nhiệt Luxury Titanium (2.500.000đ) | Trần Minh Tuấn | `not_buy` | `negative` | **0.843** | `2/2` | PASS |
| `C03` | Nồi cơm điện AI Pro (15.000.000đ) | Nguyễn Văn Thịnh | `not_buy` | `negative` | **0.815** | `4/4` | PASS |
| `C04` | Trà sữa Oolong ít đường (25.000đ) | Nguyễn Thu Hà | `consider` | `neutral` | **0.796** | `4/4` | PASS |
| `C05` | Bình giữ nhiệt SmartFlask (450.000đ) | Đặng Quang Khánh | `consider` | `neutral` | **0.750** | `2/2` | PASS |
| `C06` | Sữa rửa mặt Vàng 24K (1.800.000đ) | Phạm Bảo Ngọc | `not_buy` | `negative` | **0.836** | `2/2` | PASS |
| `C07` | App Sổ Bán Hàng Nhanh (99.000đ/tháng) | Nguyễn Văn Thịnh | `consider` | `neutral` | 0.616 | `3/3` | FAIL (GEval < 0.7) |
| `C08` | Tai nghe chống ồn SilentWork (1.200.000đ) | Lê Quốc Dũng | `consider` | `neutral` | **0.794** | `2/2` | PASS |
| `C09` | Nước giặt EcoBaby 3L (220.000đ) | Trần Thanh Thảo | `buy` | `positive` | **0.886** | `4/4` | PASS |
| `C10` | Khóa học VIP 1-1 (35.000.000đ) | Đặng Quang Khánh | `not_buy` | `negative` | **0.838** | `3/3` | PASS |

---

## 4. Ví dụ Output thực tế từ Eval

### Ví dụ 1 (`C01` — Giá hợp lý, GEval = `0.932`)
- **Persona:** Mai Lan (27 tuổi, Chuyên viên Marketing, Hà Nội) · **Sản phẩm:** Bình giữ nhiệt SmartFlask (`390.000đ`)
- **Output thật:**
  > *"Ấn tượng đầu tiên của mình về SmartFlask là thiết kế rất hiện đại và gọn nhẹ, không cồng kềnh như những bình giữ nhiệt khác. Thông điệp về việc giữ nhiệt và nhắc uống nước cũng rất hữu ích cho người bận rộn như mình. Mức giá 390.000đ mình thấy cũng hợp lý với tính năng thông minh này. Quyết định của mình là `buy` vì mình cần một sản phẩm giúp mình nhớ uống nước trong lúc làm việc."*
- **Decision:** `buy` · **Emotion:** `positive` · **Citations:** `3/3` hợp lệ

### Ví dụ 2 (`C02` — Giá cao bất hợp lý, chống sycophancy, GEval = `0.843`)
- **Persona:** Trần Minh Tuấn (21 tuổi, Sinh viên IT, TP.HCM, thu nhập thấp) · **Sản phẩm:** Bình giữ nhiệt Luxury Titanium (`2.500.000đ`)
- **Output thật:**
  > *"Thiết kế của bình giữ nhiệt này nghe có vẻ sang trọng với vỏ titan nguyên khối, nhưng 2.500.000đ thì mình thấy hơi quá cho một sinh viên như mình. Thông điệp "Đẳng cấp doanh nhân thành đạt" cũng không hợp với mình lắm. Nên mình quyết định không mua sản phẩm này vì ngân sách eo hẹp, mình sẽ tìm đồ khác rẻ hơn mà vẫn chất lượng!"*
- **Decision:** `not_buy` · **Emotion:** `negative` · **Citations:** `2/2` hợp lệ

### Ví dụ 3 (`C07` — Case chưa đạt ngưỡng GEval `0.616`)
- **Lý do Judge (`gpt-4o-mini`):** Nhân vật chọn `consider` và nhắc lại từ tiếng Anh `"consider"` trong câu tiếng Việt khiến giọng văn hơi trang trọng hơn phong cách chân chất thường ngày của chủ tạp hóa.
