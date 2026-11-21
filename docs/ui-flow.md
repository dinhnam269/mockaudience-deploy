# MockAudience — UI Flow & Wireframe Specification (Gate 1)

> **Mã đề:** AIP-06 · **Đội:** P-167  · **Cập nhật:** 16/11/2026

---

## 1. Sơ đồ luồng giao diện tổng thể (UI Flow Diagram)

Hai sơ đồ dưới đây tách theo vai trò. Mũi tên ghi hành động hoặc điều kiện chuyển màn hình; các xử lý nội bộ và quy tắc phục hồi được diễn giải ở SCR-07. Persona được Marketer gửi duyệt sẽ xuất hiện trong hàng đợi của Admin.

### 1.1. Marketer / Product Manager

```mermaid
flowchart TD
    Login["Đăng nhập Marketer"] --> M1["SCR-01: Dashboard"]
    M1 -->|Chưa có Campaign| Empty["SCR-08A: Trạng thái rỗng"]
    Empty -->|Tạo Persona| PInput["SCR-02A: Nhập mô tả"]
    Empty -->|Dùng Persona có sẵn| C1["SCR-02B: Tạo Campaign"]
    M1 -->|Tạo Persona| PInput
    PInput -->|Bấm Tạo| PWait["Đang tạo Persona"]
    PWait -->|Thành công| PReview["SCR-02A: Xem và sửa nháp"]
    PWait -->|Lỗi| PError["SCR-07: Giữ mô tả và thử lại"]
    PError -->|Thử lại| PWait
    PReview -->|Lưu dùng riêng| M1
    PReview -->|Gửi duyệt thư viện chung| Pending["Chờ Admin duyệt"]
    Pending --> M1

    M1 -->|Tạo Campaign| C1
    C1 -->|Input không hợp lệ| CError["SCR-07: Báo lỗi tại trường"]
    CError -->|Sửa input| C1
    C1 -->|Hợp lệ, xem dự toán| Budget["SCR-03A: Xác nhận ngân sách"]
    Budget -->|Hủy hoặc sửa| C1
    Budget -->|Xác nhận| Room["SCR-04: Phòng Focus Group"]
    Room -->|Đang tạo lượt mới| Wait["Trạng thái đang xử lý"]
    Wait -->|Lượt hợp lệ| Room
    Wait -->|Lỗi| RoomError["SCR-07: Thông báo và phục hồi"]
    RoomError -->|Tiếp tục hoặc bỏ lượt theo loại lỗi| Room
    Room -->|Đủ số vòng| ReportWait["Đang tạo báo cáo"]
    ReportWait -->|Thành công| Report["SCR-05: Báo cáo"]
    ReportWait -->|Lỗi báo cáo| ReportError["SCR-07: Tạo lại báo cáo"]
    ReportError -->|Bấm Tạo lại| ReportWait
    Report -->|Bấm Citation| Citation["Mở message gốc"]
    Citation -->|Đóng| Report
    Room -->|Bấm Dừng| Stopped["Lưu hội thoại; dừng phiên"]
    Room -->|Chạm hạn mức| Limit["SCR-07: Hết ngân sách"]
    Limit -->|Chọn tạo báo cáo từ dữ liệu đã có| ReportWait
    Limit -->|Về Dashboard| M1

    M1 -->|Chọn Xoá Campaign| Delete["SCR-03C: Xác nhận xoá"]
    Delete -->|Hủy| M1
    Delete -->|Xác nhận| Deleted["Xoá mềm; có thể khôi phục trong 7 ngày"]
    Deleted --> M1
```

**Điểm cần chốt với PRD:** Sau **Dừng**, sơ đồ dừng tại hội thoại đã lưu vì PRD chưa quy định có tự tạo báo cáo hay không. Nút tạo báo cáo sau khi hết ngân sách cần quy tắc dành token cho bước báo cáo.

### 1.2. Admin / AI Engineer

```mermaid
flowchart TD
    Login["Đăng nhập Admin"] --> A1["SCR-06: Dashboard Admin"]
    A1 -->|Lọc theo ngày và Campaign| Sessions["Danh sách phiên phù hợp"]
    Sessions -->|Xem phiên| Trace["Chi tiết Token Cost, Latency, Guardrails và Trace"]
    Trace -->|Quay lại| A1
    A1 -->|Đặt hạn mức| Quota["Quota mỗi phiên và mỗi user"]
    Quota -->|Lưu thay đổi| A1
    A1 -->|Mở hàng đợi Persona| Queue["Danh sách Persona pending"]
    Queue -->|Hàng đợi trống| Empty["SCR-08B: Trạng thái rỗng"]
    Empty -->|Về tổng quan| A1
    Queue -->|Chọn Persona| Review["SCR-03B: Full Prompt và Smoke Test"]
    Review -->|Duyệt publish| Queue
    Review -->|Từ chối hoặc yêu cầu sửa| Queue
```

**Phân quyền:** Chỉ Admin duyệt Persona và chỉnh hạn mức. Các quyền này phải được kiểm tra tại API theo PRD, không chỉ bằng cách ẩn nút trên giao diện.

---

## 2. Danh mục màn hình (Screen Inventory)

**P0 — luồng chính:** Marketer tạo/sửa Persona, tạo Campaign với 3–5 Persona, xác nhận ngân sách, xem thảo luận và báo cáo có Citation. Admin duyệt Persona, theo dõi phiên và đặt hạn mức. Trạng thái xử lý, lỗi và rỗng được thể hiện tại các điểm liên quan.

**P1 — ghi chú mở rộng:** avatar theo cảm xúc (US-06), chen câu hỏi (US-07), cấu hình Guardrails và Model Routing (US-12). So sánh A/B (US-08) là P2.

| Mã màn hình | Tên màn hình | Phân loại theo yêu cầu G1 | Vai trò chính |
|---|---|---|---|
| SCR-01 | Dashboard Marketer | Màn hình chính vai trò 1 | Marketer |
| SCR-02A | Meta-Agent Builder và xem/sửa Persona | Luồng chính P0 | Marketer |
| SCR-02B | Tạo Campaign | Luồng chính P0 | Marketer |
| SCR-03A | Xác nhận ngân sách trước khi chạy | Xác nhận hành động rủi ro | Marketer |
| SCR-03B | Duyệt Persona vào thư viện chung | Xác nhận hành động rủi ro | Admin |
| SCR-03C | Xác nhận xoá Campaign | Xác nhận hành động rủi ro | Marketer |
| SCR-04 | Phòng Focus Group | Phòng thảo luận và trạng thái đang xử lý | Marketer |
| SCR-05 | Báo cáo và Citation | Kết quả và trạng thái đang tạo báo cáo | Marketer |
| SCR-06 | Dashboard Admin | Màn hình chính vai trò 2 | Admin |
| SCR-07 | Lỗi và cách phục hồi theo ngữ cảnh | Trạng thái lỗi / giới hạn | Cả hai |
| SCR-08 | Chưa có dữ liệu / hàng đợi rỗng | Trạng thái rỗng | Cả hai |

**Quy ước:** Dữ liệu trong wireframe là minh hoạ, không phải kết quả đo hoặc eval thực tế.

---

## 3. Thiết kế chi tiết từng màn hình (Wireframe Specifications)

### SCR-01 — Dashboard Marketer

```text
┌─ MockAudience · Chiến dịch | Persona | Báo cáo ─────────── Marketer ─┐
│ Tổng quan: [Số phiên] [Token đã dùng / hạn mức] [Chi phí đã dùng]     │
│ [+ Tạo Persona]  [+ Tạo Campaign]                                     │
│ Campaign | Trạng thái phiên | Số Persona | Báo cáo | [Xoá]            │
│ Persona của bạn: Draft / Pending / Published · [Xem] [Sửa nháp]      │
└───────────────────────────────────────────────────────────────────────┘
```

- **Xem báo cáo** chỉ xuất hiện khi có báo cáo; phiên đang chạy có **Vào phòng**.
- **Xoá** mở SCR-03C; không xoá ngay khi bấm ở danh sách.
- Khi chưa có Campaign, hiển thị SCR-08A thay cho bảng rỗng.

### SCR-02: Meta-Agent Builder và tạo Campaign

#### SCR-02A — Meta-Agent Builder và xem/sửa Persona

```text
┌─ Tạo Persona ─────────────────────────────────────────────────────────┐
│ Mô tả khách hàng: [Tuổi, nghề, thói quen chi tiêu, nhu cầu...]       │
│ [Tạo Persona] → [Đang tạo... Có thể mất vài giây]                     │
├─ Kết quả nháp — chỉ hiện sau khi tạo thành công ──────────────────────┤
│ Tên [          ]  Tuổi [   ]  Nghề [                       ]          │
│ Thu nhập [     ]  Pain points [                    ]                 │
│ Buying triggers [                 ]  Cách nói chuyện [            ]  │
│ System Prompt [Xem đầy đủ / chỉnh sửa theo quyền được chốt]          │
│ Avatar [Ảnh tĩnh trung tính; cách tạo bộ cảm xúc chưa chốt]           │
│ [Tạo lại]  [Lưu nháp dùng riêng]  [Gửi Admin duyệt thư viện chung]    │
└───────────────────────────────────────────────────────────────────────┘
```

- Marketer phải **xem và sửa trước khi lưu** (US-01). Cần chốt trong PRD trường nào của System Prompt Marketer được sửa trực tiếp.
- Gửi duyệt chuyển sang `pending`; chỉ Admin có quyền publish. Không giả định Persona nháp đã có avatar cảm xúc vì cách tạo avatar còn ở mục Known Ambiguities của PRD.
- Tạo Persona thất bại: giữ nguyên mô tả và các chỉnh sửa đã có, cho **Thử lại**.

#### SCR-02B — Tạo Campaign

```text
┌─ Tạo Campaign ────────────────────────────────────────────────────────┐
│ Tên Campaign / tên sản phẩm [                           ]            │
│ Ảnh sản phẩm [.jpg hoặc .png, tối đa 5 MB] [Tải ảnh]                 │
│ Giá [                 ]  Thông điệp [                        ]        │
│ Persona [chọn 3–5 từ nháp của mình / thư viện đã publish]            │
│ Số vòng [3 mặc định; tối đa 5]                                       │
│ [Lỗi tại trường tương ứng nếu dữ liệu không hợp lệ]                  │
│ Dự toán: [token tối đa] · [chi phí tối đa] · [hạn mức còn lại]        │
│ [Quay lại]                                      [Xem và xác nhận]      │
└───────────────────────────────────────────────────────────────────────┘
```

- Chặn ảnh sai loại/quá 5 MB, dưới 3 hoặc trên 5 Persona, quá 5 vòng và nội dung bị xác định là prompt injection; chỉ rõ **trường bị lỗi**. Chỉ nhận văn bản và ảnh tĩnh, không nhận video/audio.
- Dữ liệu người dùng tải lên không được chứa thông tin cá nhân (PII) theo PRD. Giá trị dự toán do hệ thống tính từ cấu hình hiện tại. SCR-02B và SCR-03A phải dùng **cùng một kết quả**, cùng đơn vị và quy tắc làm tròn. Không đặt sẵn giá USD hoặc giá model trong wireframe.
- PRD có “tên sản phẩm” trong bảng Campaign nhưng điểm xác nhận xoá gọi “tên Campaign”; nhóm cần chốt đây là một trường hay hai trường.

### SCR-03: Xác nhận hành động rủi ro (Human-in-the-loop)

#### SCR-03A — Marketer xác nhận ngân sách trước khi chạy

```text
┌─ Xác nhận và bắt đầu phiên ───────────────────────────────────────────┐
│ Campaign: [tên] · [3–5] Persona · [số vòng] vòng                     │
│ Token tối đa: [T] · Chi phí tối đa: [C] · Hạn mức còn lại: [R]       │
│ Phiên sẽ dừng khi chạm hạn mức đã xác nhận.                           │
│ [Hủy / Sửa cấu hình]                       [Xác nhận và bắt đầu]      │
└───────────────────────────────────────────────────────────────────────┘
```

- Nút **Xác nhận và bắt đầu** chỉ khả dụng khi input hợp lệ và hạn mức cho phép. API `start` từ chối khi chưa có xác nhận ngân sách theo PRD; cờ `budget_confirmed` là chi tiết triển khai, không hiển thị cho người dùng.
- Công thức PRD: `số Persona × số vòng × (token context + token output) × 1,3 + token báo cáo`. Cần đo/ước tính context cho từng lượt và chừa ngân sách báo cáo; không coi số minh hoạ là trần đã được kiểm chứng.

#### SCR-03B — Admin duyệt Persona vào thư viện chung

```text
┌─ Yêu cầu duyệt Persona · [Tên] ───────────────────────────────────────┐
│ Người tạo: [tài khoản] · Trạng thái: Pending                         │
│ Hồ sơ Persona: [tuổi, nghề, pain points, buying triggers...]        │
│ Full System Prompt: [vùng xem được toàn bộ nội dung]                 │
│ Smoke Test: [kết quả, trường hợp không đạt, thời điểm chạy]         │
│ [Yêu cầu sửa / Từ chối]                         [Phê duyệt]           │
└───────────────────────────────────────────────────────────────────────┘
```

- Chỉ Admin duyệt được; nút duyệt phải có đủ **full prompt** và **kết quả Smoke Test** để xem trước. UI không suy ra một Persona “đạt KPI adherence ≥95%” từ một điểm smoke test riêng lẻ.
- Từ chối/yêu cầu sửa cần lưu lý do và cho người tạo thấy bước tiếp theo. Trạng thái sau từ chối chưa được PRD định nghĩa; không tự đặt một trạng thái database mới trong tài liệu này.
- Dataset `Nemotron-Personas-Vietnam` chỉ là nguồn ví dụ trong PRD, không gán làm nguồn của mọi Persona.

#### SCR-03C — Marketer xác nhận xoá Campaign

```text
┌─ Xác nhận xoá Campaign ──────────────────────────────────────────────┐
│ Campaign: [tên]                                                      │
│ Bị ảnh hưởng: [số phiên] phiên · [số báo cáo] báo cáo                │
│ Xoá mềm; có thể khôi phục trong 7 ngày.                              │
│ [Hủy]                                              [Xác nhận xoá]    │
└───────────────────────────────────────────────────────────────────────┘
```

---

### SCR-04 — Phòng Focus Group và trạng thái đang xử lý

```text
┌─ Focus Group · [Campaign] ─────────── Vòng [hiện tại/tổng] ──────────┐
│ Token [đã dùng / trần] · Chi phí [đã dùng]             [Dừng phiên]  │
│ [M-01 · Vòng 1 · Trần Minh]                                           │
│ “1,49 triệu vượt ngân sách em dành cho bàn phím; em sẽ không mua.”   │
│ [M-02 · Vòng 1 · Lê Lan]                                              │
│ “Tôi muốn mua vì cần một bàn phím gõ êm trong văn phòng.”             │
│ [M-03 · Vòng 1 · Hoàng Bách]                                          │
│ “Tôi cần trải nghiệm thực tế trước khi quyết định.”                  │
│ [Đang chờ lượt tiếp theo / đang kiểm tra phản hồi...]                 │
│ P1: [Avatar đổi theo emotion] [Chen câu hỏi cho vòng tiếp theo]     │
└───────────────────────────────────────────────────────────────────────┘
```

- Ví dụ ba message ở trên là **một vòng minh hoạ**, dùng thống nhất với SCR-05. Phòng thật hiển thị từng message sau khi Guardrails cho phép, không hiện câu trả lời bị chặn.
- Nút **Dừng** lưu các message đã có. Hành vi tạo báo cáo sau Dừng cần được chốt trong PRD; không tự động chuyển sang báo cáo trong sơ đồ.
- Khi đang sinh phản hồi, hiển thị người phát biểu/tiến độ ở mức người dùng hiểu được. Các tình huống bỏ lượt, nội dung bị ẩn, hết ngân sách và provider lỗi dùng biến thể SCR-07.
- Ghi chú mục tiêu PRD: message đầu tiên < 5 giây; báo cáo < 30 giây sau khi phiên kết thúc; từ tạo Persona đến có báo cáo < 10 phút. Đây là chỉ số cần đo, không phải lời hứa thời gian cho mọi phiên.

---

### SCR-05 — Đang tạo báo cáo, báo cáo và Citation

```text
┌─ Đang tạo báo cáo ────────────────────────────────────────────────────┐
│ Đang tổng hợp hội thoại và kiểm tra trích dẫn...                     │
└───────────────────────────────────────────────────────────────────────┘
┌─ Báo cáo · [Campaign / Session] ─────────────────────────────────────┐
│ Ý định mua: 1/3 Persona muốn mua; 1 không mua; 1 chưa quyết định     │
│ Sentiment ví dụ của vòng được trích: 1 positive / 1 neutral / 1 negative │
│ Khen: Thông điệp “gõ êm” thu hút người làm văn phòng. [C-02]         │
│ Chê: Mức giá 1,49 triệu vượt ngân sách của một Persona. [C-01]      │
│ [C-01 mở drawer] M-01 · Vòng 1 · Trần Minh                            │
│ “1,49 triệu vượt ngân sách em dành cho bàn phím; em sẽ không mua.”   │
└───────────────────────────────────────────────────────────────────────┘
```

- Mẫu số và cách tính phải ghi rõ: **ý định mua tính theo Persona**, sentiment tính theo **message có nhãn emotion**. Dòng sentiment trong ví dụ chỉ mô tả **ba message đang hiển thị**, không giả làm kết quả của cả phiên nhiều vòng.
- `C-01 → M-01` và `C-02 → M-02`; mỗi Citation phải mở đúng message gốc, Persona và vòng. Nhận định không có Citation hợp lệ bị loại theo PRD. Không suy diễn rằng sản phẩm thật sự gõ êm; đây là phản ứng của Persona với **thông điệp**.
- Báo cáo phải có tỷ lệ muốn mua, sentiment, lý do khen/chê. “Xuất PDF” và khuyến nghị giá tự động chưa có acceptance criteria trong PRD nên không đặt trong P0. Kết quả là mô phỏng AI, có thể mang thiên kiến và không thay thế khảo sát người thật.

---

### SCR-06 — Dashboard Admin, lọc trace và quản lý quota

```text
┌─ MockAudience · Admin ───────────────────────────────────────────────┐
│ [Tổng quan] [Duyệt Persona] [Trace] [Quản lý quota]                 │
│ Lọc: Ngày [từ–đến] · Campaign [chọn] · [Áp dụng]                     │
│ Session | Campaign | Token Cost | Latency | Guardrails chặn | Trace  │
│ [ID]    | [tên]    | [giá trị]  | [giá trị] | [số lần]        | [Xem]  │
├─ Quản lý quota ──────────────────────────────────────────────────────┤
│ Hạn mức mỗi phiên: [giá trị] · Hạn mức mỗi user: [giá trị]           │
│ User [chọn] · Hạn mức hiện tại [giá trị] · [Lưu thay đổi]             │
│ Chạm hạn mức → phiên tự dừng, lưu message đã có.                     │
└───────────────────────────────────────────────────────────────────────┘
```

- US-10: xem Token Cost, Latency, số lần Guardrails chặn **theo từng phiên** và lọc theo **ngày/Campaign**. Khi lọc không có kết quả, hiển thị “Không tìm thấy phiên phù hợp” và nút xoá bộ lọc.
- US-11: thể hiện hai hạn mức **mỗi phiên** và **mỗi user**; nội dung lưu thay đổi phải chỉ rõ đối tượng và giá trị.
- Tab **Duyệt Persona** mở SCR-03B; hàng đợi trống là SCR-08B. Tab **Guardrails & Model Routing** thuộc P1 (US-12), chưa đưa các ngưỡng/model chưa chốt lên màn P0.
- Khi tải trace, lưu hạn mức hoặc mở kết quả duyệt, hiển thị trạng thái đang xử lý và thông báo lỗi có thể thử lại. Số liệu demo không được trình bày là kết quả đo thực tế. Giá model, phần trăm tiết kiệm và ngưỡng Guardrails phải lấy từ cấu hình/eval thật khi có.

---

### SCR-07: Các trạng thái Xử lý lỗi & Giới hạn hệ thống (Error States)

#### SCR-07A — Hết ngân sách trong phiên

```text
+-----------------------------------------------------------------------+
| [!] Phiên đã dừng do hết ngân sách token đã xác nhận.                |
| Các message hợp lệ đã được lưu và vẫn có thể xem lại.                 |
| [Về Dashboard]             [Tạo báo cáo từ dữ liệu đã có*]             |
+-----------------------------------------------------------------------+
```

*Điều kiện khả dụng của nút tạo báo cáo cần được thống nhất với quy tắc ngân sách trong PRD.*

#### SCR-07B — Không tạo được báo cáo

```text
+-----------------------------------------------------------------------+
| [!] Chưa tạo được báo cáo. Hội thoại của phiên vẫn được giữ nguyên.  |
| [Xem hội thoại]                                  [Tạo lại báo cáo]    |
+-----------------------------------------------------------------------+
```

#### Các biến thể lỗi khác

| Ngữ cảnh | User thấy | Hành động / điều kiện |
|---|---|---|
| Ảnh sai loại hoặc > 5 MB; < 3 hoặc > 5 Persona; > 5 vòng | Lỗi ngay tại trường tương ứng | Sửa input rồi tiếp tục |
| Input có prompt injection | Chỉ rõ trường bị từ chối, giữ phần hợp lệ | Sửa trường đó; không bắt đầu phiên |
| Persona thoát vai | Không thấy câu trả lời lỗi | Retry ngầm tối đa 3 lần; thất bại thì hiện “`[Tên] đang suy nghĩ thêm...`” và bỏ qua lượt |
| Nội dung độc hại/nhạy cảm | “Lượt này đã bị ẩn do vi phạm chính sách nội dung” | Chặn, ghi log, **không sinh lại** |
| Chạm hạn mức token | “Phiên đã dừng do hết ngân sách”; message đã có vẫn còn | [Tạo báo cáo từ dữ liệu đã có] theo quy tắc ngân sách cần thống nhất trong PRD |
| Provider lỗi/timeout | “Phiên tạm dừng”; không mất message | Retry 3 lần, thử model dự phòng; nếu vẫn lỗi, [Tiếp tục] |
| Báo cáo sai JSON/schema | “Chưa tạo được báo cáo”; hội thoại giữ nguyên | Validate và retry tối đa 2 lần, sau đó [Tạo lại báo cáo] |
| Citation trỏ tới message không tồn tại | Không hiện nhận định/citation sai | Chỉ báo cáo những nhận định có Citation hợp lệ |
| Không đủ quyền | Thông báo không có quyền với thao tác | Không cho gọi thao tác được bảo vệ; RBAC kiểm tra ở API |

**Giới hạn hiển thị tại nơi liên quan:** báo cáo mô phỏng bằng AI, có thể bias, không thay thế khảo sát thật; chỉ nhận văn bản và ảnh tĩnh; tối đa 5 Persona và 5 vòng; hỗ trợ tiếng Việt và tiếng Anh. Không hiển thị raw exception, trace nội bộ hoặc câu trả lời bị Guardrails chặn như một message hợp lệ.

---

### SCR-08: Bộ màn hình Trạng thái rỗng (Empty States)

#### SCR-08A — Marketer chưa có Campaign

```text
+-----------------------------------------------------------------------+
| Bạn chưa có chiến dịch nào.                                          |
| [Tạo Persona] [Tạo Campaign từ Persona có sẵn] [Mở thư viện chung]  |
+-----------------------------------------------------------------------+
```

#### SCR-08B — Admin chưa có yêu cầu duyệt

```text
+-----------------------------------------------------------------------+
| Không có Persona nào đang chờ duyệt.                                |
| [Xem tổng quan] [Xem trace]                                          |
+-----------------------------------------------------------------------+
```

Không ghi sẵn “10 Persona mẫu” khi số lượng chưa được chốt.

---

## 4. Bảng ánh xạ Wireframe với Acceptance Criteria & User Stories (PRD)

| Yêu cầu | Màn hình / trạng thái | Mức ưu tiên |
|---|---|---|
| US-01: tạo, xem/sửa Persona trước khi lưu | SCR-02A, SCR-07 | P0 |
| US-02: Campaign, ảnh .jpg/.png ≤ 5 MB, 3–5 Persona | SCR-02B, SCR-07 | P0 |
| US-03: từng lượt sau Guardrails, có nút Dừng | SCR-04, SCR-07 | P0 |
| US-04: token/chi phí tối đa trước khi chạy | SCR-03A | P0 |
| US-05: định lượng, khen/chê, Citation mở message gốc | SCR-05, SCR-07 | P0 |
| US-09: Admin xem full prompt và Smoke Test rồi duyệt | SCR-03B | P0 |
| US-10: chi phí/độ trễ/Guardrails theo phiên, lọc ngày/Campaign | SCR-06 | P0 |
| US-11: hạn mức mỗi phiên/mỗi user | SCR-06, SCR-07 | P0 |
| Xác nhận xoá Campaign (PRD mục 5) | SCR-03C | Điểm HITL trong PRD |
| US-06 / US-07 / US-12 | Ghi chú ở SCR-04 / SCR-06 | P1 |
| US-08: so sánh A/B | Ngoài luồng Gate 1 | P2 |
| G1: màn hình chính hai vai trò | SCR-01, SCR-06 | Bắt buộc |
| G1: xác nhận, xử lý, lỗi, rỗng, sơ đồ có điều kiện | SCR-03A/B/C, SCR-04/05, SCR-07/08, mục 1 | Bắt buộc |
