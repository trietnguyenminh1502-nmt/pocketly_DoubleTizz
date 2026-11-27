import React from 'react';
import { Link } from 'react-router-dom';
import { Wallet } from 'lucide-react';

export const AuthSplitLayout = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-background text-primary lg:grid lg:grid-cols-2">
      <section className="hidden min-h-screen flex-col justify-between bg-primary p-10 text-white lg:flex xl:p-14">
        <Link to="/" className="inline-flex w-fit items-center gap-2 text-lg font-semibold text-white" aria-label="Pocketly">
          <Wallet className="h-5 w-5" aria-hidden="true" />
          Pocketly
        </Link>

        <div className="max-w-md space-y-3">
          <h2 className="text-2xl font-semibold leading-snug">
            Quản lý thu chi, ngân sách và mục tiêu tiết kiệm.
          </h2>
          <p className="text-sm leading-6 text-white/75">
            Ghi lại các khoản thu chi và xem số dư các ví của bạn.
          </p>
        </div>

        <p className="text-xs text-white/60">© 2026 Pocketly</p>
      </section>

      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-flex items-center gap-2 text-base font-semibold text-primary lg:hidden">
            <Wallet className="h-5 w-5" aria-hidden="true" />
            Pocketly
          </Link>

          <section className="rounded-control border border-border bg-surface p-6 sm:p-8">
            <header className="mb-6">
              <h1 className="text-2xl font-semibold">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm text-secondary">{subtitle}</p>}
            </header>
            {children}
          </section>
        </div>
      </main>
    </div>
  );
};
