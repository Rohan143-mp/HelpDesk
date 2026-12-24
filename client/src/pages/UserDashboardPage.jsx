import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FiInbox,
  FiClock,
  FiLoader,
  FiCheckCircle,
  FiPlusCircle,
  FiArrowRight,
} from 'react-icons/fi';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatRelativeTime } from '../utils/format.js';
import StatCard from '../components/ui/StatCard.jsx';
import {
  StatusBadge,
  PriorityBadge,
  CategoryBadge,
} from '../components/ui/Badges.jsx';
import {
  DashboardSkeleton,
  EmptyState,
  ErrorBanner,
} from '../components/ui/StateViews.jsx';
import { StatusDonutChart } from '../components/charts/AnalyticsCharts.jsx';
import { CompactActivityFeed } from '../components/tickets/ActivityTimeline.jsx';

export default function UserDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/summary');
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load dashboard summary.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorBanner message={error} onRetry={fetchSummary} />;

  const { stats, byStatus, recentTickets, recentActivity } = data;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track your support requests, read agent updates, and submit new tickets.
          </p>
        </div>
        <Link
          to="/tickets/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 transition-colors"
        >
          <FiPlusCircle className="h-4 w-4" />
          Raise New Ticket
        </Link>
      </div>

      {/* Summary numbers */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Created"
          value={stats.total}
          subtext="All active tickets raised by you"
          icon={FiInbox}
          tone="brand"
          to="/tickets"
        />
        <StatCard
          label="Open"
          value={stats.open}
          subtext="Waiting for support review"
          icon={FiClock}
          tone="sky"
          to="/tickets?status=Open"
        />
        <StatCard
          label="In Progress"
          value={stats.inProgress}
          subtext="Actively being investigated"
          icon={FiLoader}
          tone="amber"
          to="/tickets?status=In%20Progress"
        />
        <StatCard
          label="Resolved"
          value={stats.resolved + stats.closed}
          subtext={`${stats.resolved} resolved · ${stats.closed} closed`}
          icon={FiCheckCircle}
          tone="emerald"
          to="/tickets?status=Resolved"
        />
      </div>

      {/* Status chart and recent updates */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Ticket Status Overview
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Live breakdown of your submitted tickets
          </p>
          <div className="mt-4">
            <StatusDonutChart data={byStatus} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Recent Updates
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Latest replies and status changes
          </p>
          <div className="mt-2">
            <CompactActivityFeed items={recentActivity.slice(0, 5)} />
          </div>
        </div>
      </div>

      {/* Latest tickets */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Your Recent Tickets
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any ticket to view its timeline and reply
            </p>
          </div>
          <Link
            to="/tickets"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            View all
            <FiArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentTickets.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No tickets yet"
              description="Submit a support ticket whenever you need help from our team."
              action={
                <Link
                  to="/tickets/new"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  <FiPlusCircle className="h-4 w-4" />
                  Create your first ticket
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Ticket</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTickets.map((ticket) => (
                  <tr
                    key={ticket._id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-6 py-3.5">
                      <Link to={`/tickets/${ticket._id}`} className="block space-y-0.5">
                        <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">
                          #{ticket.ticketNumber}
                        </span>
                        <p className="font-medium text-slate-900 dark:text-white">
                          {ticket.title}
                        </p>
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <CategoryBadge category={ticket.category} />
                    </td>
                    <td className="px-4 py-3.5">
                      <PriorityBadge priority={ticket.priority} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={ticket.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right text-xs text-slate-400 whitespace-nowrap">
                      {formatRelativeTime(ticket.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
