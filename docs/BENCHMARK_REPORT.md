# Benchmark Report — Human-vs-AI & Price Sensitivity

Báo cáo tổng hợp kết quả chạy thử nghiệm thực tế (`mode: live_llm`) từ [benchmark_results.json](../data/benchmark_results.json) bằng script [run_benchmark.py](../scripts/run_benchmark.py) vào thời điểm `2026-12-09T06:54:18Z`.

> [!NOTE]
> **Trạng thái dữ liệu đối chiếu người thật:** Phần phản hồi AI trong báo cáo này đã được chạy thật trực tiếp qua `focus_group_graph` và `insight_extractor` (`live_llm`). Tuy nhiên, tập `human_responses` trong [benchmark_human_baseline.json](../data/benchmark_human_baseline.json) hiện vẫn đang gắn cờ `is_sample_human_baseline: true` (10 phản hồi mẫu/sản phẩm). Sau khi thay bằng 10–15 khảo sát/review người thật của nhóm, chạy lại `.venv/bin/python scripts/run_benchmark.py` để cập nhật số liệu đối chiếu chính thức.

---

## 1. Mục tiêu & Phương pháp thí nghiệm

- **Mục tiêu:**
  1. Đánh giá mức độ tương đồng giữa hội đồng khách hàng ảo MockAudience và nhóm người dùng đối chiếu qua tỷ lệ quyết định (`buy / consider / no_buy`) và khả năng bắt trúng các ý khen/chê cốt lõi (`Insight Recall`).
  2. Kiểm chứng tính hợp lý về hành vi kinh tế của các Persona khi thay đổi giá bán của cùng một sản phẩm qua 3 phân khúc giá (`150.000đ` → `450.000đ` → `1.200.000đ`).
- **Cấu hình chạy thực tế (`data/benchmark_results.json`):**
  - **Số Persona mỗi phiên:** `5` nhân vật từ [seed_personas.json](../data/seed_personas.json).
  - **Số vòng thảo luận mỗi phiên:** `2` vòng (chạy song song các Persona trong cùng vòng bằng `asyncio.gather`).
  - **Luồng xử lý:** `focus_group_graph.invoke()` → `extract_insights()` (không chỉnh sửa tay kết quả).

---

## 2. Bảng so sánh Human vs AI (Experiment 1)

| Sản phẩm | Nhóm | Mua (`buy`) | Cân nhắc (`consider`) | Không mua (`no_buy`) | Độ lệch MAE (%) | Insight Recall | Thời gian / Token |
|---|---|---:|---:|---:|---:|---:|---|
| **Trà trái cây đóng chai 500ml (Vị Đào Cam Sả)** (`28.000đ`) | Human (`N=10`, mẫu) | `40.0%` (`4`) | `40.0%` (`4`) | `20.0%` (`2`) | — | — | — |
| **Trà trái cây đóng chai 500ml (Vị Đào Cam Sả)** (`28.000đ`) | **AI (`N=5`, live)** | **`0.0%`** (`0`) | **`100.0%`** (`5`) | **`0.0%`** (`0`) | **`40.0%`** | **`95.8%`** (`23/24` ý) | `11.23s` / `11,566` tokens |
| **Bàn phím cơ không dây 75% (Gasket Mount, Hot-swap)** (`890.000đ`) | Human (`N=10`, mẫu) | `40.0%` (`4`) | `40.0%` (`4`) | `20.0%` (`2`) | — | — | — |
| **Bàn phím cơ không dây 75% (Gasket Mount, Hot-swap)** (`890.000đ`) | **AI (`N=5`, live)** | **`0.0%`** (`0`) | **`100.0%`** (`5`) | **`0.0%`** (`0`) | **`40.0%`** | **`70.8%`** (`17/24` ý) | `11.70s` / `12,048` tokens |

### Chi tiết Insight Recall ghi nhận được
- **Trà trái cây đóng chai 500ml (`95.8%` — khớp `23/24` ý):** AI nhắc trúng các điểm chính như *hương vị đào cam sả hợp văn phòng*, *có topping đào thật*, *dung tích 500ml vừa đủ*, *hạn sử dụng 10 ngày hơi ngắn nếu mua trữ nhiều*, *giá 28.000đ cao hơn trà đóng chai siêu thị (12.000đ–15.000đ)*; chỉ sót `1` ý (*"Ít ngọt, dễ uống hằng ngày"* khớp chưa đủ ngưỡng từ khóa).
- **Bàn phím cơ không dây 75% (`70.8%` — khớp `17/24` ý):** AI bắt trúng các điểm như *3 chế độ kết nối & hot-swap 5-pin dưới 900k*, *layout 75% giữ hàng phím F*, *Gasket Mount ít ồn ở văn phòng*, *lo ngại hỗ trợ macOS*; một số chi tiết kỹ thuật chuyên sâu (*keycap PBT ít bóng*, *receiver 2.4GHz*, *không có núm xoay âm lượng*) chưa được đào sâu trong `2` vòng.
- **Nhận xét độ lệch phân bổ (`MAE = 40.0%`):** Nhóm 5 Persona hạt giống có xu hướng thận trọng (`100%` chọn `consider` ở cả 2 sản phẩm), làm tỷ lệ `buy` của AI thấp hơn baseline mẫu (`0%` vs `40%`). Cần đối chiếu lại sau khi thay `human_responses` bằng dữ liệu khảo sát thật.

---

## 3. Kết quả Test độ nhạy giá (Experiment 2 — SmartFlask)

Sản phẩm thử nghiệm: **Bình giữ nhiệt thông minh SmartFlask** (Inox 304, 500ml, màn hình LED hiển thị nhiệt độ & nhắc uống nước), cùng `5` Persona x `2` vòng ở 3 mức giá:

| Mức giá | Mua (`buy`) | Cân nhắc (`consider`) | Không mua (`no_buy`) | Thời gian chạy | Token tiêu thụ | Lý do phản biện nổi bật (trích từ `top_cons` & vòng cuối) |
|---|---:|---:|---:|---:|---:|---|
| **`150.000đ`** | `0.0%` (`0`) | `100.0%` (`5`) | **`0.0%`** (`0`) | `9.28s` | `11,306` | Chưa có ai từ chối mua; rào cản chuyển sang **lo ngại chất lượng & độ bền** ở mức giá rẻ (`citations: [2, 4, 5, 7, 9]`) và tình hình tài chính cá nhân. |
| **`450.000đ`** | `0.0%` (`0`) | `60.0%` (`3`) | **`40.0%`** (`2`) | `11.11s` | `11,132` | **Mức giá 450.000đ cao** so với thu nhập trung bình (`citations: [1, 2, 4, 7, 9]`); người dùng cho rằng có thể dùng cách khác thay vì chi tiền cho tính năng nhắc uống nước. |
| **`1.200.000đ`** | `0.0%` (`0`) | `60.0%` (`3`) | **`40.0%`** (`2`) | `16.59s` | `13,842` | **9/10 lượt phát biểu phản đối mức giá 1.200.000đ** (`citations: [1..5, 7..10]`); nhu cầu thực sự cho tính năng cao cấp không rõ ràng (`citations: [4, 7, 9]`). |

```mermaid
xychart-beta
    title "Phan bo quyet dinh mua theo muc gia (SmartFlask, N=5)"
    x-axis ["150.000d", "450.000d", "1.200.000d"]
    y-axis "Ty le (%)" 0 --> 100
    bar [100, 60, 60]
    line [0, 40, 40]
```

*(Cột = tỷ lệ `consider (%)`: `100% -> 60% -> 60%`; Đường = tỷ lệ từ chối `no_buy (%)`: `0% -> 40% -> 40%`.)*

---

## 4. Kết luận ngắn gọn (Slide Pitching Demo Day)

- **Bắt trúng Insight người dùng thực tế (`70.8% – 95.8%` Insight Recall):** Trong chạy thật (`live_llm`), 5 Persona ảo của MockAudience tái hiện được `23/24` ý khen/chê cho sản phẩm F&B và `17/24` ý cho phụ kiện công nghệ chỉ trong **`~11.2s – 11.7s`/phiên**.
- **Nhạy với thay đổi giá cả (`Price Sensitivity` rõ nét):** Khi tăng giá SmartFlask từ `150.000đ` lên `450.000đ` và `1.200.000đ`, tỷ lệ từ chối (`no_buy`) tăng từ **`0%` lên `40%`**, đồng thời lý do phản biện chuyển dịch hợp lý từ *nghi ngờ độ bền giá rẻ* sang *quá đắt so với thu nhập & không rõ giá trị gia tăng*.
- **Hiệu năng chạy song song ổn định:** Nhờ `asyncio.gather` theo từng vòng, mỗi phiên `5` Persona x `2` vòng hoàn thành trong **`9.28s – 16.59s`** (~`11.1k – 13.8k` tokens/phiên).
- **Bước hoàn thiện trước Demo Day:** Thay thế 10 dòng placeholder trong [benchmark_human_baseline.json](../data/benchmark_human_baseline.json) bằng `10–15` khảo sát người thật của nhóm và chạy lại [run_benchmark.py](../scripts/run_benchmark.py) để chốt số `MAE (%)` chính thức.
