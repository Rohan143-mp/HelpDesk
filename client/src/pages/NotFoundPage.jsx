import { Link } from 'react-router-dom';
import { FiCompass, FiArrowLeft } from 'react-icons/fi';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center dark:bg-slate-950">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
        <FiCompass className="h-8 w-8" />
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
        404 — Not Found
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500 dark:text-slate-400">
        The link may be outdated or the page may have been moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 transition-colors"
      >
        <FiArrowLeft className="h-4 w-4" />
        Go home
      </Link>
    </div>
  );
}
