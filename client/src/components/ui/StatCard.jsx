import { Link } from 'react-router-dom';

const TONES = {
  brand:
    'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
  sky: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
  amber:
    'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  emerald:
    'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  slate:
    'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

export default function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'brand',
  to,
}) {
  const content = (
    <div
      className={`group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-200 dark:border-slate-800 dark:bg-slate-900 ${
        to
          ? 'hover:border-brand-300 hover:shadow-md dark:hover:border-brand-500/50 cursor-pointer'
          : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {value}
          </p>
          {subtext && (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {subtext}
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ${
              to ? 'group-hover:scale-105' : ''
            } ${TONES[tone] || TONES.brand}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );

  if (to) {
    return <Link to={to}>{content}</Link>;
  }
  return content;
}
