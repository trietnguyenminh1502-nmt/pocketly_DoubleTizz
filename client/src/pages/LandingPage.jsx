import React from 'react';
import { Link } from 'react-router-dom';
import { Button, Money } from '@/components/ui';
import { formatPercent } from '../../../shared/formatters.js';
import { ArrowRight, BarChart3, PiggyBank, Wallet } from 'lucide-react';

export const LandingPage = () => {
  const faqs = [
    {
      q: 'Pocketly có mất phí không?',
      a: 'Các tính năng ghi chép giao dịch, ngân sách, báo cáo và chatbot hiện miễn phí.'
    },
    {
      q: 'Chatbot dùng dữ liệu nào?',
      a: 'Chatbot trả lời dựa trên số liệu thu chi trong tài khoản Pocketly của bạn.'
    },
    {
      q: 'Dữ liệu tài chính có được chia sẻ không?',
      a: 'Thông tin tài khoản được lưu trên hệ thống Pocketly và không chia sẻ cho bên thứ ba.'
    }
  ];

  return (
    <div className="space-y-16 py-10 md:py-14">
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 md:grid-cols-2 md:px-6">
        <div className="space-y-5">
          <h1 className="max-w-xl text-3xl font-semibold leading-tight text-primary sm:text-4xl">
            Quản lý tiền cá nhân, bắt đầu từ từng khoản thu chi.
          </h1>
          <p className="max-w-xl text-base leading-7 text-secondary">
            Ghi lại chi tiêu, đặt ngân sách theo tháng và theo dõi số dư các ví trong một nơi.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/register">
              <Button variant="primary" size="md" icon={ArrowRight}>Tạo tài khoản</Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" size="md">Đăng nhập</Button>
            </Link>
          </div>
        </div>

        <section aria-label="Ví dụ báo cáo tài chính" className="rounded-control border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="text-sm text-secondary">Tổng số dư khả dụng</p>
              <Money amount={12450000} type="neutral" className="mt-1 text-2xl font-semibold" />
            </div>
            <p className="text-sm text-secondary">+{formatPercent(12)} so với tháng trước</p>
          </div>

          <dl className="mt-4 divide-y divide-border">
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-sm text-secondary">Thu nhập tháng</dt>
              <dd><Money amount={4500000} type="income" showSign className="font-medium" /></dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-sm text-secondary">Chi tiêu tháng</dt>
              <dd><Money amount={2150000} type="expense" showSign className="font-medium" /></dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-sm text-secondary">Tiết kiệm ròng</dt>
              <dd><Money amount={2350000} type="neutral" className="font-medium" /></dd>
            </div>
          </dl>
        </section>
      </section>

      <section id="features" className="mx-auto max-w-6xl space-y-5 px-4 md:px-6">
        <h2 className="text-2xl font-semibold">Các công cụ quản lý tiền</h2>
        <div className="grid gap-5 border-y border-border py-5 md:grid-cols-3 md:divide-x md:divide-border">
          <article className="space-y-2 md:pr-5">
            <Wallet className="h-5 w-5 text-secondary" aria-hidden="true" />
            <h3 className="text-base font-semibold">Ghi chép giao dịch</h3>
            <p className="text-sm leading-6 text-secondary">
              Thêm khoản thu hoặc chi và chọn ví liên quan.
            </p>
          </article>
          <article className="space-y-2 md:px-5">
            <PiggyBank className="h-5 w-5 text-secondary" aria-hidden="true" />
            <h3 className="text-base font-semibold">Theo dõi ngân sách</h3>
            <p className="text-sm leading-6 text-secondary">
              Đặt hạn mức theo tháng và xem phần đã sử dụng.
            </p>
          </article>
          <article className="space-y-2 md:pl-5">
            <BarChart3 className="h-5 w-5 text-secondary" aria-hidden="true" />
            <h3 className="text-base font-semibold">Xem báo cáo</h3>
            <p className="text-sm leading-6 text-secondary">
              So sánh thu chi theo tháng và theo danh mục.
            </p>
          </article>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl space-y-5 px-4 md:px-6">
        <h2 className="text-2xl font-semibold">Bắt đầu sử dụng</h2>
        <ol className="grid gap-5 border-y border-border py-5 sm:grid-cols-3 sm:divide-x sm:divide-border">
          <li className="space-y-2 sm:pr-5">
            <span className="text-sm font-medium text-secondary">01</span>
            <h3 className="text-base font-semibold">Tạo tài khoản</h3>
            <p className="text-sm leading-6 text-secondary">Đăng ký bằng địa chỉ email của bạn.</p>
          </li>
          <li className="space-y-2 sm:px-5">
            <span className="text-sm font-medium text-secondary">02</span>
            <h3 className="text-base font-semibold">Thêm ví và giao dịch</h3>
            <p className="text-sm leading-6 text-secondary">Nhập số dư ban đầu và ghi lại các khoản phát sinh.</p>
          </li>
          <li className="space-y-2 sm:pl-5">
            <span className="text-sm font-medium text-secondary">03</span>
            <h3 className="text-base font-semibold">Theo dõi ngân sách</h3>
            <p className="text-sm leading-6 text-secondary">Đặt hạn mức và xem báo cáo thu chi.</p>
          </li>
        </ol>
      </section>

      <section id="faq" className="mx-auto max-w-4xl space-y-5 px-4 md:px-6">
        <h2 className="text-2xl font-semibold">Câu hỏi thường gặp</h2>
        <div className="divide-y divide-border border-y border-border">
          {faqs.map((faq) => (
            <article key={faq.q} className="py-4">
              <h3 className="text-base font-medium">{faq.q}</h3>
              <p className="mt-1 text-sm leading-6 text-secondary">{faq.a}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
