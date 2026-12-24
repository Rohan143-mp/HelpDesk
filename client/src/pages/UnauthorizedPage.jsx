import { Link } from 'react-router-dom';
import { FiShieldOff, FiArrowLeft } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_META } from '../utils/constants.js';

export default function UnauthorizedPage() {
  const { user } = useAuth();
  const homePath = ROLE_META[user?.role]?.home || '/dashboard';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center dark:bg-slate-950">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
        <FiShieldOff className="h-8 w-8" />
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-widest text-rose-600 dark:text-rose-400">
        403 — Access Restricted
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
        You don&apos;t have permission to view this page
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
        Your current account role ({ROLE_META[user?.role]?.label || 'Guest'}) does not allow
        access to this area. Role permissions are enforced on both the client and API server.
      </p>
      <Link
        to={homePath}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 transition-colors"
      >
        <FiArrowLeft className="h-4 w-4" />
        Back to my dashboard
      </Link>
    </div>
  );
}
