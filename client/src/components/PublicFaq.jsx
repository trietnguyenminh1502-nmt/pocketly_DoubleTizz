import { Link } from 'react-router-dom';

const homeQuestions = [
  {
    q: 'Pocketly có mất phí không?',
    a: 'Các tính năng ghi chép giao dịch, ngân sách, báo cáo và chatbot hiện miễn phí.',
  },
  {
    q: 'Chatbot dùng dữ liệu nào?',
    a: 'Chatbot trả lời dựa trên số liệu thu chi trong tài khoản Pocketly của bạn.',
  },
  {
    q: 'Dữ liệu tài chính có được chia sẻ không?',
    a: <>Xem <Link to="/privacy">chính sách bảo mật</Link> để biết Pocketly sử dụng và bảo vệ dữ liệu của bạn như thế nào.</>,
  },
];

const supportQuestions = [
  {
    q: 'Pocketly có miễn phí cho sinh viên không?',
    a: 'Các tính năng hiện tại miễn phí, gồm ghi chép thu chi, báo cáo, ngân sách và trợ lý AI.',
  },
  {
    q: 'Làm thế nào để xuất dữ liệu chi tiêu?',
    a: 'Mở Giao dịch hoặc Báo cáo và chọn định dạng xuất dữ liệu trên trang.',
  },
  {
    q: 'Trợ lý AI sử dụng dữ liệu nào của tôi?',
    a: <>Pocketly sử dụng dữ liệu thu chi làm ngữ cảnh cho câu hỏi của bạn. Xem thêm trong <Link to="/privacy">chính sách bảo mật</Link>.</>,
  },
  {
    q: 'Tôi quên mật khẩu thì phải làm sao?',
    a: <>Nhập email đã đăng ký tại trang <Link to="/forgot-password">Quên mật khẩu</Link> để nhận liên kết đặt lại mật khẩu.</>,
  },
];

export function PublicFaq({ support }) {
  const questions = support ? supportQuestions : homeQuestions;
  return (
    <section id="faq" className="site-width site-section site-split" aria-labelledby="faq-title">
      <h2 id="faq-title">Câu hỏi thường gặp</h2>
      <div className="site-faq">
        {questions.map(({ q, a }) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
