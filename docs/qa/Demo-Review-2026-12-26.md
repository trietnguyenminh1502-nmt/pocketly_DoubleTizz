# Rà soát Pocketly trước buổi demo

Kiểm thử bản `3b9a92da` với PostgreSQL QA riêng, Chrome và máy chủ SMTP giả lập. Các câu hỏi tài chính được kiểm tra qua bộ truy vấn và định dạng câu trả lời của chatbot trên backend. Không gửi thư Gmail thật hoặc truy cập qua 4G trong lượt kiểm tra này.

## Lỗi tái hiện được

| Ưu tiên | Ca kiểm thử | Cách tái hiện và kết quả thực tế | Kết quả cần đạt |
| --- | --- | --- | --- |
| P0 | DEMO-M11 | Gửi yêu cầu tạo giao dịch với `0.001` ₫. API trả `201`, cơ sở dữ liệu lưu `0` ₫. | Từ chối số tiền ngoài độ chính xác hỗ trợ trước khi tạo giao dịch. |
| P1 | DEMO-C01 | Hỏi “Tổng chi giao dịch từ 01/10 đến 31/10”. Bot chọn tất cả thời gian, cộng thêm một khoản tháng 11 trị giá `50.000 ₫`. Kết quả hiển thị `71.001 ₫` thay vì `21.001 ₫` cho tháng 10 của bộ dữ liệu QA. | Xác định năm hoặc hỏi lại năm trước khi tính. |
| P1 | DEMO-C02 | Hỏi “Tổng chi tháng 10/2026 chỉ tính ví MoMo và ví Vietcombank” khi dữ liệu có MoMo và chưa có Vietcombank. Bot tính riêng MoMo và bỏ qua yêu cầu về Vietcombank. | Nêu tên ví chưa tìm thấy và hỏi người dùng cách tiếp tục. |
| P1 | DEMO-UI1 | Mở form Thêm giao dịch, nhập `25500`. Chrome đánh dấu số tiền không hợp lệ vì bước nhập là `1000`. | Chấp nhận số tiền nguyên VND hợp lệ như `25.500 ₫`. |
| P1 | DEMO-M13, DEMO-M14 | Gửi hạn mức ngân sách hoặc số tiền mục tiêu `10.000.000.000.000 ₫`. API trả `500` do vượt phạm vi lưu trữ. | Trả lỗi kiểm tra dữ liệu `400` với giới hạn rõ ràng. |
| P1 | DEMO-A01 | Giả lập lỗi gửi OTP lần đầu. Đăng ký trả `503` nhưng giữ tài khoản chưa xác thực. Đăng ký lại trả `409`. Đăng nhập bằng mật khẩu đã nhập kích hoạt gửi lại OTP và có thể xác thực thành công. | Sau khi gửi OTP lỗi, hướng dẫn ngay cách tiếp tục xác thực tài khoản đang chờ. |

## Quy tắc nghiệp vụ cần xác nhận

- Ví có thể mở với số dư `-10.000 ₫`. Ghi khoản chi `11.000 ₫` từ ví có `10.000 ₫` để lại số dư `-1.000 ₫`. Chuyển tiền vượt số dư đã bị từ chối.
- API lưu được số lẻ VND như `10.000,75 ₫`, trong khi giao diện hiển thị `10.001 ₫`. Cần thống nhất quy tắc tiền lẻ và hiển thị nếu sản phẩm cho phép nhập số lẻ.

## Kết quả kiểm tra

- Backend **374/374**, frontend **171/171**. Trong các ca bổ sung, API và chatbot có **11 đạt, 5 lỗi, 3 cần xác nhận nghiệp vụ**. Chrome có **15 đạt, 1 lỗi**.
- API từ chối giao dịch âm hoặc bằng 0, chuyển tiền âm, ngân sách âm, số tiền mục tiêu âm và khoản nạp tiết kiệm âm. Chrome đã qua ca kiểm tra ràng buộc tên, email, đồng ý điều khoản đăng ký và điều hướng theo quyền sau đăng nhập.
- Đặt lại mật khẩu qua SMTP giả lập thành công. Liên kết dùng được một lần và mật khẩu mới đăng nhập được. Bộ test đã xác nhận lỗi kết nối SMTP trả `503`. Khi SMTP từ chối từng thư sau khi kiểm tra kết nối thành công, phản hồi vẫn nói đã tiếp nhận yêu cầu để giữ riêng tư về tài khoản.
- Cấu hình local hiện trỏ về `localhost`. Để thử mở liên kết trên 4G hoặc Wi-Fi khác, cần triển khai Pocketly và đặt `PASSWORD_RESET_PUBLIC_URL` thành địa chỉ HTTPS công khai của frontend.

[Kết quả API và chatbot](artifacts/Demo-Review-2026-12-26.json) · [Kết quả Chrome](artifacts/Demo-Review-Browser-2026-12-26.json) · [Kết quả SMTP và xác thực](artifacts/Demo-Review-Auth-2026-12-26.json)

## Kiểm tra lại sau khi sửa

| Kịch bản | Kết quả |
| --- | --- |
| Nhập số tiền | Giao dịch `25.500 ₫` lưu đúng giá trị. API từ chối `0,001 ₫` và số lẻ VND. Hạn mức ngân sách và mục tiêu vượt giới hạn trả `400`. |
| Số dư ví | Chặn tạo ví âm và mọi thao tác giao dịch làm giảm số dư xuống dưới 0. Hai khoản chi đồng thời cùng dùng một số dư chỉ lưu được một khoản khi tổng vượt số dư. Số dư âm đã tồn tại có thể được bù bằng khoản ghi có. |
| Thống kê chatbot | Câu hỏi từ `01/10` đến `31/10` chỉ trả tổng của tháng 10. Khi thiếu năm, dùng năm hiện tại hoặc năm ghi cùng khoảng ngày. Khi thiếu một ví trong bộ lọc nhiều ví, bot yêu cầu kiểm tra tên ví trước khi trả số liệu. |
| Đăng ký và OTP | Chrome đã xác thực tài khoản mới. Khi SMTP từ chối thư đầu, trang xác nhận cho gửi lại mã ngay. Tài khoản được xác thực sau khi nhập mã mới. |
| Đăng nhập và quên mật khẩu | Chrome từ chối sai mật khẩu. Sau khi đặt lại bằng liên kết lấy từ SMTP giả lập, liên kết dùng lại bị từ chối, mật khẩu cũ bị từ chối và mật khẩu mới đăng nhập được. |

Toàn bộ backend đạt **385/385**, frontend đạt **171/171**, và kiểm tra lại API và chatbot đạt **20/20**. Build frontend thành công khi xuất vào thư mục QA riêng. SMTP Gmail và truy cập liên kết qua 4G chưa được kiểm tra.

[Kết quả API và chatbot sau sửa](artifacts/Demo-Fixes-Regression.json) · [Kết quả xác thực và giao dịch trên Chrome](artifacts/Demo-Fixes-Auth-Browser.json) · [Kết quả kiểm tra form số tiền trên Chrome](artifacts/Demo-Fixes-Money-Browser.json)
