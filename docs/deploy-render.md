# Triển khai Pocketly trên Render

Blueprint ở `render.yaml` tạo một Web Service và PostgreSQL Free tại Singapore từ nhánh `dev`. Frontend và API dùng chung tên miền HTTPS. Migration chạy trước khi mở server. Database mới được tạo các danh mục hệ thống, sau đó người dùng có thể đăng ký tài khoản.

## Tạo dịch vụ

1. Kết nối repository GitHub với Render.
2. Chọn **New → Blueprint**, repository Pocketly và nhánh **dev**.
3. Kiểm tra hai tài nguyên đều dùng gói **Free**.
4. Nhập các giá trị bí mật được yêu cầu.

| Biến | Giá trị |
| --- | --- |
| `GEMINI_API_KEY` | API key Gemini cho trợ lý tài chính |
| `BREVO_API_KEY` | API key Brevo cho OTP và đặt lại mật khẩu |
| `MAIL_FROM` | Địa chỉ người gửi đã xác minh trong Brevo |

Render tự tạo JWT secrets và cung cấp `DATABASE_URL`. Script khởi động lấy URL HTTPS thực của dịch vụ làm `CLIENT_URL` và URL gửi trong email đặt lại mật khẩu. Khi dùng tên miền riêng, đặt hai biến `CLIENT_URL` và `PASSWORD_RESET_PUBLIC_URL` thành origin HTTPS của tên miền đó.

Render Free chặn các cổng SMTP thông dụng nên Blueprint chọn `MAIL_PROVIDER=brevo` để gửi qua HTTPS. Chạy local tiếp tục dùng SMTP theo cấu hình hiện có.

## Kiểm tra sau deploy

- Mở `/api/v1/health` và kiểm tra `database=connected`.
- Mở trực tiếp `/login`, `/register` và tải lại trang.
- Đăng ký email của bạn, nhận OTP và xác thực.
- Kiểm tra đăng nhập, tải lại phiên và đăng xuất.
- Gửi email quên mật khẩu, mở link HTTPS nhận được và đổi mật khẩu.
- Tạo ví, danh mục, giao dịch, ngân sách và mục tiêu với dữ liệu kiểm thử.
- Hỏi chatbot về dữ liệu vừa tạo và kiểm tra gợi ý, bản nháp, liên kết giao dịch.

## Dữ liệu và giới hạn gói Free

- Database online là database mới. Nếu cần chuyển dữ liệu demo từ localhost, thực hiện một lần chuyển dữ liệu riêng tới đúng database sau khi được chủ dữ liệu cho phép.
- Ảnh nền tùy chỉnh hiện được lưu theo trình duyệt và origin. Ảnh đã thêm ở localhost cần được thêm lại trên URL online.
- Ảnh đại diện tải lên hiện được lưu trên filesystem của backend. Render Free làm mất các file này khi restart, redeploy hoặc sleep. Muốn giữ avatar lâu dài cần bổ sung kho lưu trữ ngoài.
- Web Service ngủ sau 15 phút không có truy cập. Lần mở tiếp theo có thể mất khoảng một phút.
- PostgreSQL Free hết hạn sau 30 ngày. Theo dõi ngày hết hạn và xuất dữ liệu trước mốc này.

Tài liệu chính thức tại [Render Free](https://render.com/docs/free), [Blueprint](https://render.com/docs/blueprint-spec) và [Brevo transactional email](https://developers.brevo.com/reference/send-transac-email).
