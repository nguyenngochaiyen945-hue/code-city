# CODE CITY – KIẾN TẠO THÀNH PHỐ TƯƠNG LAI
### Education Championship Edition · Tin học 10 (KNTT) – Bài 18: Các lệnh vào ra đơn giản

> *Mỗi câu trả lời đúng – Một công trình được thắp sáng. Mỗi học sinh – Một nhà kiến tạo tương lai!*

Năm 2050, CODE CITY bị mất điện. Robot **CODE** nhờ các kỹ sư tương lai khôi phục thành phố bằng kiến thức về `input()`, `print()`, `int()`, `float()`, `str()`.
Cả lớp (khoảng 45 học sinh) cùng trả lời 12 nhiệm vụ chia thành 4 chặng. Kết quả thật của cả lớp thắp sáng 12 công trình isometric 2.5D, và mỗi học sinh xây dần khu nhà của mình.
Trò chơi không loại ai, không trừ điểm, không cộng điểm tốc độ, không có cách phá bạn khác.

Đây là hệ thống nhiều người chơi thật:
- Máy chủ Node.js với Express và Socket.IO, cơ sở dữ liệu SQLite.
- Sao lưu tự động lên PostgreSQL (Neon) khi chạy trên gói miễn phí của Render.
- Học sinh vào bằng điện thoại qua mã QR, đường link hoặc mã phòng 6 chữ số.

---

## 1. Các đường link

**Bản đang chạy:** giáo viên https://code-city-2r23.onrender.com/giao-vien · học sinh https://code-city-2r23.onrender.com/play

Trong bảng dưới, `<địa chỉ>` là địa chỉ triển khai thật, ví dụ `https://code-city.onrender.com`.

| Dành cho | Đường link | Ghi chú |
|---|---|---|
| Giáo viên – quản lý | `<địa chỉ>/giao-vien` | Đăng ký/đăng nhập, ngân hàng câu hỏi, tạo phòng, báo cáo |
| Học sinh | `<địa chỉ>/play` (hoặc quét QR) | Không cần tài khoản, chỉ cần tên hoặc mã học sinh |
| Màn chiếu (16:9) | `<địa chỉ>/trinh-chieu?code=MÃ` | Mở trên máy nối máy chiếu, bấm **F** để toàn màn hình |
| Trung tâm điều khiển | `<địa chỉ>/dieu-khien?code=MÃ` | Mở trên laptop hoặc điện thoại của giáo viên, tách riêng màn chiếu |
| Trình chiếu dự phòng | `<địa chỉ>/du-phong` | Dùng khi mất mạng, lấy bộ câu hỏi đã lưu trên máy giáo viên |

Mã QR luôn trỏ tới địa chỉ thật của máy chủ. Nếu mở bằng `localhost`, màn chiếu sẽ cảnh báo rằng học sinh không vào được.

---

## 2. Hướng dẫn sử dụng nhanh cho giáo viên

1. Vào **/giao-vien**, bấm **Đăng ký giáo viên**.
   - Hệ thống tạo sẵn bộ **12 câu mặc định** của Bài 18: 3000 điểm, 315 giây trả lời, 4 chặng × 3 câu, kèm 5 câu luyện tập tương tự.
2. Bấm **CHẾ ĐỘ HỘI THI** trên bộ câu hỏi:
   - Chọn câu (có thể bớt câu), sĩ số dự kiến và lớp.
   - Kế hoạch thời gian mặc định: tham gia 60 s + trả lời 315 s + chuyển cảnh 60 s + trao giải 45 s = **8 phút**. Các số này sửa được.
   - Bấm **Mở phòng hội thi**.
3. Mở **Màn chiếu** trên máy chiếu và **Trung tâm điều khiển** trên máy của giáo viên.
   - Màn chiếu hiện QR lớn, mã phòng, đường link và dòng "ĐÃ TẬP HỢP x/y KỸ SƯ CÔNG NGHỆ".
   - Robot của học sinh xuất hiện ở quảng trường thành phố.
4. Ở trung tâm điều khiển, bấm **Bắt đầu**. Sau đó:
   - Mỗi câu có đồng hồ do máy chủ tính. Giáo viên có thể tạm dừng, tiếp tục, cộng 15 hoặc 30 giây, hoặc kết thúc lượt.
   - Khi mọi học sinh đang kết nối đã trả lời, lượt tự khóa sau 1,2 giây.
   - Bấm **Công bố đáp án** để màn chiếu hiện:
     - đáp án đúng và phân bố lựa chọn;
     - tỉ lệ đúng và lỗi thường gặp (lấy từ hiểu nhầm đã khai báo trong câu hỏi);
     - giải thích và mô phỏng chạy từng dòng lệnh (nếu câu có).
   - Mỗi điện thoại hiện câu trả lời của em so với đáp án, số điểm, lời giải và tiến độ khu nhà cá nhân.
   - **CODE đọc câu hỏi**: khi mở mỗi câu, CODE đọc to đề bài trên màn chiếu (chỉ đọc đề, không đọc phương án hay đáp án). Trung tâm điều khiển có nút **Đọc lại câu hỏi** và ô **CODE tự đọc câu hỏi** để bật/tắt.
   - **Lời khen sau mỗi câu**: CODE khen cả lớp bằng giọng nói theo tỉ lệ đúng thật. Màn chiếu hiện **Bảng vàng** với tên các em trả lời chính xác, các em có chuỗi từ 3 câu đúng liên tiếp và các em **tiến bộ** (câu trước chưa đúng, câu này đúng). Chỉ khen tên, không bao giờ nêu tên em làm sai. Lớp đúng từ 70% trở lên thì có pháo giấy.
   - Trên điện thoại, em làm đúng nhận lời khen riêng (chuỗi đúng, ngôi sao tiến bộ) kèm pháo giấy. Em làm sai nhận lời động viên, không có âm thanh hay lời chê.
5. Hết mỗi chặng, công trình của chặng sáng lên theo **kết quả thật** của cả lớp. Câu cuối là **nhiệm vụ khẩn cấp**.
6. Màn tổng kết có CODE chúc mừng, thông điệp kết thúc, câu hỏi mở rộng và các nút:
   - Tổng kết và trao giải: bục 3D, có đồng hạng, kèm danh hiệu. Danh hiệu chỉ trao khi có dữ liệu.
   - Xem báo cáo học tập.
   - Tiếp tục luyện tập.
   - Chuyển sang nội dung tiếp theo.
   - Kết thúc.

**Các nút khác trong trung tâm điều khiển:**
- Bỏ qua hoạt cảnh, bỏ qua câu, tổ chức lại câu.
- Mở câu luyện tập tương tự (không tính điểm thi đua).
- Bảng xếp hạng: chỉ hiện sau chặng hoặc cuối trò chơi.
- Phóng to câu hỏi hoặc QR, tắt/bật nhạc màn chiếu, giảm hiệu ứng.
- Khóa phòng, chế độ dự phòng, mời học sinh ra khỏi phòng, kết thúc sớm, xuất báo cáo.
- Danh sách học sinh đánh dấu bạn mất kết nối và bạn đã trả lời.
- Ô **đáp án và phân bố trực tiếp chỉ hiện ở trung tâm điều khiển**. Màn chiếu không bao giờ nhận đáp án trước khi công bố.

### Ba loại phòng
- **Hội thi**: giáo viên điều khiển, có thể bật tự chuyển bước.
- **Luyện tập cá nhân**: học sinh vào là làm ngay theo tốc độ riêng, xem lời giải, mỗi câu sai được làm lại 1 lần. Kết quả lưu riêng.
- **Diễn tập**:
  - Giáo viên bấm "Thêm 45 học sinh mô phỏng" để thử toàn bộ hệ thống trước giờ thi.
  - Phòng có nhãn **DIỄN TẬP** trên màn chiếu, trên điện thoại và trong báo cáo.
  - Robot mô phỏng chỉ tạo được trong phòng diễn tập. Máy chủ từ chối tạo chúng trong phòng thật.

### Khi mạng có sự cố
- Học sinh rớt mạng: điện thoại tự kết nối lại và vào lại đúng vị trí bằng khóa đã lưu. Câu đang làm được giữ dưới dạng bản nháp.
- Màn chiếu mất kết nối: hiện nút **Trình chiếu dự phòng**.
  - Trang `/du-phong` vẫn mở được khi mất mạng (đã lưu sẵn bộ câu hỏi và tệp giao diện).
  - Học sinh trả lời trực tiếp. Dữ liệu của học sinh đã tham gia vẫn nằm nguyên trên máy chủ.
- Nút **Chế độ dự phòng** trên màn chiếu: dùng khi nhiều điện thoại không vào được, học sinh giơ tay hoặc ghi giấy.

---

## 3. Hướng dẫn cho học sinh
1. Quét QR trên màn chiếu, hoặc vào `/play` và nhập mã phòng.
2. Nhập họ tên (mã học sinh nếu thầy cô yêu cầu) và chọn 1 trong 12 robot. Các robot đều như nhau, chỉ để trang trí.
3. Mỗi câu hiển thị: câu n/12, thanh 12 bước, đồng hồ, điểm tối đa, **cách chấm** và vùng trả lời.
   - Trước khi bấm **Xác nhận câu trả lời**, em đổi được lựa chọn.
   - Khi máy chủ lưu xong, điện thoại hiện **"ĐÃ GHI NHẬN CÂU TRẢ LỜI CỦA BẠN!"**.
4. Điện thoại tắt tiếng mặc định. Bấm biểu tượng loa để bật.

---

## 4. Ngân hàng câu hỏi – 12 dạng

Có 12 dạng câu hỏi:
- Trắc nghiệm một đáp án, Trắc nghiệm nhiều đáp án
- Đúng/Sai nhiều nhận định, Điền khuyết, Trả lời ngắn
- Ghép nối (dạng nối dây mạch điện), Sắp xếp khối lệnh, Dự đoán kết quả
- Tìm và sửa lỗi (trình sửa mã trực tiếp), Câu hỏi hình ảnh, Tình huống, Phân loại

Các thao tác với câu hỏi:
- Thêm, sửa, xóa, nhân bản, kéo thả sắp xếp, bật/tắt.
- Xem trước giao diện học sinh và chấm thử.
- Nhập/xuất **Excel, CSV, JSON**. Tệp mẫu tải ở trang giáo viên.
- Khôi phục 12 câu mặc định, tạo bộ mới. Tổng điểm và thời gian tự tính lại.

Các cột của tệp Excel:
`STT, Dạng, Mức độ, Điểm, Thời gian (giây), Nội dung, Đoạn mã, Phương án / Mục, Đáp án, Giải thích, Nhóm kiến thức, Lỗi sai phổ biến, Cách chấm, Đảo phương án, Mô phỏng từng dòng, Bật, Vai trò, Luyện tập cho câu, Hình ảnh (URL)`.

Cột "Lỗi sai phổ biến" ghi mỗi dòng một hiểu nhầm, theo các dạng:
- `Phương án A => …`
- `Nhận định b => …`
- `Ô 2: x => …`
- `Dòng 1 => …`
- `câu trả lời => …`
- `Chung => …`

**Không bao giờ chạy mã của học sinh.** Câu sửa lỗi và câu dự đoán chỉ được so sánh văn bản đã chuẩn hóa (bỏ khoảng trắng thừa, thống nhất dấu nháy, chấp nhận dấu phẩy thập phân).

---

## 5. Công bằng và chấm điểm

- Điểm theo mức độ: Nhận biết 100, Thông hiểu 200, Vận dụng 300, Vận dụng cao 400. Giáo viên sửa được điểm từng câu.
- Không có điểm tốc độ và không trừ điểm. Câu nhiều ý được chấm từng phần theo đúng cách chấm hiển thị trước khi trả lời.
- Bằng điểm thì **đồng hạng**.
- Mỗi điện thoại nhận thứ tự phương án đảo riêng. Câu có phương án phụ thuộc thứ tự thì không đảo.
- Đáp án chỉ rời máy chủ sau khi công bố. Gửi trùng không được tính lại.
- Giáo viên có thể tổ chức lại một câu: câu trả lời cũ của câu đó bị xóa để cả lớp làm lại.
- Thanh năng lượng chung = điểm thật / điểm tối đa của các câu đã công bố. Mốc 25/50/75/100% điều chỉnh được.
- Nhiệm vụ bí mật chỉ thưởng huy hiệu. Câu luyện tập tương tự không làm thay đổi điểm thi đua.
- Màn chiếu không bao giờ nêu tên học sinh điểm thấp. Bảng xếp hạng chỉ hiện sau chặng hoặc cuối trò chơi (giáo viên chọn).

---

## 6. Báo cáo học tập
- **Tổng quan**: số học sinh, tỉ lệ hoàn thành, điểm trung bình, điểm cao nhất, phân bố điểm, năng lượng thành phố.
- **Theo câu hỏi**: đã trả lời, đúng, đúng một phần, sai, % đúng, điểm trung bình, đáp án, lỗi thường gặp.
- **Theo học sinh** (chỉ giáo viên xem): điểm từng câu, tổng, %, đúng, chưa trả lời.
- **Theo mức độ** và **bản đồ tri thức theo 7 nhóm kiến thức**:
  - Ba mức Nắm vững / Đạt yêu cầu / Cần củng cố.
  - Ngưỡng mặc định 80% và 50%, chỉnh trực tiếp trên báo cáo.
  - Kèm danh sách nội dung cần củng cố.
- Xuất **Excel** (4 trang tính) và **CSV**. Giáo viên xóa được toàn bộ dữ liệu của một buổi chơi.

---

## 7. Hướng dẫn triển khai

### Render (gói miễn phí) + Neon PostgreSQL
1. Tạo cơ sở dữ liệu miễn phí trên **neon.tech** và sao chép chuỗi kết nối.
2. Trên **render.com**:
   - Chọn **New → Blueprint** và chọn kho này (Render đọc `render.yaml`).
   - Khi được hỏi `DATABASE_URL`, dán chuỗi kết nối Neon.
   - `TOKEN_SECRET` được Render tự tạo.
3. Chờ trạng thái **Live**, rồi mở `https://<tên-dịch-vụ>.onrender.com/health` để kiểm tra.
4. Gói miễn phí của Render "ngủ" sau khoảng 15 phút không có truy cập. Lần mở đầu tiên mất 30–60 giây.
   - **Hãy mở trang giáo viên khoảng 2 phút trước giờ thi.**
   - Dữ liệu được sao lưu lên Neon định kỳ và khôi phục khi máy chủ khởi động lại.

### Docker
```bash
docker build -t code-city .
docker run -p 3000:3000 -v code-city-data:/data -e TOKEN_SECRET=doi-chuoi-bi-mat code-city
```

### Chạy trên máy (Node.js ≥ 22.13)
```bash
npm ci
npm start
```
Học sinh cần vào bằng địa chỉ IP trong mạng LAN của máy hoặc bằng địa chỉ triển khai thật, không dùng `localhost`.
Có thể đặt biến `PUBLIC_URL` để mã QR luôn dùng đúng địa chỉ.

| Biến môi trường | Ý nghĩa |
|---|---|
| `PORT` | Cổng (mặc định 3000) |
| `DATA_DIR` | Thư mục dữ liệu SQLite và tệp tải lên (mặc định `./data`) |
| `DATABASE_URL` | PostgreSQL để sao lưu/khôi phục (khuyên dùng trên Render miễn phí) |
| `TOKEN_SECRET` | Khóa ký phiên đăng nhập giáo viên |
| `PUBLIC_URL` | Địa chỉ công khai dùng cho mã QR (không bắt buộc) |

---

## 8. Kiểm thử
```bash
npm test
node --no-warnings tests/load-test.js https://<địa chỉ> 45
```
- `npm test` chạy kiểm thử tổng hợp: tự chạy máy chủ tạm và kiểm tra hơn 350 điểm.
- Lệnh thứ hai là kiểm thử tải: 45, 60 hoặc 100 học sinh kiểm thử chơi trọn 12 câu.

Kết quả đo thật được ghi trong [TEST-REPORT.md](TEST-REPORT.md).

## 9. Bảo mật và dữ liệu cá nhân
- **Vai trò**:
  - Chỉ giáo viên đã đăng nhập mới mở được màn chiếu, điều khiển và báo cáo của phòng mình.
  - Học sinh chỉ nhận câu hỏi không kèm đáp án.
- **Dữ liệu học sinh**:
  - Chỉ thu họ tên hoặc mã học sinh. Ô tên chặn số điện thoại và email.
  - Không có tài khoản học sinh, không thu tiền, không quảng cáo.
- **Mật khẩu**: mật khẩu giáo viên được băm bằng bcrypt. Đăng nhập có giới hạn số lần thử. Mỗi điện thoại bị giới hạn 12 thao tác mỗi giây.

## 10. Giới hạn hiện tại (nêu rõ)
- **Render miễn phí**:
  - Máy chủ ngủ khi không dùng.
  - Một máy chủ chỉ có 0,1 CPU, phù hợp một lớp khoảng 45–100 học sinh cùng lúc, không phù hợp nhiều lớp thi đồng thời.
- **Giọng nói của CODE**: dùng giọng tiếng Việt có sẵn trong trình duyệt của máy chiếu. Nếu máy không có giọng tiếng Việt, CODE chỉ hiện chữ.
- **Kiểm thử trình duyệt**:
  - Đã kiểm thử tự động trên Chromium (máy tính 16:9, mô phỏng iPhone 13 và Pixel 7).
  - Safari, Firefox và điện thoại Android/iOS thật chưa được kiểm thử trong môi trường phát triển này. Nên chạy thử một phòng diễn tập trên đúng thiết bị của lớp trước giờ thi.
- **Tự khóa lượt**: lượt tự khóa khi mọi học sinh **đang kết nối** đã trả lời. Học sinh đang mất mạng đúng lúc đó cần giáo viên bấm **+15 giây** hoặc **Tổ chức lại câu này**.
- **Trình chiếu dự phòng ngoại tuyến**: cần mở màn chiếu ít nhất một lần khi còn mạng để trình duyệt lưu sẵn.
