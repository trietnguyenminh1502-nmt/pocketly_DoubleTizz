import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Money } from '@/components/ui';
import { PhotoLayout } from '@/layouts/PhotoLayout';
import { formatPercent } from '../../../shared/formatters.js';
import friends from '@/assets/login/friends-960.webp';
import study from '@/assets/login/study-960.webp';
import studyWide from '@/assets/login/study-2048.webp';
import bay from '@/assets/login/bay-960.webp';

const features = [
  { title: 'Ghi chép giao dịch', photo: friends, text: 'Từ bữa trưa cùng bạn bè đến tiền thuê nhà, ghi lại từng khoản theo ví và danh mục.' },
  { title: 'Theo dõi ngân sách', photo: study, text: 'Đặt hạn mức cho từng tháng và kiểm tra số tiền bạn còn có thể chi.' },
  { title: 'Xem báo cáo thu chi', photo: bay, text: 'So sánh chi tiêu giữa các tháng để biết bạn có thể dành bao nhiêu cho chuyến đi tới.' },
];

function ReportSample() {
  const income = 4500000;
  const expenses = 2150000;
  const savings = income - expenses;

  return (
    <section aria-label="Ví dụ báo cáo tài chính" className="sample-report">
      <p className="report-caption">Báo cáo mẫu</p>
      <h3>Tổng số dư khả dụng</h3>
      <Money amount={12450000} />
      <p><strong>+{formatPercent(12)}</strong> so với tháng trước</p>
      <dl>
        <div>
          <dt>Thu nhập tháng</dt>
          <dd><Money amount={income} type="income" showSign /></dd>
        </div>
        <div className="report-expenses">
          <dt>Chi tiêu tháng</dt>
          <dd><Money amount={expenses} type="expense" showSign /></dd>
        </div>
        <div className="report-savings">
          <dt>Tiết kiệm ròng</dt>
          <dd><Money amount={savings} /></dd>
        </div>
      </dl>
      <div className="report-allocation" aria-hidden="true">
        <span className="report-expenses" style={{ flexGrow: expenses }} />
        <span className="report-savings" style={{ flexGrow: savings }} />
      </div>
    </section>
  );
}

export const LandingPage = () => (
  <>
    <PhotoLayout
      step="home"
      defaultScene="portrait"
      title="Tháng này, bạn còn dư bao nhiêu?"
      subtitle="Ghi lại thu chi, đặt ngân sách và theo dõi số dư từng ví cùng Pocketly."
      actions={[{ to: '/register', label: 'Tạo tài khoản' }, { to: '/login', label: 'Đăng nhập' }]}
      sectionLinks={
        <>
          <Link to="/#features">Tính năng</Link>
          <a href="#how-it-works">Cách hoạt động</a>
          <a href="#faq">Hỏi đáp</a>
        </>
      }
    />
    <section id="features" className="site-width site-section" aria-labelledby="features-title" tabIndex={-1}>
      <h2 id="features-title">Công cụ quản lý tiền</h2>
      <div className="feature-photos">
        {features.map(({ title, photo, text }) => (
          <article key={title}>
            <img src={photo} alt="" loading="lazy" width="960" height="540" />
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
      <p className="all-features">
        <Link to="/features">Xem tất cả tính năng <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </p>
    </section>

    <section id="how-it-works" className="setup-photo" aria-labelledby="setup-title">
      <img
        className="setup-backdrop"
        alt=""
        src={studyWide}
        srcSet={`${study} 960w, ${studyWide} 2048w`}
        sizes="100vw"
        loading="lazy"
      />
      <div className="site-width site-section setup-content">
        <div>
          <h2 id="setup-title">Bắt đầu với Pocketly</h2>
          <ol className="setup-steps">
            <li><h3>Tạo tài khoản</h3><p>Đăng ký bằng email và nhập mã xác nhận.</p></li>
            <li><h3>Thêm ví và giao dịch</h3><p>Nhập số dư ban đầu rồi ghi lại các khoản thu, chi.</p></li>
            <li><h3>Đặt ngân sách</h3><p>Chọn hạn mức và xem báo cáo cuối tháng.</p></li>
          </ol>
          <Link className="site-cta" to="/register" state={{ scene: 'study' }}>Đăng ký miễn phí</Link>
        </div>
        <ReportSample />
      </div>
    </section>
  </>
);
