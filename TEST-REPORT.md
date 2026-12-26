# BÁO CÁO KIỂM THỬ – CODE CITY

Tài liệu này chỉ ghi số đo từ các lần chạy thật. Mục nào chưa kiểm thử được ghi rõ là **chưa kiểm thử**.

## 1. Môi trường kiểm thử
- **Máy phát triển**: Linux, Node.js 22, Chromium (Playwright).
  - Máy chủ chạy trên cùng máy với chương trình kiểm thử, nên độ trễ mạng gần như bằng 0.
- **Máy chủ triển khai**: Render gói miễn phí (0,1 CPU, 512 MB) và Neon PostgreSQL để sao lưu.
  - Số đo trên máy chủ thật nằm ở mục 4.2.

## 2. Kiểm thử tổng hợp tự động – `npm test`
Chương trình tự chạy một máy chủ tạm với cơ sở dữ liệu trống, rồi đi qua 11 nhóm kiểm tra.

**Kết quả lần chạy gần nhất: Đạt 351 kiểm tra, lỗi 0.**

| Nhóm | Nội dung chính đã kiểm tra |
|---|---|
| 1. Trang & tài khoản | Tải mọi trang; API giáo viên yêu cầu đăng nhập; đăng ký; giới hạn đăng nhập sai |
| 2. Bộ 12 câu mặc định | 12 câu, 3000 điểm, 315 giây; mức độ 2/5/2/3; chấm đúng từng dạng |
| 3. Ngân hàng | Thêm/sửa/nhân bản/tắt/sắp xếp/xóa; giáo viên khác không xem/sửa được |
| 4. Nhập / xuất | Excel, CSV, JSON xuất ra rồi nhập lại cho kết quả giống nhau (riêng câu ghép nối được đổi thứ tự nhưng nghĩa không đổi) |
| 5. Phòng & QR | Mã 6 số, QR 900 px, quyền truy cập phòng |
| 6. Tham gia | Tên trống, tên có thông tin cá nhân bị chặn; vào lại bằng khóa |
| 7. Hội thi 12 câu | Không lộ đáp án cho học sinh và màn chiếu trước khi công bố; chặn gửi trùng; tạm dừng/cộng giờ; tổ chức lại câu; lỗi thường gặp; câu luyện tập tương tự không đổi điểm; nhiệm vụ bí mật chỉ cho huy hiệu; đồng hạng; danh hiệu |
| 8. Báo cáo | Tổng quan, theo câu, theo học sinh, bản đồ tri thức, đổi ngưỡng, Excel 4 trang, CSV |
| 9. Luyện tập cá nhân | Làm theo tốc độ riêng, xem lời giải, làm lại đúng 1 lần, lưu riêng |
| 10. Diễn tập | 45 học sinh mô phỏng có nhãn; **không thể** thêm học sinh mô phỏng vào phòng thật |
| 11. Dự phòng & khóa & xóa | Chế độ dự phòng, khóa phòng, xóa dữ liệu buổi chơi |

## 3. Kiểm thử giao diện trên trình duyệt thật (Chromium, Playwright)
Một giáo viên (trang quản lý, màn chiếu 1600×900, trung tâm điều khiển) và 3 điện thoại mô phỏng iPhone 13 đã chơi trọn 12 câu → tổng kết → trao giải → kết thúc.

Đã chụp và xem lại từng màn hình. Các lỗi tìm thấy và đã sửa:
- **Phòng chờ thiếu QR**: màn chiếu không hiện QR nếu tải thông tin phòng chậm hơn trạng thái phòng. Đã sửa: vẽ lại khi có thông tin.
- **Nút điều khiển bị vẽ lại liên tục**: nút ở trung tâm điều khiển bị vẽ lại theo mỗi cập nhật nên khó bấm. Đã sửa: chỉ vẽ lại khi trạng thái nút thay đổi.
- **"Đã ghi nhận" sai câu**: khi sang câu mới, điện thoại có thể tạm hiện "Đã ghi nhận" của câu trước. Đã sửa: máy chủ gửi trạng thái cá nhân kèm số câu ngay khi đổi pha, điện thoại đối chiếu số câu.
- **Luyện tập kẹt ở "Đang gửi…"**: máy chủ chưa gửi trạng thái mới sau khi chấm. Đã sửa.
- **Phòng luyện tập phải chờ giáo viên bấm Bắt đầu**: nay mở ngay khi tạo.
- **Báo cáo bỏ sót câu**: câu đã mở nhưng chưa ai trả lời không được tính vào điểm tối đa. Đã sửa: lưu danh sách câu đã mở. Cột đáp án trên báo cáo bị trống, đã sửa.
- **Màn tổng kết bị đè**: khung lời CODE đè lên thông điệp. Đã sửa bố cục.
- **Phòng diễn tập thiếu nhãn**: màn chiếu chưa có nhãn DIỄN TẬP cố định. Đã thêm.
- **Hoạt cảnh chuyển quá nhanh trong chế độ hội thi** (phát hiện khi chơi thử thật): mở đầu chỉ 5 giây, giới thiệu chặng và hoàn thành chặng chỉ 1,5 giây, nên CODE chưa nói xong đã chuyển cảnh. Đã sửa: mở đầu 16 s, giới thiệu chặng 5 s, hoàn thành chặng 6 s, bảng xếp hạng sau chặng 8 s. Tổng 60 s, đúng phần chuyển cảnh của kế hoạch 8 phút. Đã đo lại bằng đồng hồ máy chủ: 16,0 / 5,0 / 6,0 s.
- **Mất dấu ngã ở màn tổng kết**: dòng chữ tô màu chuyển sắc bị cắt mất dấu ngã chồng trên dấu mũ, hiện "MÔI" thay vì "MỖI". Đã sửa khoảng dòng.
- **Nhãn công trình đè nhau và tràn mép màn hình** khi máy quay lia, và khung "Hoàn thành chặng" đè lời CODE. Đã sửa: nhãn luôn nằm trong màn hình, ẩn nhãn bay trong hai cảnh này (khung giữa đã ghi tên và phần trăm từng công trình), tên chặng giữ trên một dòng.
- **Tính năng mới: CODE đọc câu hỏi.** Đã kiểm tra trên trình duyệt (thay bộ đọc giọng nói bằng bộ ghi lại): câu 1 đọc đúng "Câu 1. Trong Python, lệnh nào dùng để đưa thông tin ra màn hình?". Nút "Đọc lại câu hỏi" đọc lại đúng câu. Tắt "CODE tự đọc câu hỏi" thì câu sau không đọc.
- **Tính năng mới: lời khen và Bảng vàng.** Đã kiểm tra trong phòng diễn tập có 45 học sinh mô phỏng và 1 điện thoại thật làm đúng 3 câu liên tiếp. Màn chiếu khen đúng chuỗi 3 câu, nêu tên các em tiến bộ và các em trả lời chính xác. Điện thoại hiện "Chuỗi 3 câu đúng liên tiếp!" kèm pháo giấy. Khi thử, phát hiện lời khen dùng tỉ lệ đúng trên số em đã trả lời, nên có thể nói "hơn một nửa lớp" khi chỉ 5/46 em đúng. Đã sửa: tính trên cả lớp. Bảng vàng bị tràn cột phải, đã chuyển sang cột trái.
- **Nhãn DIỄN TẬP trên điện thoại** xuống 2 dòng và che tên học sinh. Đã chuyển xuống dưới thanh trên cùng, giữ một dòng.
- **Phương án giống kiểu khối màu theo vị trí**: đã đổi sang kiểu bảng điều khiển công nghệ đồng nhất.

Sau khi sửa: không còn lỗi JavaScript trên trang. Riêng lỗi 401 của `/api/auth/me` trước khi đăng nhập là hành vi đúng.

## 4. Kiểm thử tải – `tests/load-test.js`
Mỗi lần chạy có 1 giáo viên (điều khiển + màn chiếu) và N học sinh kiểm thử, chơi trọn 12 câu qua Socket.IO thật:
- Khoảng 65% trả lời đúng.
- Khoảng 8% cố tình gửi trùng.
- Khoảng 10% rớt mạng và vào lại bằng khóa.

### 4.1. Trên máy phát triển (cùng máy với máy chủ – chỉ chứng minh logic, không phản ánh mạng thật)
| Số học sinh | Vào phòng | Câu trả lời đã gửi | Gửi trùng bị chặn | Nhận kết quả sau công bố | Lộ đáp án | Tham gia p95 | Gửi p50 / p95 / max | Kết luận |
|---|---|---|---|---|---|---|---|---|
| 45 | 45/45 | 540 | 53/53 | 540/540 | 0 | 1 ms | 1 / 2 / 6 ms | ĐẠT |
| 60 | 60/60 | 719 | 67/67 | 719/720 | 0 | 1 ms | 1 / 2 / 6 ms | ĐẠT |
| 100 | 100/100 | 1199 | 87/87 | 1199/1200 | 0 | 1 ms | 1 / 1 / 6 ms | ĐẠT |

Ở lượt 60 và 100, có 1 học sinh kiểm thử vừa rớt mạng đúng lúc mọi bạn còn lại đã trả lời. Lượt tự khóa nên bạn đó nhận thông báo "Đã hết thời gian trả lời câu này". Đây là cách hệ thống được thiết kế (xem mục giới hạn trong README).

### 4.2. Trên máy chủ thật – https://code-city-2r23.onrender.com (Render miễn phí, qua Internet, ngày 26/12/2026)
Trước khi đo tải đã kiểm tra:
- `/health` trả về ok và cho biết sao lưu Neon đang bật.
- Mã QR của phòng giải mã ra `https://code-city-2r23.onrender.com/play?code=…`, mở link đó được HTTP 200.

| Số học sinh | Vào phòng | Câu trả lời đã gửi | Gửi trùng bị chặn | Nhận kết quả sau công bố | Lộ đáp án | Tham gia p50 / p95 | Gửi p50 / p95 / max | Kết luận |
|---|---|---|---|---|---|---|---|---|
| 45 | 45/45 | 539 | 49/49 | 539/540 | 0 | 99 / 102 ms | 85 / 97 / 252 ms | ĐẠT |
| 60 | 60/60 | 718 | 53/53 | 718/720 | 0 | 85 / 103 ms | 83 / 103 / 295 ms | ĐẠT |
| 100 | 100/100 | 1197 | 99/99 | 1197/1200 | 0 | 86 / 105 ms | 88 / 328 / 801 ms | ĐẠT |

- Số lượt gửi thiếu so với tối đa (1, 2 và 3 lượt) đều là học sinh kiểm thử rớt mạng đúng lúc lượt tự khóa, như mô tả ở mục 4.1.
- Với 100 học sinh, p95 vẫn dưới 500 ms, nhưng lượt chậm nhất lên tới 801 ms vì máy chủ miễn phí chỉ có 0,1 CPU.
- Phòng và tài khoản kiểm thử nằm trong các tài khoản giáo viên kiểm thử riêng, không lẫn vào tài khoản của thầy cô.

## 5. Danh sách 18 mục kiểm tra trước khi bàn giao
| # | Mục | Kết quả | Bằng chứng |
|---|---|---|---|
| 1 | Học sinh vào bằng QR, link, mã 6 số; không cần tài khoản | Đạt | Kiểm thử tổng hợp nhóm 5–6, trình duyệt |
| 2 | QR không bao giờ trỏ `localhost` trên bản triển khai | Đạt | QR bản thật giải mã ra địa chỉ onrender.com, mở được |
| 3 | 12 câu mặc định đúng nội dung, 3000 điểm, 315 s | Đạt | Nhóm 2 |
| 4 | Chấm đủ 12 dạng câu hỏi, không chạy mã học sinh | Đạt | Nhóm 2, 4, 7 |
| 5 | Không lộ đáp án trước khi công bố (điện thoại + màn chiếu) | Đạt | Nhóm 7; kiểm thử tải: 0 lần lộ |
| 6 | Trạng thái gửi: sửa được trước khi xác nhận → "máy chủ đã ghi nhận" | Đạt | Trình duyệt |
| 7 | Không tính trùng khi gửi lại | Đạt | Nhóm 7; kiểm thử tải: 100% bị chặn |
| 8 | Rớt mạng → vào lại đúng vị trí, giữ điểm | Đạt | Nhóm 6; kiểm thử tải |
| 9 | Đồng hồ máy chủ, tạm dừng/tiếp tục/cộng giờ/kết thúc lượt | Đạt | Nhóm 7, trình duyệt |
| 10 | Công trình & năng lượng chỉ theo kết quả thật | Đạt | Nhóm 7 (năng lượng = điểm thật / tối đa) |
| 11 | Không điểm tốc độ, không trừ điểm, đồng hạng | Đạt | Nhóm 7 |
| 12 | Bảng xếp hạng chỉ sau chặng/cuối; không nêu tên điểm thấp trên màn chiếu | Đạt | Nhóm 7, trình duyệt |
| 13 | Luyện tập cá nhân: lời giải, làm lại 1 lần, lưu riêng | Đạt | Nhóm 9, trình duyệt |
| 14 | Diễn tập 45 học sinh có nhãn, không trộn kết quả thật | Đạt | Nhóm 10, trình duyệt |
| 15 | Dự phòng khi mất mạng | Đạt (máy phát triển) | Nhóm 11; trang `/du-phong` có bộ nhớ đệm |
| 16 | Báo cáo đầy đủ, bản đồ tri thức, ngưỡng chỉnh được, Excel/CSV | Đạt | Nhóm 8, trình duyệt |
| 17 | Phân quyền, dữ liệu tối thiểu, xóa dữ liệu buổi chơi | Đạt | Nhóm 1, 3, 6, 11 |
| 18 | Tải 45 / 60 / 100 học sinh, p95 gửi < 500 ms | Đạt (máy phát triển và Render thật) | Mục 4.1, 4.2 |

## 6. Chưa kiểm thử được trong môi trường này
- Safari (macOS/iOS), Firefox, Edge và điện thoại Android/iOS thật. Mới kiểm thử Chromium và mô phỏng thiết bị.
- Giọng đọc tiếng Việt: phụ thuộc giọng có sẵn trên máy chiếu thật.
- Âm thanh: đã kiểm tra mã chạy không lỗi, nhưng chưa nghe trên loa thật.
