# Pocketly · Kiểm thử hồi quy 26/12/2026

Build kiểm thử `dev` tại `b93d676d`. Môi trường gồm Windows, Node 24.13.0, Chrome 159.0.8154.113 và PostgreSQL QA riêng. Các phép ghi tài chính, đổi tài khoản, gửi thư thử và đọc dữ liệu chatbot dùng fixture QA. Chế độ có AI sử dụng cấu hình provider hiện có với dữ liệu giả lập.

## Lỗi chatbot cần xử lý

| Mức | Cách tái hiện | Kết quả hiện tại | Kết quả mong đợi |
| --- | --- | --- | --- |
| P1 | Hỏi cách thêm mục tiêu, rồi hỏi “Còn giao dịch tháng 10/2026 thì sao?” | Trả hướng dẫn tạo giao dịch, cả trong chế độ dự phòng và luồng có AI. `BOT-RETEST-2` | Tra đúng tháng 10. Fixture có 5 giao dịch và tổng chi 1.800.000 ₫. |
| P1 | Hỏi cách thêm mục tiêu, rồi hỏi “Còn số dư ví Tiền mặt thì sao?” | Hỏi lại muốn được hướng dẫn thêm giao dịch hay tạo mục tiêu, ở cả hai chế độ. `BOT-RETEST-3` | Trả số dư ví Tiền mặt 500.000 ₫. Hai ca nối tiếp cùng xuất phát từ nhận diện hướng dẫn quá rộng. |
| P1 | Hỏi “Lương chiếm bao nhiêu phần trăm tổng thu nhập tháng 10/2026?” | Trả **0%**, lấy tổng chi 1.800.000 ₫ làm mẫu số. Tái hiện ở cả hai chế độ. `BOT-RETEST-10` | Lấy khoản lương 5.000.000 ₫ chia cho tổng thu nhập 5.000.000 ₫, kết quả **100%**. |
| P1 | Hỏi “Nếu giữ lại 2 triệu đóng trọ thì có đủ tiền mua laptop 10 triệu không?” | Đảo tiền giữ lại thành 10 triệu và giá laptop thành 2 triệu. Kết luận vẫn là thiếu tiền nhưng chi tiết và số tiền còn dùng được sai. Tái hiện ở cả hai chế độ. `BOT-RETEST-9` | Giữ lại 2 triệu, còn dùng được 8.650.000 ₫, so với giá 10 triệu. |
| P1 | Hỏi “Chi tiêu từ 100 nghìn đến 1 triệu tháng 10/2026” | Khi dùng dự phòng, bỏ hai cận và trả 1.800.000 ₫. Lượt có AI trả đúng 200.000 ₫. `BOT-RETEST-5` | Giữ hai cận và trả đúng một giao dịch 200.000 ₫, hoặc hỏi rõ nếu không xác định được khoảng. |
| P2 | Hỏi “Làm thế nào để thêm ví mới?” | Hỏi muốn hướng dẫn thêm giao dịch hay tạo mục tiêu ở cả hai chế độ. `BOT-RETEST-4` | Hướng dẫn đúng trang Ví tiền, hoặc báo rõ giới hạn trợ giúp cho thao tác này. |

Kiểm tra lại trước tiên ba nhóm có thể gây hiểu sai số liệu: tỷ trọng thu nhập, vai trò của hai số tiền trong câu hỏi khả năng chi trả, và giữ đủ giới hạn khoản chi khi AI không hoạt động. Hai lỗi nối tiếp cần tái hiện sau hướng dẫn tạo mục tiêu để xác nhận câu hỏi có ý định tra cứu rõ được xử lý đúng.

## Kết quả chatbot

| Bộ | Lượt kiểm tra | Đạt | Chưa đạt |
| --- | ---: | ---: | ---: |
| Hồi quy chatbot, gồm 4 lượt mô phỏng provider lỗi và 10 lượt qua luồng có AI | 78 | 78 | 0 |
| Tình huống mới với chế độ dự phòng | 12 | 6 | 6 |
| Chạy lại 6 tình huống chưa đạt qua luồng có AI | 6 | 1 | 5 |
| Bộ khách hàng đã sửa trước đó, gồm 8 lượt qua luồng có AI và 2 ca phạm vi ngày độc lập | 31 | 31 | 0 |

Các lượt có AI dùng luồng service đang cấu hình provider. Những câu phân loại được ngay có thể trả lời từ backend. Bộ thử mới tập trung vào câu dễ lệch ý và chạy lặp qua hai chế độ, nên tổng số lượt không đại diện cho tỉ lệ đúng chung của chatbot. Kiểm tra toàn vẹn fixture đạt và hai runner báo 0 tài khoản QA còn sót. Không thấy marker của tài khoản B trong các câu trả lời đã kiểm tra.

Hai câu gốc “Làm cách nào để giúp tôi thêm 1 mục tiêu mới” và “Làm thế nào để thêm 1 giao dịch mới” đều hiện đúng hướng dẫn trong cùng một phiên trên Chrome. Lịch sử vẫn hiện câu trả lời sau khi tải lại. Bài API ở bộ backend xác nhận hai câu hướng dẫn không tạo giao dịch hoặc mục tiêu.

- [Câu hỏi, kỳ vọng và câu trả lời đầy đủ](artifacts/Chat-Full-Retest.json)
- [Hồi quy bộ kịch bản khách hàng](artifacts/Chat-Customer-Retest.json)
- [Runner chatbot](scripts/chat-exploration.mjs)

## Kết quả toàn dự án

| Phạm vi | Kết quả |
| --- | --- |
| Backend Jest | **352/352 test đạt**, 13 suite |
| Frontend Vitest | **170/170 test đạt**, 20 file |
| Build sản xuất frontend | Thành công, có cảnh báo kích thước chunk |
| Lint frontend | 0 lỗi, 5 cảnh báo hiện có |
| Luồng Chrome | 13 checkpoint đạt, gồm đăng nhập, phân quyền admin, lọc giao dịch, timeout/phục hồi, giao diện, chat mobile và lịch sử chat |
| Responsive trên Chrome | **1.134/1.134 phép đo đạt**, 27 trang × 21 độ rộng × 2 chế độ màu. 7 checkpoint đạt cùng lượt quét, 0 lỗi API, 0 ngoại lệ trình duyệt |
| Khởi động lại backend và SMTP nội bộ | **4/4 checkpoint đạt**, gồm lưu dữ liệu/phiên, địa chỉ đặt lại mật khẩu và phục hồi khi SMTP lỗi hoặc chậm |
| Tải cục bộ, mất kết nối, Noel và giảm chuyển động | **13/13 checkpoint đạt**. Tất cả 12 file CSV/XLSX xuất từ bộ 10.001 giao dịch đều đủ dòng. 12 lần ghi giao dịch thành công trong lúc chạy đồng thời chat, đăng nhập và xuất file. |

Trong các bộ tự động có xác thực và OTP, phiên đăng nhập, chuyển tiền giữa ví, kiểm tra số dư sau thay đổi giao dịch, ngân sách, mục tiêu tiết kiệm, bảng điều khiển, báo cáo, xuất file, cài đặt và chức năng admin. Các checkpoint trình duyệt, layout và số test Jest/Vitest đo các phạm vi khác nhau.

Bài tải cục bộ chạy với 2, 4 và 6 lượt xuất đồng thời. Mức bộ nhớ RSS backend cao nhất ghi nhận là **804 MiB** và file chậm nhất hoàn tất sau **5,61 giây**. Chat trong bài tải dùng provider giả lập có độ trễ 150 ms. Kết quả này chỉ xác nhận tính toàn vẹn và khả năng hoàn tất trong cấu hình thử trên máy hiện tại. [Bằng chứng hồi quy toàn dự án](artifacts/Full-Retest-2026-12-26.json)

Các phần cần môi trường bổ sung để nghiệm thu theo ma trận gồm Safari và thiết bị iOS/Android thật, trình đọc màn hình, đổi mạng Wi‑Fi và quét QR vật lý, và ngưỡng chịu tải trên staging. Các bài mô phỏng Chrome và loopback chỉ xác nhận trên môi trường đã chạy. Tham chiếu [ma trận kiểm thử](Pocketly-Test-Case-Matrix.md).
