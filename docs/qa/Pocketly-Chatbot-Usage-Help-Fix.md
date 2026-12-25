# Pocketly — Đồng bộ hướng dẫn thêm giao dịch và mục tiêu

Đã sửa trường hợp người dùng hỏi liên tiếp:

1. “Làm cách nào để giúp tôi thêm 1 mục tiêu mới”.
2. “Làm thế nào để thêm 1 giao dịch mới”.

Trước sửa, hướng dẫn phụ thuộc suy luận AI; câu giao dịch có thể đi vào tra cứu dữ liệu rồi trả thiếu thông tin. Câu hỏi cách thao tác cần được phân biệt với yêu cầu thực sự tạo bản ghi.

## Thay đổi

- [chatUsageHelp.js](../../server/src/services/chatUsageHelp.js) nhận diện câu hỏi hướng dẫn thêm giao dịch/mục tiêu, cung cấp nội dung theo form thật mà không cần AI.
- [chatQuery.service.js](../../server/src/services/chatQuery.service.js) xử lý hướng dẫn trước phân loại truy vấn và từ chối ghi dữ liệu.
- Giao dịch: **Giao dịch → Thêm giao dịch → Chi tiêu/Thu nhập → số tiền, danh mục, ví thanh toán, ngày → Tạo giao dịch**; ghi chú tùy chọn. Nếu thiếu ví/danh mục, tạo ở trang tương ứng trước.
- Mục tiêu: **Tiết kiệm → Tạo mục tiêu → tên, số tiền mục tiêu → Tạo mục tiêu**; số tiền đã có và hạn chót tùy chọn. Không nói có trang “Mục tiêu” hoặc nút “Lưu” chung khi form thực dùng tên khác.
- Hỗ trợ một số cách hỏi tiếng Việt không dấu/tiếng Anh và câu nối tiếp “Còn giao dịch thì sao?” sau hướng dẫn tạo mục tiêu. Yêu cầu ghi trực tiếp vẫn được thông báo là không thể thực hiện qua chat.

## Kiểm thử

**352/352 test backend đạt, 13 suite** trên DB riêng `pocketly_p0_qa`, timeout 30 giây. Trong đó [chatUsageHelp.test.js](../../server/tests/chatUsageHelp.test.js) có **14 test mới**: 5 cách hỏi thêm giao dịch, hướng dẫn mục tiêu đúng nhãn, follow-up, 2 câu tiếng Anh, 3 yêu cầu ghi, giữ nguyên ý định tra cứu và bài service + DB.

Bài service tái hiện đúng chuỗi hai câu trong cùng phiên, ép cả Gemini/Groq lỗi: hai câu đều được hướng dẫn đúng, không gọi provider, lưu đủ 4 tin nhắn và vẫn có **0 giao dịch/0 mục tiêu**. Tài khoản QA tự tạo được dọn trong finally. Hướng dẫn không tự tạo bản ghi.

[Bằng chứng 352 test](artifacts/Chat-Usage-Server.json). ESLint và syntax check các file mới/sửa đạt. Không sửa UI/CRUD/payload hoặc số dư, nên không chạy lại build frontend. Đây là hướng dẫn theo các mẫu nhận diện đã thử, chưa tuyên bố bao phủ mọi câu hỏi hướng dẫn tính năng.

Đã nạp API mới trên localhost để người dùng hỏi lại ngay. Database QA đã dừng, dữ liệu thật giữ nguyên. Chưa commit/push.
