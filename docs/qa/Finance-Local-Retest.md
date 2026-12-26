# Kiểm tra lại số tiền và số dư trên localhost

Frontend tại `localhost:5173` gọi API ở `localhost:5000`. Tiến trình API cũ khởi động trước bản sửa và chạy thiếu chế độ tự nạp lại mã. API đã được khởi động lại trên cùng cổng với chế độ theo dõi thay đổi mã nguồn.

## Ca kiểm tra trên Chrome

| Kịch bản | Kết quả |
| --- | --- |
| Ví Tiền mặt còn 400 ₫, tạo khoản chi 500 ₫ | API trả `400`, số dư vẫn là 400 ₫ và số giao dịch vẫn là 0. |
| Sau đó tạo khoản chi đúng 400 ₫ | API trả `201`, thêm đúng một giao dịch và số dư về 0 ₫. |
| Nhập giao dịch âm, bằng 0 hoặc là số lẻ VND | Form báo lỗi và số giao dịch không tăng. |
| Ví và chuyển tiền | Form từ chối số dư ban đầu âm, lẻ hoặc vượt trần. API từ chối chuyển nhiều hơn số dư nguồn. |
| Ngân sách và tiết kiệm | Form từ chối hạn mức, mục tiêu và khoản nạp sai miền giá trị. API từ chối nạp từ ví khi không đủ tiền. |
| Bộ lọc giao dịch và báo cáo | Khoảng ngày đảo chiều có thông báo riêng và không gọi truy vấn hoặc xuất file. Bộ chọn tháng báo cáo luôn giữ tháng bắt đầu không vượt tháng kết thúc. |

Các ca Chrome dùng một tài khoản thử, ví thử và dữ liệu riêng trên bản localhost đang chạy. Tài khoản thử được xóa sau khi chạy.

Đối chiếu chỉ đọc trên cơ sở dữ liệu localhost cho thấy có một ví đã có số dư âm. Dữ liệu hiện hữu cần được đối chiếu với lịch sử giao dịch trước khi chỉnh số dư.

## Ca bổ sung và xác thực

- API từ chối số âm trong cận lọc tiền, cận dưới `500` với cận trên `400` và ngày kết thúc trước ngày bắt đầu. Đã kiểm tra cả danh sách, CSV và Excel.
- Chatbot yêu cầu sửa cận âm hoặc đảo chiều trước khi tra dữ liệu. Số 0 là cận hợp lệ. Dấu âm trong ghi chú được tìm như văn bản.
- Trang Tiết kiệm vẫn lưu và hiển thị mục tiêu hợp lệ khi ngày dự kiến hoàn thành nằm ngoài miền ngày có thể hiển thị.
- Kiểm tra lại đăng nhập, gửi lại OTP khi SMTP lỗi và yêu cầu đặt lại mật khẩu qua máy chủ SMTP giả lập. Lượt này chưa gửi thư Gmail thật.

[Kết quả Chrome trên localhost](artifacts/Finance-Local-Retest.json) · [Kết quả xác thực và SMTP](artifacts/Finance-Retest-Auth-Runtime.json)

## Phạm vi kiểm thử hồi quy

Backend đạt **399/399** và frontend đạt **171/171**. Build và lint frontend hoàn thành. Bộ Chrome trên dữ liệu QA đạt **13/13 luồng** và **336/336 lượt kiểm tra bố cục**, gồm các trang tài chính, trang quản trị, chủ đề sáng/tối, điều hướng bàn phím và lỗi mạng. Sau bản sửa tải đồng thời, bộ Chrome chạy lại đạt **12/12 luồng**.

[Kết quả kiểm thử Chrome toàn ứng dụng](artifacts/Finance-Retest-P1-Browser.json)

## Kiểm tra tải đồng thời khi xuất giao dịch

Với 10.001 giao dịch và nhiều yêu cầu xuất Excel/CSV đồng thời, Prisma trả `P2028` khi phiên ghi vượt thời hạn mặc định 5 giây. Lỗi tái hiện khi bộ Chrome chạy cùng lúc. Bản sửa bỏ truy vấn đếm và tính tổng khỏi luồng xuất file, đặt thời hạn ghi tài chính 15 giây và trả lỗi tạm thời `503` nếu phiên ghi vẫn hết hạn. Phiên ghi hết hạn không được tự chạy lại.

Sau khi sửa, P2 đạt **13/13**. Bài kiểm tra tải chạy cùng Chrome đã hoàn thành cả ba mức 2, 4 và 6 yêu cầu xuất file đồng thời. Bộ test kiểm tra đủ 10.001 dòng xuất, câu trả lời chatbot trên dữ liệu dài, 12 giao dịch ghi thành công và số dư cuối.

[Kết quả lần tái hiện lỗi](artifacts/Finance-Retest-Load-Concurrent.json) · [Kết quả P2 sau khi sửa](artifacts/Finance-Retest-P2-Verified.json)
