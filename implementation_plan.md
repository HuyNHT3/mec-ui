# 20261214 - Cập nhật giao diện trang chủ MEC

## [x] 1. Cập nhật Bộ Lọc Tìm Kiếm Dữ Liệu (`index.html`, `js/app.js`, `js/schedule-utils.js`)
- **Loại bỏ 2 bộ lọc:**
  - [x] Bỏ bộ lọc **Học viên** (`#filterStudent`).
  - [x] Bỏ bộ lọc **Khung giờ** (`#filterShift`).
- **Bộ lọc còn lại (3 ô):**
  1. [x] **Giảng viên** (`#filterTeacher`)
  2. [x] **Thứ trong tuần** (`#filterDay`)
  3. [x] **Tìm kiếm từ khóa** (`#filterKeyword`) — vẫn hỗ trợ tìm tự do theo tên giảng viên, học viên, thứ, ngày/tháng, khung giờ.
- **Bố cục & Logic JS:**
  - [x] Điều chỉnh grid từ `md:grid-cols-5` sang `md:grid-cols-3`.
  - [x] Xóa các tham chiếu tới `#filterStudent` và `#filterShift` trong `populateFilters()`, `resetFilters()`, và `filterSchedules()`.
- **Giữ nguyên:**
  - [x] Toàn bộ **4 thẻ KPI** (`Tổng số buổi dạy`, `Giảng viên`, `Học viên`, `Cặp học nhiều nhất`).
  - [x] Toàn bộ **6 cột trong bảng** (`STT`, `Giảng viên`, `Học viên`, `Thứ`, `Ngày/Tháng`, `Khung giờ`).

---

## [x] 2. Tính năng mặc định "Thứ trong tuần" theo ngày hiện tại (`js/app.js`, `js/schedule-utils.js`)
- **Khi tải trang web xong (lần nạp đầu tiên):**
  - [x] Tự động xác định thứ hiện tại từ `new Date().getDay()` (`0` → `Chủ nhật`, `1` → `Thứ 2`, ..., `6` → `Thứ 7`) qua `getWeekdayLabel()` và gán mặc định cho `#filterDay` trước khi render bảng.
  - [x] Danh sách option của `#filterDay` luôn hiển thị đầy đủ 7 thứ trong tuần theo `DAY_ORDER` (`Thứ 2` → `Chủ nhật`), đảm bảo kể cả khi thứ hiện tại **không có lịch học nào** trong `analyzed_result.json`, select box vẫn chọn đúng thứ hôm nay (bảng hiển thị trạng thái trống / 0 buổi).
- **Khi bấm nút `Đặt lại bộ lọc` (`resetFilters()`):**
  - [x] Đặt `#filterTeacher`, `#filterDay`, `#filterKeyword` về giá trị mặc định ban đầu của bộ lọc (`#filterDay` quay về `ALL` — `-- Tất cả các Thứ --`).
- **Khi bấm nút `Nạp lại` (`loadScheduleData()`):**
  - [x] Giữ nguyên giá trị thứ mà người dùng đang chọn hiện tại trên `#filterDay` (chỉ tự chọn thứ hôm nay ở lần tải trang đầu tiên).

---

## [x] 3. Bảng Danh Sách Lịch Học Chi Tiết — Sort Khung giờ từ AM → PM (`js/schedule-utils.js`, `js/app.js`)
- **Sắp xếp mặc định:**
  - [x] Khi sắp xếp theo `Thứ` (`sortColumn = 'thu'`, mặc định ban đầu), bổ sung tiêu chí sắp xếp phụ (tie-breaker) theo **Khung giờ tăng dần từ AM → PM** dựa trên `parseTimeRangeToMinutes(gio)`.
  - [x] Nếu hai buổi có cùng giờ bắt đầu (ví dụ `4.00 PM - 5.30 PM` và `4.00 PM - 6.00 PM`), so sánh tiếp theo giờ kết thúc để thứ tự ổn định.
  - [x] Cập nhật icon chỉ báo cột đang sắp xếp (`fa-sort-up` / `fa-sort-down`) trên tiêu đề bảng.

---

## [x] 4. Hỗ trợ tạo lối tắt / Cài đặt như ứng dụng trên điện thoại (PWA)
- **Các hạng mục đã bổ sung:**
  1. [x] Tạo `manifest.webmanifest` với `name`, `short_name: "Lịch MEC"`, `start_url: "./"`, `scope: "./"`, `display: "standalone"`, `theme_color`, `background_color`, và icon PNG kích thước `192x192` + `512x512` (`any` & `maskable`).
  2. [x] Tạo bộ icon ứng dụng trong `assets/icons/` (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png` 180x180, `icon.svg`).
  3. [x] Tạo Service Worker (`sw.js`) và đăng ký tại `js/app.js`:
     - Áp dụng chiến lược **Network-First** (lưu cache chuẩn hóa theo key `./analyzed_result.json`) để dữ liệu lịch học luôn cập nhật mới nhất khi có mạng, không bị kẹt cache cũ.
  4. [x] Bổ sung các thẻ `<link rel="manifest">`, `<link rel="apple-touch-icon">`, `<meta name="theme-color">`, `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="mobile-web-app-capable" content="yes">` trong `<head>` của `index.html`.
- **Điều kiện chạy thực tế:** Trang cần được truy cập qua **HTTPS** (ví dụ GitHub Pages) để Android Chrome / iOS Safari cho phép cài đặt/thêm lối tắt dạng ứng dụng độc lập.

### Validation Plan cho mục 4 (Kiểm thử PWA & Cài đặt trên di động)
1. **Kiểm tra cấu hình trên máy tính / local:**
   - [x] Kiểm tra cú pháp `manifest.webmanifest`, `sw.js`, đường dẫn icon và phục vụ HTTP 200 cho toàn bộ tài nguyên PWA qua server cục bộ.
   - [ ] Mở tab **Chrome DevTools → Application → Manifest & Service Workers** trên URL `localhost` hoặc HTTPS thực tế để xác nhận trạng thái `activated and is running` và nút **Install** trên trình duyệt.
2. **Kiểm tra trên thiết bị di động thật qua HTTPS (sau khi push lên GitHub Pages):**
   - [ ] **Android (Chrome / Samsung Internet):** Bấm **Cài đặt ứng dụng / Thêm vào màn hình chính** → xác nhận cài đặt thành công (không còn lỗi *"Không thể cài đặt ứng dụng này"*), mở ở chế độ `standalone` đúng icon & tên `Lịch MEC`.
   - [ ] **iOS (Safari):** Bấm **Chia sẻ (Share) → Thêm vào Màn hình chính** → xác nhận đúng icon (`apple-touch-icon`) và chạy toàn màn hình.
3. **Kiểm tra tính mới của dữ liệu (`analyzed_result.json`) & Cache:**
   - [ ] Sau khi cài app trên điện thoại, cập nhật `analyzed_result.json` → mở lại app hoặc bấm **Nạp lại** để xác nhận hiển thị dữ liệu mới nhất; thử tắt mạng để kiểm tra fallback khi offline.

---

## [x] 5. Giao diện Responsive trên điện thoại (Mobile Card List + Desktop Table)
- **Vấn đề:** Trên màn hình nhỏ (`< 768px`), bảng 6 cột bị tràn ngang (`overflow-x-auto`), người dùng phải vuốt ngang mới thấy hết `Thứ`, `Ngày/Tháng`, `Khung giờ`.
- **Giải pháp (Hybrid Responsive — không thêm thư viện mới):**
  1. [x] **Hiển thị Card List trên Mobile (`< md` / `< 768px`):**
     - Ẩn `<table>` trên mobile (`hidden md:block`) và hiển thị danh sách thẻ dọc (`#scheduleCardList`, `md:hidden`).
     - Mỗi card hiển thị trọn vẹn thông tin một buổi học trên cùng màn hình không cần cuộn ngang:
       - **Hàng đầu:** Badge **Khung giờ** (`gio`) nổi bật bên trái + Badge **Thứ & Ngày/Tháng** (`thu • ngay_thang`) và `#STT` bên phải.
       - **Thân card:** Tên **Giảng viên** (`giang_vien`) và **Học viên** (`hoc_vien`) kèm icon phân biệt.
  2. [x] **Thanh sắp xếp nhanh trên Mobile (`#mobileSortBar`, `md:hidden`):**
     - Bổ sung select chọn tiêu chí sort (`#mobileSortColumn`: `Thứ`, `Khung giờ`, `Giảng viên`, `Học viên`, `Ngày/Tháng`) + nút đảo chiều (`#btnMobileSortDir`: `↑`/`↓`).
     - Đồng bộ 2 chiều trạng thái `sortColumn` / `sortAsc` với tiêu đề cột `<th>` của bảng desktop.
  3. [x] **Giữ nguyên Table trên Tablet/Desktop (`>= md`):**
     - Giữ nguyên bảng 6 cột hiện có, dùng chung dữ liệu `pageData`, bộ lọc, KPI và phân trang (`PAGE_SIZE = 15`).
  4. [x] **Tinh chỉnh chạm trên Mobile:**
     - Nới vùng bấm cho các nút phân trang (`py-2 md:py-1`) và đồng bộ trạng thái rỗng (`renderEmptyState`) cho cả bảng desktop và card list mobile.

### Validation Plan cho mục 5
- [ ] Kiểm tra trên màn hình `< 768px` (DevTools Responsive / điện thoại thật): bảng ẩn, Card List hiện đầy đủ 6 thông tin không bị thanh cuộn ngang; thanh sort mobile đổi tiêu chí/chiều sắp xếp hoạt động đúng.
- [ ] Kiểm tra trên màn hình `>= 768px` (Desktop): hiển thị bảng 6 cột bình thường, Card List và thanh sort mobile ẩn.
- [x] Chạy `npm test` (`node --test tests/schedule-utils.test.mjs`) cùng kiểm tra cú pháp JS & phản hồi HTTP cục bộ không phát sinh lỗi.
