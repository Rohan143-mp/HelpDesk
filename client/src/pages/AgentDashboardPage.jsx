import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FiUserCheck,
  FiInbox,
  FiLoader,
  FiClock,
  FiArrowRight,
  FiCheckCircle,
} from 'react-icons/fi';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatMinutes, formatRelativeTime } from '../utils/format.js';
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
import { PriorityBarChart } from '../components/charts/AnalyticsCharts.jsx';
import { CompactActivityFeed } from '../components/tickets/ActivityTimeline.jsx';

export default function AgentDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('assigned');
  const [acceptingId, setAcceptingId] = useState(null);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/summary');
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load agent dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleAcceptTicket = async (ticketId) => {
    setAcceptingId(ticketId);
    try {
      const res = await api.patch(`/tickets/${ticketId}/assign`, {
        assignedTo: user._id,
      });
      toast.success(res.data.message);
      await fetchSummary();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAcceptingId(null);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorBanner message={error} onRetry={fetchSummary} />;

  const { stats, byPriority, assignedTickets, unassignedTickets, recentActivity } = data;
  const shownTickets = activeTab === 'assigned' ? assignedTickets : unassignedTickets;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Support Agent Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage your assigned workload, accept unassigned tickets, and resolve requests.
          </p>
        </div>
        <Link
          to="/tickets"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          Open Full Queue
          <FiArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Summary numbers */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned to Me"
          value={stats.assignedTotal}
          subtext={`${stats.open} open · ${stats.resolved + stats.closed} resolved`}
          icon={FiUserCheck}
          tone="brand"
          to="/tickets?scope=assigned"
        />
        <StatCard
          label="Unassigned Queue"
          value={stats.unassigned}
          subtext="Available to accept"
          icon={FiInbox}
          tone="amber"
          to="/tickets?scope=unassigned"
        />
        <StatCard
          label="In Progress"
          value={stats.inProgress}
          subtext="Active investigations"
          icon={FiLoader}
          tone="sky"
          to="/tickets?scope=assigned&status=In%20Progress"
        />
        <StatCard
          label="Avg First Response"
          value={formatMinutes(stats.avgFirstResponseMinutes)}
          subtext="Across your replied tickets"
          icon={FiClock}
          tone="emerald"
        />
      </div>

      {/* Assigned and unassigned ticket tabs */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('assigned')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'assigned'
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Assigned to Me ({assignedTickets.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('unassigned')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'unassigned'
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Unassigned Queue ({stats.unassigned})
            </button>
          </div>
          <Link
            to={`/tickets?scope=${activeTab}`}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            View all →
          </Link>
        </div>

        {shownTickets.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FiCheckCircle}
              title={
                activeTab === 'assigned'
                  ? 'No tickets assigned yet'
                  : 'Unassigned queue is clear!'
              }
              description={
                activeTab === 'assigned'
                  ? 'Check the Unassigned Queue tab to pick up waiting requests.'
                  : 'Every active ticket currently has a support agent assigned.'
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Ticket</th>
                  <th className="px-4 py-3">Requester</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {shownTickets.map((ticket) => (
                  <tr
                    key={ticket._id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-6 py-3.5 max-w-sm">
                      <Link to={`/tickets/${ticket._id}`} className="block space-y-0.5">
                        <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">
                          #{ticket.ticketNumber}
                        </span>
                        <p className="truncate font-medium text-slate-900 dark:text-white">
                          {ticket.title}
                        </p>
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {ticket.createdBy?.name || 'Unknown'}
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
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      {activeTab === 'unassigned' && user.role === 'agent' ? (
                        <button
                          type="button"
                          disabled={acceptingId === ticket._id}
                          onClick={() => handleAcceptTicket(ticket._id)}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
                        >
                          {acceptingId === ticket._id ? 'Accepting...' : 'Accept'}
                        </button>
                      ) : (
                        <Link
                          to={`/tickets/${ticket._id}`}
                          className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                        >
                          Open · {formatRelativeTime(ticket.updatedAt)}
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Priority breakdown and recent updates */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            My Assigned Workload by Priority
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Focus on Critical and High tickets first
          </p>
          <div className="mt-4">
            <PriorityBarChart data={byPriority} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Recent Queue Activity
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Latest replies, internal notes, and assignments
          </p>
          <div className="mt-2">
            <CompactActivityFeed items={recentActivity.slice(0, 5)} />
          </div>
        </div>
      </div>
    </div>
  );
}
