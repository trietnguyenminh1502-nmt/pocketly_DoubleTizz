import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useToast } from '@/components/ui';
import { PhotoLayout } from '@/layouts/PhotoLayout';
import { AuthField } from './auth/AuthField';
import { supportApi } from '@/api/support';

export const NotFoundPage = () => (
  <PhotoLayout
    step="error"
    defaultScene="bay"
    title="404"
    subtitle="Trang bạn tìm không tồn tại hoặc đã được chuyển sang địa chỉ khác."
    actions={[{ to: '/', label: 'Về trang chủ' }, { to: '/support', label: 'Liên hệ hỗ trợ' }]}
  />
);

export const ForbiddenPage = () => (
  <PhotoLayout
    step="error"
    defaultScene="study"
    title="403"
    subtitle="Bạn cần quyền quản trị viên để truy cập trang này."
    actions={[{ to: '/dashboard', label: 'Về tổng quan' }, { to: '/support', label: 'Liên hệ hỗ trợ' }]}
  />
);

export const LegalPage = ({ type = 'terms' }) => {
  const isTerms = type === 'terms';
  return (
    <>
      <PhotoLayout
        key={type}
        step={type}
        compact
        defaultScene={isTerms ? 'study' : 'bay'}
        title={isTerms ? 'Điều khoản sử dụng Pocketly' : 'Chính sách bảo mật thông tin'}
        subtitle="Cập nhật lần cuối tháng 11/2026"
      />
      <div className="site-width site-section legal-content">
        <nav aria-label="Thông tin Pocketly">
          <NavLink to="/terms">Điều khoản sử dụng</NavLink>
          <NavLink to="/privacy">Chính sách bảo mật</NavLink>
          <Link to="/support">Liên hệ hỗ trợ</Link>
        </nav>
        <article>
          {isTerms ? (
            /* Nội dung Điều khoản sử dụng */
            <div>
              <p>
                Chào mừng bạn đến với <strong>Pocketly</strong> – Ứng dụng quản lý tài chính cá nhân thông minh dành cho sinh viên. Khi đăng ký tài khoản và sử dụng bất kỳ dịch vụ nào của Pocketly, bạn đồng ý tuân thủ các điều khoản và điều kiện được nêu rõ dưới đây.
              </p>

              <section>
                <h2>
                  1. Điều kiện đăng ký và tài khoản người dùng
                </h2>
                <p>
                  Người dùng cần cung cấp thông tin chính xác (email, họ tên) khi tạo tài khoản. Mỗi tài khoản chỉ thuộc quyền sở hữu của một cá nhân duy nhất. Bạn có trách nhiệm tự bảo mật mật khẩu và chịu trách nhiệm với mọi hoạt động diễn ra dưới tài khoản của mình.
                </p>
              </section>

              <section>
                <h2>
                  2. Quyền và trách nhiệm khi sử dụng dịch vụ
                </h2>
                <p>
                  Pocketly cung cấp các công cụ ghi chép giao dịch, phân bổ ví tiền, đặt hạn mức ngân sách và lập mục tiêu tiết kiệm. Bạn cam kết không sử dụng ứng dụng cho các mục đích gian lận, phát tán mã độc hoặc can thiệp trái phép vào hệ thống máy chủ của Pocketly.
                </p>
              </section>

              <section>
                <h2>
                  3. Tính năng Cố vấn Tài chính AI (Pocket Assistant)
                </h2>
                <p>
                  Trợ lý AI của Pocketly sử dụng mô hình ngôn ngữ lớn để phân tích xu hướng chi tiêu và đưa ra lời khuyên tiết kiệm thực tế cho sinh viên. Các phản hồi của AI mang tính chất tham khảo, hỗ trợ nâng cao thói quen chi tiêu và không thay thế cho các lời khuyên tư vấn tài chính hoặc đầu tư chuyên nghiệp.
                </p>
              </section>

              <section>
                <h2>
                  4. Bản quyền và quyền sở hữu trí tuệ
                </h2>
                <p>
                  Toàn bộ giao diện người dùng, mã nguồn, biểu tượng, thiết kế và logo Pocketly thuộc quyền sở hữu trí tuệ của đội ngũ phát triển Pocketly. Bạn không được sao chép, phân phối lại hoặc dịch ngược ứng dụng khi chưa có sự đồng thuận bằng văn bản.
                </p>
              </section>

              <section>
                <h2>
                  5. Tạm ngừng và chấm dứt tài khoản
                </h2>
                <p>
                  Bạn có thể xóa tài khoản của mình bất cứ lúc nào trong trang Hồ sơ cá nhân. Pocketly có quyền tạm khóa hoặc chấm dứt quyền truy cập đối với các tài khoản vi phạm nghiêm trọng các quy định sử dụng hoặc có hành vi phá hoại hệ thống.
                </p>
              </section>
            </div>
          ) : (
            /* Nội dung Chính sách bảo mật thông tin */
            <div>
              <p>
                Tại <strong>Pocketly</strong>, chúng tôi hiểu rằng dữ liệu tài chính là thông tin cực kỳ nhạy cảm và quan trọng. Chính sách này mô tả cách chúng tôi thu thập, sử dụng và cam kết bảo vệ dữ liệu cá nhân của bạn khi sử dụng ứng dụng.
              </p>

              <section>
                <h2>
                  1. Dữ liệu chúng tôi thu thập
                </h2>
                <p>
                  Để phục vụ việc quản lý chi tiêu, Pocketly chỉ thu thập những dữ liệu cần thiết do bạn chủ động cung cấp, bao gồm: thông tin tài khoản (họ tên, email, ảnh đại diện), dữ liệu tài chính (danh sách ví, các khoản thu/chi, số tiền, ngày giao dịch, danh mục chi tiêu, ngân sách và mục tiêu tiết kiệm).
                </p>
              </section>

              <section>
                <h2>
                  2. Mục đích sử dụng dữ liệu
                </h2>
                <p>
                  Dữ liệu của bạn được sử dụng duy nhất cho các mục đích: tổng hợp báo cáo trực quan, tính toán số dư thực tế, gửi cảnh báo khi chi tiêu sắp chạm hạn mức ngân sách và cung cấp ngữ cảnh tài chính để AI Chatbot đưa ra lời khuyên cá nhân hóa chính xác cho bạn.
                </p>
              </section>

              <section>
                <h2>
                  3. Cam kết KHÔNG chia sẻ hoặc bán dữ liệu
                </h2>
                <p>
                  Toàn bộ dữ liệu tài chính của bạn là tài sản riêng của bạn. Pocketly <strong>tuyệt đối không bán, không cho thuê, không thương mại hóa</strong> và không chia sẻ hồ sơ tài chính của bạn cho bất kỳ đối tác quảng cáo hay bên thứ ba nào.
                </p>
              </section>

              <section>
                <h2>
                  4. Bảo mật dữ liệu với Trí tuệ nhân tạo (AI Chatbot)
                </h2>
                <p>
                  Khi bạn trò chuyện với Pocket Assistant, dữ liệu chi tiêu tháng chỉ được trích xuất tạm thời ở phía server để xây dựng ngữ cảnh trả lời phiên hỏi đáp của bạn. Dữ liệu cá nhân của bạn không được lưu lại để huấn luyện các mô hình AI công cộng.
                </p>
              </section>

              <section>
                <h2>
                  5. Quyền kiểm soát và xóa dữ liệu của bạn
                </h2>
                <p>
                  Bạn nắm toàn quyền kiểm soát dữ liệu: có thể xem lại, chỉnh sửa hoặc xuất báo cáo ra file Excel/CSV bất cứ lúc nào. Khi bạn thực hiện thao tác "Xóa tài khoản" trong phần Cài đặt, toàn bộ thông tin cá nhân và lịch sử giao dịch của bạn sẽ được xóa vĩnh viễn khỏi cơ sở dữ liệu hệ thống.
                </p>
              </section>
            </div>
          )}
        </article>
      </div>
    </>
  );
};

export const ContactSupportPage = () => {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    topic: 'general',
    message: ''
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.fullName.trim() || !formData.email.trim() || !formData.message.trim()) {
      addToast({ message: 'Vui lòng điền đủ thông tin.', type: 'error' });
      return;
    }

    try {
      setLoading(true);
      await supportApi.createTicket(formData);
      setSubmitted(true);
      addToast({
        message: 'Đã gửi yêu cầu. Chúng tôi sẽ phản hồi qua email trong vòng 24 giờ.',
        type: 'success'
      });
      setFormData({ fullName: '', email: '', topic: 'general', message: '' });
    } catch (error) {
      addToast({
        message: error?.response?.data?.message || error.message || 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PhotoLayout
        step="support"
        defaultScene="friends"
        title={submitted ? 'Đã nhận yêu cầu' : 'Liên hệ hỗ trợ'}
        subtitle={submitted
          ? 'Pocketly sẽ phản hồi qua địa chỉ email bạn đã cung cấp.'
          : 'Gửi câu hỏi hoặc báo sự cố khi sử dụng Pocketly.'}
        sectionLinks={
          <>
            <a href="#contact">Thông tin liên hệ</a>
            <a href="#faq">Câu hỏi thường gặp</a>
          </>
        }
      >
        {submitted ? (
          <div className="auth-actions">
            <button type="button" onClick={() => setSubmitted(false)}>Gửi yêu cầu khác</button>
            <Link to="/">Trang chủ</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} aria-busy={loading}>
            <AuthField
              label="Họ và tên"
              id="support-name"
              maxLength={100}
              name="fullName"
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              value={formData.fullName}
              onChange={e => setFormData({ ...formData, fullName: e.target.value })}
            />
            <AuthField
              label="Địa chỉ email"
              id="support-email"
              maxLength={254}
              type="email"
              name="email"
              autoComplete="email"
              placeholder="ban@example.com"
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
            />
            <label className="auth-field">
              Chủ đề
              <select
                name="topic"
                value={formData.topic}
                onChange={e => setFormData({ ...formData, topic: e.target.value })}
              >
                <option value="general">Hỏi đáp chung</option>
                <option value="account">Tài khoản và đăng nhập</option>
                <option value="transaction">Giao dịch, ví tiền và báo cáo</option>
                <option value="ai">Trợ lý AI</option>
                <option value="feedback">Góp ý cho Pocketly</option>
                <option value="other">Vấn đề khác</option>
              </select>
            </label>
            <label className="auth-field">
              Nội dung
              <textarea
                name="message"
                maxLength={5000}
                rows={3}
                placeholder="Bạn cần hỗ trợ điều gì?"
                value={formData.message}
                onChange={e => setFormData({ ...formData, message: e.target.value })}
                required
              />
            </label>
            <div className="auth-actions">
              <button type="submit" disabled={loading}>{loading ? 'Đang gửi…' : 'Gửi yêu cầu hỗ trợ'}</button>
            </div>
          </form>
        )}
      </PhotoLayout>

      <section id="contact" className="site-width site-section site-split" aria-labelledby="contact-title">
        <div>
          <h2 id="contact-title">Thông tin liên hệ</h2>
          <p>Sau khi đăng nhập, bạn cũng có thể hỏi <Link to="/chat">trợ lý tài chính</Link> về ví, ngân sách hoặc giao dịch.</p>
        </div>
        <address className="contact-list">
          <div>
            <a href="mailto:tvocabs1502@gmail.com">tvocabs1502@gmail.com</a>
            <p>Phản hồi qua email trong vòng 24 giờ</p>
          </div>
          <div>
            <a href="tel:0385814985">038 5814 985</a>
            <p>Thứ Hai đến thứ Bảy, 8:00 – 18:00</p>
          </div>
          <div>
            <h3>Địa chỉ nghiên cứu và phát triển</h3>
            <p>Trường Đại học Công nghệ Kỹ thuật TP.HCM, số 1 Võ Văn Ngân, Thành phố Thủ Đức</p>
          </div>
        </address>
      </section>
    </>
  );
};
