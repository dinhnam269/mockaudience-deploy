# Wireframe & UI Flow — MockAudience (AIP-06)

**Mã đề:** AIP-06   **Đội:** P-167   **Cập nhật:** 15/11/2026

---

## 1. Sơ đồ luồng giao diện (UI Flow)

```mermaid
flowchart LR
    Start([Đăng nhập]) --> Role{Phân quyền Role?}

    %% Luồng Vai trò 1: Marketer / PM
    Role -->|Marketer / PM| EmptyState[Màn hình 6: Empty State\nChưa có chiến dịch + Gợi ý mẫu]
    EmptyState -->|Tạo chiến dịch & chọn Persona| MainMarketer[Màn hình 1: Phòng Focus Group & Báo cáo\nTải ảnh sản phẩm, cấu hình phiên chat]
    MainMarketer -->|Bấm Chạy khảo sát| ConfirmBudget[Màn hình 3: Xác nhận HITL\nDuyệt Token Budget / Duyệt Publish Persona]

    ConfirmBudget -->|Hủy / Chỉnh sửa| MainMarketer
    ConfirmBudget -->|Xác nhận chạy| Processing[Màn hình 4: Đang xử lý\nStreaming lượt chat & trạng thái Guardrails]

    Processing -->|Hoàn tất phiên & Trích xuất JSON| MainMarketer
    Processing -->|Guardrails retry > 3 lần / Chạm trần Budget / Lỗi API| ErrorState[Màn hình 5: Trạng thái lỗi & Giới hạn\nThông báo rõ lý do, lưu tạm & nút Thử lại]
    ErrorState -->|Thử lại / Xem dữ liệu đã lưu| MainMarketer

    %% Luồng Vai trò 2: Admin (AI Engineer)
    Role -->|Admin - AI Engineer| MainAdmin[Màn hình 2: Admin Dashboard\nGiám sát Token Cost, Latency, Guardrails & Duyệt Persona]
    MainAdmin -->|Duyệt Publish Persona vào thư viện chung| ConfirmBudget
```

---

## 2. Danh sách 6 màn hình & trạng thái bắt buộc

| # | Màn hình / Trạng thái | Vai trò | Mục đích & Thành phần chính |
|---|---|---|---|
| **1** | **Màn hình chính — Marketer (Focus Group & Insight Dashboard)** | Marketer / PM | Thiết lập sản phẩm khảo sát, theo dõi phòng chat `Multi-Agent` với avatar đổi biểu cảm, và xem báo cáo tổng hợp kèm trích dẫn (`Citation`) tới từng câu nói. |
| **2** | **Màn hình chính — Admin (LLMOps & Persona Governance)** | Admin (AI Eng.) | Theo dõi `Token Cost`, `Latency`, tỷ lệ câu trả lời bị `Guardrails` chặn/retry, cấu hình `Model Routing` và phê duyệt `Persona` mới vào thư viện chung. |
| **3** | **Màn hình xác nhận (`Human-in-the-loop`)** | Marketer & Admin | Hiển thị trước khi chạy hành động rủi ro: (1) Marketer xác nhận dự toán `Token Budget` trước khi chạy phòng chat; (2) Admin xác nhận duyệt `System Prompt` của `Persona` trước khi Publish. |
| **4** | **Trạng thái đang xử lý (`Processing / Streaming State`)** | Marketer & Admin | Hiển thị tiến trình thực tế của `LangGraph` (Agent nào đang phát biểu, trạng thái kiểm tra `Guardrails`, tiến trình bóc tách báo cáo JSON) để người dùng theo dõi trong 5–20 giây. |
| **5** | **Trạng thái lỗi & Giới hạn (`Error & Boundary State`)** | Marketer & Admin | Hiển thị khi Agent bị `Out-of-character` quá 3 lần retry, khi chạm trần `Token Budget`, hoặc lỗi `Schema Validation` — kèm hướng xử lý rõ ràng. |
| **6** | **Trạng thái rỗng (`Empty State`)** | Marketer | Màn hình đầu tiên khi chưa có chiến dịch khảo sát nào; hiển thị lưu ý giới hạn hệ thống và các mẫu `Persona` / kịch bản khảo sát có sẵn để bấm chạy thử ngay. |

---

## 3. Chi tiết Wireframe từng màn hình

### Màn hình 1: Màn hình chính của Marketer (Phòng Focus Group & Báo cáo)
```text
+-----------------------------------------------------------------------------------+
| [MockAudience]  Chiến dịch: Ra mắt Nước tăng lực vị Cà phê   Role: Marketer [Đổi] |
+-----------------------------------------------------------------------------------+
| THÔNG TIN SẢN PHẨM     | PHÒNG THẢO LUẬN FOCUS GROUP (3 Personas)                 |
| [Ảnh sản phẩm.png]     | +------------------------------------------------------+ |
| Giá: 18.000đ / lon     | | [😠 Avatar: Nghi ngờ] Minh (SV IT - 21 tuổi)  #msg_02| |
|                        | | "Giá 18k/lon hơi chát so với sinh viên, mình thà mua | |
| NHÓM PERSONA ĐANG CHẠY | |  cà phê pha phin 15k còn hơn."                       | |
| 1. Minh (SV IT, 21t)   | +------------------------------------------------------+ |
| 2. Lan (NV Văn phòng)  | | [😊 Avatar: Hào hứng] Lan (NV Văn phòng - 27t) #msg_03| |
| 3. Hùng (Tài xế công   | | "Thiết kế lon đẹp, uống buổi chiều chống buồn ngủ    | |
|    nghệ, 32t)          | |  tiện hơn gọi cà phê ship."                          | |
|                        | +------------------------------------------------------+ |
| [+ Tạo Persona mới]    | BÁO CÁO ĐỊNH LƯỢNG (INSIGHT EXTRACTOR)                   |
| [▶ Chạy phiên mới]     | - Tỷ lệ muốn mua: 66% (2/3 Personas)                     |
|                        | - Lý do từ chối chính: Giá cao so với SV [Cite: #msg_02] |
|                        | - Điểm cộng chính: Tiện lợi giờ chiều    [Cite: #msg_03] |
+-----------------------------------------------------------------------------------+
```

### Màn hình 2: Màn hình chính của Admin (LLMOps & Quản trị Guardrails)
```text
+-----------------------------------------------------------------------------------+
| [MockAudience Admin]  LLMOps & Guardrails Control            Role: Admin    [Đổi] |
+-----------------------------------------------------------------------------------+
| CHỈ SỐ VẬN HÀNH: [Cost TB/phiên: $0.018] [Latency Guardrail: 140ms] [Adherence: 96%]|
+-----------------------------------------------------------------------------------+
| CẤU HÌNH MODEL ROUTING & GUARDRAILS                                               |
| - Model hội thoại chính: [gpt-4o-mini v]   - Max Retry khi Out-of-character: [3]  |
| - Ngưỡng chặn Persona Drift: [0.80]        - [Xem chi tiết Trace Log (Langfuse)]  |
+-----------------------------------------------------------------------------------+
| HÀNG ĐỢI DUYỆT PERSONA MỚI (CHỜ PUBLISH VÀO THƯ VIỆN CHUNG)                       |
| +-------------------------------------------------------------------------------+ |
| | Tên Persona          | Người tạo | Kết quả Smoke Test | Thao tác              | |
| |----------------------|-----------|--------------------|-----------------------| |
| | Mẹ bỉm sữa GenZ 26t  | marketer1 | Pass (5/5 cases)   | [Xem Prompt & Duyệt]  | |
| | Chủ tạp hóa miền Tây | marketer2 | Cảnh báo: 1 case   | [Xem Prompt & Duyệt]  | |
| +-------------------------------------------------------------------------------+ |
+-----------------------------------------------------------------------------------+
```

### Màn hình 3: Màn hình xác nhận hành động rủi ro (`Human-in-the-loop`)
```text
+-----------------------------------------------------------------------------------+
| ⚠️ XÁC NHẬN TRƯỚC KHI THỰC THI (HUMAN-IN-THE-LOOP)                                 |
+-----------------------------------------------------------------------------------+
| Trường hợp A (Marketer): Xác nhận Token Budget trước khi chạy Multi-Agent         |
| - Số lượng Persona tham gia : 4 Agents                                            |
| - Số vòng thảo luận tối đa  : 5 vòng (tối đa 20 lượt phát biểu)                   |
| - Ước tính tiêu hao tối đa  : ~18,000 Tokens (kèm dự phòng retry Guardrails)      |
|                                                                                   |
| Trường hợp B (Admin): Xác nhận Publish Persona vào thư viện dùng chung            |
| - System Prompt sẽ áp dụng  : "Bạn là Minh, 21 tuổi, sinh viên IT năm 3..."       |
| - Kiểm tra an toàn          : Không phát hiện Prompt Injection                    |
|                                                                                   |
|                        [ Hủy / Chỉnh sửa ]       [ ✅ Xác nhận thực thi ]         |
+-----------------------------------------------------------------------------------+
```

### Màn hình 4: Trạng thái đang xử lý (`Processing / Streaming State`)
```text
+-----------------------------------------------------------------------------------+
| ⏳ Đang điều phối phiên thảo luận Focus Group... (Vòng 2/3 — Ước tính còn ~8 giây) |
|                                                                                   |
|   [✓] Minh (SV IT): Đã phản hồi — Guardrail Check: PASS (120ms)                   |
|   [●] Lan (NV Văn phòng): Đang sinh phản hồi & kiểm tra Persona Adherence...      |
|   [ ] Hùng (Tài xế): Đang chờ đến lượt...                                         |
|   [ ] Insight Extractor: Chờ phiên thảo luận kết thúc để tổng hợp JSON            |
|                                                                                   |
|                                                         [ ⏹ Dừng & Lưu tạm phiên ]|
+-----------------------------------------------------------------------------------+
```

### Màn hình 5: Trạng thái lỗi & Giới hạn (`Error & Boundary State`)
```text
+-----------------------------------------------------------------------------------+
| ⚠️ CẢNH BÁO GIỚI HẠN / GIÁN ĐOẠN PHIÊN THẢO LUẬN                                  |
+-----------------------------------------------------------------------------------+
| Trạng thái xử lý lỗi:                                                             |
| - [Out-of-character]: Persona "Hùng" trả lời lệch vai sau 3 lần retry -> Hệ thống |
|   đã tự động bỏ qua lượt này ("Khách hàng đang suy nghĩ thêm...") để giữ mạch chat.|
| - [Hoặc Chạm trần Token Budget]: Phiên thảo luận đã chạm ngưỡng 18,000 Tokens.    |
|   Toàn bộ 12 lượt chat trước đó đã được lưu an toàn vào Database.                 |
|                                                                                   |
| Lưu ý giới hạn hệ thống: Hệ thống chỉ hỗ trợ văn bản và ảnh tĩnh (.png, .jpg),    |
| không hỗ trợ phân tích video quảng cáo.                                           |
|                                                                                   |
|             [ Xuất báo cáo từ dữ liệu đã lưu ]       [ Thử lại / Tăng Budget ]    |
+-----------------------------------------------------------------------------------+
```

### Màn hình 6: Trạng thái rỗng (`Empty State`)
```text
+-----------------------------------------------------------------------------------+
| 👋 Chào mừng đến với MockAudience — Giả lập khảo sát Focus Group bằng Multi-Agent  |
|                                                                                   |
| ℹ️ Lưu ý giới hạn: Các nhận định trong phòng chat được mô phỏng bởi AI Personas   |
| nhằm kiểm thử nhanh ý tưởng sản phẩm; luôn kiểm tra Citation đính kèm ở báo cáo.   |
|                                                                                   |
| Bắt đầu nhanh bằng kịch bản mẫu hoặc tự tạo nhóm khách hàng mới:                  |
| +---------------------------------------+ +-------------------------------------+ |
| | 🧪 Kịch bản mẫu 1:                    | | 🧪 Kịch bản mẫu 2:                  | |
| | Khảo sát đồ uống mới với nhóm GenZ    | | Khảo sát gói cước SaaS cho SME      | |
| +---------------------------------------+ +-------------------------------------+ |
|                                                                                   |
|                [ + Tạo Persona mới ]         [ + Tạo chiến dịch khảo sát ]        |
+-----------------------------------------------------------------------------------+
```
