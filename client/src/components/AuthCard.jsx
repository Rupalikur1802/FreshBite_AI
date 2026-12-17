import { Leaf } from 'lucide-react';

export default function AuthCard({ title, subtitle, children, footer }) {
  return (
    <section className="mx-auto max-w-md">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <Leaf className="mx-auto h-8 w-8 text-brand-600" />
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {children}
      </div>
      {footer && <div className="mt-4 text-center text-sm text-slate-600">{footer}</div>}
    </section>
  );
}
