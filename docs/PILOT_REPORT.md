# Pilot Report — Real-User Validation (`N = 5`)

Báo cáo tổng hợp kết quả thử nghiệm thực tế (Pilot) với **5 người dùng thật** thuộc nhóm đối tượng mục tiêu của **MockAudience**, kèm bằng chứng khảo sát (Google Form / Google Sheets), log sử dụng thực tế trong cơ sở dữ liệu PostgreSQL, các cải tiến đã triển khai và lộ trình khắc phục tiếp theo.

---

## 1. Thông tin chung & Bằng chứng khảo sát

- **Số lượng người dùng thật tham gia Pilot:** `5` người (đạt ngưỡng tối thiểu `≥ 5` người dùng thật).
- **Thời gian thu thập phản hồi:** `06/12/2026 23:53:02` – `07/12/2026 00:29:35`.
- **Nhóm đối tượng tham gia:** Marketing, Quản lý cửa hàng, Sinh viên, Developer / Lập trình viên.
- **Link bảng kết quả khảo sát (Google Sheets):**
  <https://docs.google.com/spreadsheets/d/1zlu0pkxuMYffSehOcmQUhUeuVNwYQ0jGumFNsjatDJo/edit?resourcekey=&gid=1159159125#gid=1159159125>

---

## 2. Tổng hợp 5 phản hồi thực tế từ người dùng

| # | Dấu thời gian | Công việc hiện tại | Sản phẩm test trên MockAudience | Độ chân thực của khách hàng ảo | Tính năng hữu ích nhất | Điểm khó hiểu / chậm / lỗi | Sẵn sàng dùng lại? | Góp ý hoàn thiện |
|---|---|---|---|---|---|---|---|---|
| **1** | `06/12/2026 23:53:02` | Marketing công ty trà sữa | Sản phẩm trà sữa đã được triển | Khá giống | Tranh luận 3 vòng | Lúc tạo phiên chạy các vòng thảo luận hơi lâu | Có | Giao diện chưa đẹp, nhiều chỗ chưa hợp lý, chưa có thống kê rõ ràng |
| **2** | `07/12/2026 00:09:00` | Quản lý cửa hàng trà | Trà trái cây đóng chai 500ml bán sỉ cho mấy quán cà phê nhỏ | Tạm ổn, có khách hỏi kỹ vụ bảo quản với hạn sử dụng khá thực tế | Báo cáo & Trích dẫn | Chữ hơi nhiều, mới vô nhìn hơi rối chưa biết bấm đâu trước | Có | Làm giao diện gọn hơn, đẹp hơn |
| **3** | `07/12/2026 00:11:37` | Sinh viên | Khóa học tiếng Anh giao tiếp 1-1 buổi tối cho sinh viên | Có lúc giống, có lúc cảm thấy không sát với suy nghĩ | Tạo Persona | Lúc đầu không hiểu mục ngân sách để làm gì, với load hơi chậm | Cân nhắc | Thêm mấy ví dụ gợi ý sẵn để đỡ phải nghĩ cách nhập đề bài |
| **4** | `07/12/2026 00:16:22` | dev | Bàn phím cơ custom dưới 1 triệu cho dân văn phòng | Ok nha, hỏi đúng mấy cái người mua hay thắc mắc | Kiểm soát ngân sách | Chờ trả lời từng người một hơi lâu, có lúc tưởng web bị đứng | Có | Cho chạy song song nhiều người cùng lúc cho nhanh, thêm thanh loading rõ hơn, giao diện còn hơi "AI" |
| **5** | `07/12/2026 00:29:35` | lập trình viên | Gối công thái học cho người ngồi máy tính nhiều | Cũng khá giống, nhưng có một số nhân vật trả lời thấy chưa giống | Tạo Persona | Trong lúc thảo luận thì phải đợi lâu | Có | Sửa lại giao diện; ghim 3 điểm bị chê nhiều nhất lên đầu trang để dễ nhìn và sửa trước; tối ưu tốc độ ra kết quả & thống kê trực quan hơn |

### Thống kê nhanh từ 5 phản hồi
- **Mức độ sẵn sàng dùng lại:** `4/5` trả lời **Có** (`80%`), `1/5` trả lời **Cân nhắc** (`20%`).
- **Tính năng được đánh giá hữu ích nhất:** Tạo Persona (`2/5`), Tranh luận 3 vòng (`1/5`), Báo cáo & Trích dẫn (`1/5`), Kiểm soát ngân sách (`1/5`).
- **Nhóm vấn đề nổi bật nhất:**
  1. Thời gian chờ các vòng thảo luận còn lâu / dễ tưởng web bị đứng khi chờ từng persona trả lời (`4/5` người dùng nhắc tới).
  2. Giao diện còn nhiều chữ, người mới vào chưa rõ bấm đâu trước và chưa hiểu ngay mục ngân sách (`3/5` người dùng nhắc tới).
  3. Cần ghim các điểm bị chê nhiều nhất / thống kê kết quả rõ ràng hơn và có ví dụ gợi ý sẵn khi nhập đề bài (`3/5` người dùng nhắc tới).

---

## 3. Bằng chứng log sử dụng thực tế (PostgreSQL)

Hệ thống đã ghi nhận dữ liệu phiên chạy thật trong cơ sở dữ liệu PostgreSQL (`users: 2`, `personas: 10`, `campaigns: 13`, `sessions: 13`, `messages: 93`, `reports: 12`). Dưới đây là 5 phiên thảo luận gần nhất hoàn thành đủ 3 vòng (`status = 'completed'`):

| Session ID | Sản phẩm (`product_name`) | Số vòng (`rounds`) | Token tiêu thụ (`token_used`) | Trạng thái (`status`) |
|---:|---|---:|---:|---|
| `13` | Bình giữ nhiệt thông minh hiển thị nhiệt độ LED | `3` | `47,878` | `completed` |
| `12` | Bình giữ nhiệt thông minh hiển thị nhiệt độ LED | `3` | `43,452` | `completed` |
| `11` | Bình giữ nhiệt thông minh hiển thị nhiệt độ LED | `3` | `36,288` | `completed` |
| `10` | Bình giữ nhiệt thông minh hiển thị nhiệt độ LED | `3` | `57,128` | `completed` |
| `9` | Bình giữ nhiệt thông minh hiển thị nhiệt độ LED | `3` | `39,752` | `completed` |

---

## 4. Danh sách cải tiến đã thực hiện dựa trên feedback

Dựa trên phản hồi trong quá trình thử nghiệm, đội ngũ đã triển khai các cải tiến sau trên mã nguồn hiện tại:

1. **Giảm độ trễ & chi phí gọi LLM trong phiên thảo luận (`Cost & Latency`):**
   - Áp dụng cấu hình Vision `"detail": "low"` cho ảnh sản phẩm, sử dụng điều phối viên cố định (Hardcoded Moderator) và lớp kiểm duyệt rule-based (`< 0.03 ms`), giúp tổng thời gian trung bình một phiên thảo luận giảm còn khoảng `29.3s` (chi tiết xem [COST_PERFORMANCE_REPORT.md](./COST_PERFORMANCE_REPORT.md)).
2. **Hiển thị trạng thái chạy trực tiếp tránh cảm giác "web bị đứng" (`UX / Feedback`):**
   - Bổ sung cơ chế polling mỗi `1.5s` theo dõi tiến trình phiên thảo luận theo thời gian thực, huy hiệu trạng thái `"Đang chạy"` có hiệu ứng nhấp nháy, thanh tiến độ tiêu thụ token so với ngân sách, và kiểm tra chất lượng đầu vào `check_input_quality` (trả mã `400` ngay lập tức nếu mô tả quá sơ sài).
3. **Giảm rào cản làm quen cho người dùng mới (`Onboarding & UI`):**
   - Bổ sung trang giới thiệu (`/`), trang hướng dẫn sử dụng (`/guide`), các nút đăng nhập nhanh (`Marketer Demo` / `Admin Demo`), cùng bộ giao diện Indigo–Violet và công tắc chuyển đổi Dark/Light mode (`FE-06`, `FE-08`).

---

## 5. Lộ trình cải tiến tiếp theo (Next Roadmap từ các góp ý còn lại)

Những góp ý có giá trị cao từ 5 người dùng Pilot nhưng chưa triển khai hoàn chỉnh trong đợt này được ghi nhận vào backlog tiếp theo:

1. **Tối ưu tốc độ phản hồi từng vòng thảo luận:** Nghiên cứu cơ chế sinh phản hồi song song theo nhóm persona độc lập hoặc streaming từng câu trả lời ra UI thay vì chờ hoàn tất cả lượt rồi mới hiển thị (hiện tại hệ thống chạy tuần tự để các persona có thể phản biện trực tiếp ý kiến của nhau).
2. **Ghim Top 3 điểm bị chê nhiều nhất (Top 3 Cons):** Đưa 3 vấn đề bị phản đối nhiều nhất lên đầu tab Báo cáo kèm thống kê trực quan hơn để người dùng dễ nhìn và ưu tiên chỉnh sửa sản phẩm.
3. **Ví dụ gợi ý sẵn (1-click Sample Prompts):** Thêm các mẫu đề bài gợi ý sẵn ngay trên màn hình `/personas` và `/campaigns/new`, kèm tooltip giải thích ngắn gọn ý nghĩa của mục ngân sách token ngay cạnh ô nhập.
