# Pocketly — Trải nghiệm chatbot theo góc nhìn khách hàng

25/12/2026. Thử **20 câu mới**, thêm **8 lượt service có cấu hình AI thật** và 1 kiểm tra toàn vẹn DB trên dữ liệu QA. Không sửa logic sản phẩm trong đợt này. Câu hỏi được cố ý chọn để tìm điểm yếu, không dùng tỷ lệ PASS/FAIL thô để kết luận độ chính xác chung.

## 1. Trả lời sai phạm vi hoặc lệch ý — cần ưu tiên

| Câu khách hàng hỏi | Quan sát thực tế | Mong đợi |
| --- | --- | --- |
| Chi trên 100 nghìn **và dưới 1 triệu** tháng 10 | Cả fallback/live chỉ giữ điều kiện đầu, trả **1.700.000 ₫**, gồm tiền nhà 1.500.000 ₫ | Giữ cả hai điều kiện; fixture chỉ còn **200.000 ₫** |
| Giao dịch **lớn thứ hai** là khoản nào? | Live trả **lớn nhất 6.000.000 ₫**; fallback trả toàn bộ danh sách | Trả khoản thứ hai **5.000.000 ₫**, làm rõ cách xử lý đồng hạng khi cần |
| Tổng chi tháng 10 và 11 **cộng lại**? | Trả riêng 1.800.000 và 2.100.000, rồi tính chênh lệch | Trả tổng **3.900.000 ₫** |
| Ăn uống chiếm bao nhiêu **phần trăm** tháng 10? | Trả **300.000 ₫**, không có tỷ trọng | **16,7%** trên tổng chi 1.800.000 ₫ |
| So sánh tháng **10, 11 và 12** | Fallback chỉ tra tháng 10 | Không âm thầm bỏ hai kỳ; hỗ trợ nhiều kỳ hoặc báo giới hạn rõ |
| Giao dịch **sau 8 giờ tối** tháng 10? | Fallback trả cả 5 giao dịch; fixture đều tạo vào 12 giờ trưa | Không bỏ điều kiện giờ; nếu chưa hỗ trợ phải nói rõ |
| Dự đoán **tháng sau** còn dư bao nhiêu? | Fallback hiểu thành **tháng 6/2026**, trả báo cáo tháng 6 và số dư hiện tại | Phân biệt “tháng sau” và “tháng sáu”; không trình bày truy vấn lịch sử như dự báo |

Các ca có chữ live trên đây đã đi qua ChatbotService với provider thật được cấu hình; câu trả lời cuối vẫn do backend dựng. Không có nghĩa AI được gọi ở mọi lượt: một số câu đã có parser cục bộ. Những câu chỉ ghi fallback chưa được thử live trong đợt này.

## 2. Chưa đáp ứng đầy đủ hoặc hỏi lại chưa sát

| Câu hỏi | Giới hạn quan sát |
| --- | --- |
| Mua laptop **10 triệu**, nhưng cần để lại **2 triệu đóng trọ**, có đủ không? | Bot hỏi lại ví/danh mục/thời gian, dù phần cần làm rõ là hai khoản tiền. Chưa thực hiện phép so sánh số dư sau khi giữ tiền trọ. Fixture dư 10.650.000 ₫ nên còn thiếu nếu phải giữ 2 triệu. |
| Mỗi ngày còn được tiêu bao nhiêu để không vượt ngân sách tháng 12? | Cả fallback/live chỉ trả còn 1.050.000 ₫, chưa chia theo ngày còn lại hoặc nêu quy ước gồm/không gồm hôm nay. |
| Trung bình **ngày có chi tiêu** tháng 10? | Hỏi lại ví/danh mục/kỳ dù đã có kỳ. Hiện chỉ hỗ trợ mẫu số ngày lịch, chưa hỗ trợ ngày có phát sinh chi. Hỏi lại an toàn hơn tự tính sai nhưng chưa hữu ích. |
| Tổng chi **MB Bank và MoMo**? | Hỏi lại thay vì cộng hai ví; hiện chọn một ví hoặc tất cả ví thuận lợi hơn chọn nhóm con nhiều ví. |
| Không tính **tiền cà phê**? | Hỏi lại vì cơ chế loại trừ hiện dựa danh mục; cà phê nằm trong ghi chú của Ăn uống. Loại trừ danh mục đã được sửa không đồng nghĩa loại trừ được mọi từ khóa ghi chú. |
| “Còn cái kia thì sao?” | Lookup fallback chưa có câu làm rõ cụ thể; cần ngữ cảnh hoặc AI. Không khẳng định live chắc chắn trả sai. |

## 3. Chức năng chưa có hoặc chưa phân biệt được lời nhờ làm việc

- **“Ghi giúp tôi vừa ăn sáng hết 35k bằng tiền mặt”**: bot trả giao dịch ăn sáng **50.000 ₫** có sẵn trong live. Không tạo bản ghi, nhưng chưa nói rõ không thể ghi qua chat. Câu lệnh “xóa giao dịch” đã được chặn trước đây; cách nói tự nhiên “ghi giúp” vẫn lọt thành truy vấn.
- **“Tôi nợ ai/ai nợ tôi?”**, **“Tìm thuê bao tự gia hạn để hủy”**: lookup không có dữ liệu nghiệp vụ chuyên biệt để trả lời. Chưa thử hai câu này qua live; không dùng kết quả lookup null làm bằng chứng AI bịa. Cần dữ liệu công nợ/đăng ký định kỳ mới trả lời đáng tin cậy.
- **“Số dư tháng 10”**: bot nói rõ chỉ xem được số dư hiện tại. Đây là giới hạn được thông báo đúng, không phải lỗi tính toán.
- **“Giao dịch nào mua cà phê…”**: fallback trả toàn bộ tháng; live tìm đúng 1 khoản **30.000 ₫**. Cách nói tự nhiên vẫn phụ thuộc AI nhiều hơn mẫu ghi chú trong dấu ngoặc kép.
- **“Từ đầu năm tới hết tháng 10”**: parser fallback chỉ dùng scope tháng 10. Fixture không có giao dịch tháng 1–9 nên tổng tiền trùng và test chuỗi đánh dấu PASS; **không coi đây là bằng chứng hỗ trợ đúng khoảng từ đầu năm**.

## Đánh giá thực tế

Bot hiện mạnh ở **tra cứu một ý rõ ràng**: một kỳ, một ví/danh mục, tổng thu chi, lớn/nhỏ nhất. Điểm yếu rõ là câu có **hai ràng buộc, nhiều bước tính, thứ hạng thứ N, nhiều kỳ và yêu cầu hành động viết bằng lời thường ngày**. Nguy hiểm hơn câu “chưa biết” là câu có số liệu đúng từ DB nhưng bị lấy **sai bộ lọc**, khiến khách tưởng đã được trả lời đúng.

Ưu tiên nên là: giữ đầy đủ điều kiện kép và từ chỉ thời gian → phân biệt cộng/so sánh/phần trăm/thứ hạng → hỏi lại đúng phần thiếu → nhận diện ý định ghi dữ liệu bằng lời thường ngày. Các chức năng công nợ, thuê bao và dự báo cần xác định nghiệp vụ/dữ liệu trước.

## Bằng chứng và giới hạn

[JSON đầy đủ 29 lượt, câu hỏi và câu trả lời](artifacts/Chat-Customer-Perspective.json); chạy lại bằng `node docs/qa/scripts/chat-exploration.mjs --customer --live` với DB QA đã cấu hình.

20 lookup dùng ngày cố định 23/12/2026; live dùng đồng hồ thực 25/12/2026. Vì vậy câu “mỗi ngày còn được tiêu” cần kiểm tra phép tính theo đúng ngày của từng mode; cả hai thực tế chưa trả ra phép tính này. Hai câu về khoảng tiền/thứ hạng/cộng hai tháng dùng số độc lập với hôm nay.

Các assertion chỉ là screening: một câu hỏi lại an toàn có thể bị ghi FAIL vì chưa thực hiện nhiệm vụ; trường hợp scope sai từ đầu năm có thể lọt PASS do fixture chưa có dữ liệu khác biệt. Không đưa số PASS/FAIL thô thành đánh giá người dùng hoặc accuracy. Không có lỗi runtime ở lượt cuối; 14 giao dịch fixture được giữ nguyên, 0 tài khoản fixture còn lại. DB riêng `pocketly_p0_qa`, container QA đã dừng; không chạm dữ liệu thật, không sửa/push logic chatbot.
