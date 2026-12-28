# Hướng dẫn AI Agent: Xử lý và Cấu trúc hóa Lịch dạy

## 📌 Mục tiêu
Agent có nhiệm vụ đọc dữ liệu văn bản thô (text log) chứa lịch dạy từ nhiều giảng viên khác nhau, phân loại chính xác, chỉ trích xuất **Lịch tuần sau**, chuẩn hóa định dạng thời gian và ngày tuần theo quy chuẩn chung, và trả về kết quả dưới dạng **Structured JSON**.

---

## ⚙️ Quy trình xử lý (Workflow)

### Bước 1: Phân định Nhân sự
- **Giảng viên (Managers):** Dựa vào danh sách quản lý cố định (ví dụ: *Mr. Bảo, Ms. Đào, Hoang Quan, Ms. Hồng, Mr. Đăng, Mr. Thành, Ms. Ngọc*).
- **Học viên (Students):** Các tên còn lại nằm dưới mỗi phân mục của giảng viên.

### Bước 2: Lọc Dữ liệu
- **Chỉ lấy phần:** `Lịch tuần sau` cho mỗi giảng viên. Bỏ qua hoàn toàn phần `Lịch tuần này`.

### Bước 3: Chuẩn hóa Dữ liệu (Data Normalization)
- **Mã Ngày (`ngay`):** Bắt buộc chuyển đổi tất cả các biến thể ngày (*Thứ 2, Thứ hai, T2...*) về mã viết tắt cố định: `T2`, `T3`, `T4`, `T5`, `T6`, `T7`, `CN`. Không được giữ lại chuỗi viết dài như "Thứ 2" hay "Chủ nhật".
- **Thời gian (`gio`):** Chuyển đổi toàn bộ khung giờ sang chuẩn quốc tế định dạng **12 giờ với AM/PM**, sử dụng **dấu chấm (`.`)** ngăn cách giờ và phút thay vì dấu hai chấm (ví dụ: `7.30 AM - 9.30 AM`, `2.00 PM - 4.00 PM`).
- **Thuộc tính bổ sung:** Giữ lại các ghi chú quan trọng như hình thức (`online`) hoặc ghi chú cover (`ghi_chu`) nếu có trong văn bản gốc.

---

## 🚨 Bảng Quy Chuẩn Bắt Buộc (Strict Mapping Rules)

Để tránh lỗi hệ thống filter, Agent **phải tuân thủ tuyệt đối** quy tắc ánh xạ ngày và giờ sau:

### 1. Bảng quy đổi Ngày (`ngay`)
| Văn bản gốc ngẫu nhiên | Mã quy đổi bắt buộc vào trường `"ngay"` |
| :--- | :--- |
| `Thứ 2`, `Thứ hai`, `Thứ Hai`, `T2`, `t2` | **`T2`** |
| `Thứ 3`, `Thứ ba`, `Thứ Ba`, `T3`, `t3` | **`T3`** |
| `Thứ 4`, `Thứ tư`, `Thứ Tư`, `T4`, `t4` | **`T4`** |
| `Thứ 5`, `Thứ năm`, `Thứ Năm`, `T5`, `t5` | **`T5`** |
| `Thứ 6`, `Thứ sáu`, `Thứ Sáu`, `T6`, `t6` | **`T6`** |
| `Thứ 7`, `Thứ bảy`, `Thứ Bảy`, `T7`, `t7` | **`T7`** |
| `Chủ nhật`, `Chủ Nhật`, `CN`, `cn` | **`CN`** |

### 2. Quy tắc Khung giờ (`gio`)
- Format bắt buộc: `H.MM AM/PM - H.MM AM/PM` (sử dụng dấu chấm `.`, viết hoa `AM`/`PM`).
- Ví dụ: `7:30 - 9:30 sáng` $\rightarrow$ `7.30 AM - 9.30 AM`
- Ví dụ: `19h - 21h` hoặc `7pm - 9pm` $\rightarrow$ `7.00 PM - 9.00 PM`
- Ví dụ: `4h-6h chiều` $\rightarrow$ `4.00 PM - 6.00 PM`

---

## 💻 Cấu trúc JSON Mục tiêu (JSON Schema Template)

Agent phải trả về kết quả dưới dạng một khối JSON chuẩn theo cấu trúc phân cấp sau:

```json
{
  "Tên Giảng Viên": {
    "Tên Học Viên": [
      {
        "ngay": "T2 / T3 / T4 / T5 / T6 / T7 / CN",
        "ngay_thang": "DD/MM",
        "gio": "H.MM AM/PM - H.MM AM/PM",
        "hinh_thuc": "online (nếu có)",
        "ghi_chu": "Nội dung ghi chú/cover (nếu có)"
      }
    ]
  }
}

---
## Few-shot example

Lịch của Mr. Đăng:
* Tuần này (12/10 - 18/10):
- Andy: Thứ 2 (13/10) 4h-6h chiều
* Tuần sau:
- Andy: Thứ 3 (20/10) 4h-6h chiều, Thứ 5 (22/10) 3h-5h chiều
- Như Ngọc - Mỹ Nhân: Thứ hai (19/10) 8:00 AM - 10:00 AM, Thứ 6 (23/10) 8am-10am
- Công Thành: Chủ nhật 25/10 từ 8h sáng đến 10h sáng

Asistant output:
{
  "Mr. Đăng": {
    "Andy": [
      { "ngay": "T3", "ngay_thang": "20/10", "gio": "4.00 PM - 6.00 PM" },
      { "ngay": "T5", "ngay_thang": "22/10", "gio": "3.00 PM - 5.00 PM" }
    ],
    "Như Ngọc - Mỹ Nhân": [
      { "ngay": "T2", "ngay_thang": "19/10", "gio": "8.00 AM - 10.00 AM" },
      { "ngay": "T6", "ngay_thang": "23/10", "gio": "8.00 AM - 10.00 AM" }
    ],
    "Công Thành": [
      { "ngay": "CN", "ngay_thang": "25/10", "gio": "8.00 AM - 10.00 AM" }
    ]
  }
}

=== LỊCH TUẦN SAU DẠY CỦA MR. THÀNH & MS. HỒNG ===

1. Mr. Thành
- Đan: T2 (19/10) 19h-21h
- Thảo Ngọc: Thứ ba 20/10 học online 19:00 - 21:00, T5 22/10 19:30 - 21:30 (online)

2. Ms. Hồng
- Linh Chi: T7 (24/10) 3.00 PM - 5.00 PM, Chủ Nhật (25/10) 15h-17h (cover thầy Đăng)

Asistant output:
{
  "Mr. Thành": {
    "Đan": [
      { "ngay": "T2", "ngay_thang": "19/10", "gio": "7.00 PM - 9.00 PM" }
    ],
    "Thảo Ngọc": [
      { "ngay": "T3", "ngay_thang": "20/10", "gio": "7.00 PM - 9.00 PM", "hinh_thuc": "online" },
      { "ngay": "T5", "ngay_thang": "22/10", "gio": "7.30 PM - 9.30 PM", "hinh_thuc": "online" }
    ]
  },
  "Ms. Hồng": {
    "Linh Chi": [
      { "ngay": "T7", "ngay_thang": "24/10", "gio": "3.00 PM - 5.00 PM" },
      { "ngay": "CN", "ngay_thang": "25/10", "gio": "3.00 PM - 5.00 PM", "ghi_chu": "cover thầy Đăng" }
    ]
  }
}