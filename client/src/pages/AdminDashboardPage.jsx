import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FiUsers,
  FiHeadphones,
  FiInbox,
  FiAlertCircle,
  FiCheckCircle,
  FiClock,
  FiArrowRight,
} from 'react-icons/fi';
import api, { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMinutes } from '../utils/format.js';
import StatCard from '../components/ui/StatCard.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import { PriorityBadge, CategoryBadge } from '../components/ui/Badges.jsx';
import {
  DashboardSkeleton,
  ErrorBanner,
} from '../components/ui/StateViews.jsx';
import {
  StatusDonutChart,
  PriorityBarChart,
  TicketTrendChart,
  CategoryBarChart,
} from '../components/charts/AnalyticsCharts.jsx';
import { CompactActivityFeed } from '../components/tickets/ActivityTimeline.jsx';

export default function AdminDashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [assigningId, setAssigningId] = useState(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/dashboard');
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load admin analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleQuickAssign = async (ticketId, agentId) => {
    if (!agentId) return;
    setAssigningId(ticketId);
    try {
      const res = await api.patch(`/tickets/${ticketId}/assign`, {
        assignedTo: agentId,
      });
      toast.success(res.data.message);
      await fetchDashboard();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAssigningId(null);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorBanner message={error} onRetry={fetchDashboard} />;

  const {
    stats,
    byStatus,
    byPriority,
    byCategory,
    trendLast7Days,
    agentWorkload,
    unassignedTickets,
    recentActivity,
  } = data;

  const activeAgents = agentWorkload.filter((a) => a.isActive);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time overview of tickets, team workload, response times, and accounts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FiUsers className="h-4 w-4" />
            Manage Users
          </Link>
          <Link
            to="/tickets"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            All Tickets
            <FiArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Top summary numbers */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Users"
          value={stats.totalUsers}
          subtext={`${stats.standardUsers} users · ${stats.activeUsers} active`}
          icon={FiUsers}
          tone="brand"
          to="/admin/users"
        />
        <StatCard
          label="Support Agents"
          value={stats.totalAgents}
          subtext={`${stats.totalAdmins} administrator${stats.totalAdmins === 1 ? '' : 's'}`}
          icon={FiHeadphones}
          tone="sky"
          to="/admin/users?role=agent"
        />
        <StatCard
          label="Total Tickets"
          value={stats.totalTickets}
          subtext={`${stats.openTickets} open · ${stats.inProgressTickets} in progress`}
          icon={FiInbox}
          tone="amber"
          to="/tickets"
        />
        <StatCard
          label="Resolved & Closed"
          value={stats.resolvedTickets + stats.closedTickets}
          subtext={`${stats.unassignedTickets} unassigned waiting`}
          icon={FiCheckCircle}
          tone="emerald"
          to="/tickets?status=Resolved"
        />
      </div>

      {/* Response times and queue counts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            <FiClock className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Avg First Response
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {formatMinutes(stats.avgFirstResponseMinutes)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <FiCheckCircle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Avg Resolution Time
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.avgResolutionHours !== null ? `${stats.avgResolutionHours} hr` : '—'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
            <FiAlertCircle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Unassigned / Archived
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.unassignedTickets} / {stats.archivedTickets}
            </p>
          </div>
        </div>
      </div>

      {/* Status and priority charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Tickets by Status
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Active ticket distribution across workflow stages
          </p>
          <div className="mt-4">
            <StatusDonutChart data={byStatus} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Tickets by Priority
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Severity distribution across active queue
          </p>
          <div className="mt-4">
            <PriorityBarChart data={byPriority} />
          </div>
        </div>
      </div>

      {/* Trend and category charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            7-Day Ticket Volume
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Daily tickets created versus resolved
          </p>
          <div className="mt-4">
            <TicketTrendChart data={trendLast7Days} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Tickets by Category
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Most common support topics
          </p>
          <div className="mt-4">
            <CategoryBarChart data={byCategory} />
          </div>
        </div>
      </div>

      {/* Assign waiting tickets */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Unassigned Tickets — Quick Assign
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Route incoming requests straight to an active support agent
            </p>
          </div>
          <Link
            to="/tickets?scope=unassigned"
            className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
          >
            View all unassigned →
          </Link>
        </div>

        {unassignedTickets.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-400">
            Every active ticket is currently assigned to an agent.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Ticket</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-6 py-3 text-right">Assign To</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {unassignedTickets.map((ticket) => (
                  <tr
                    key={ticket._id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-6 py-3.5 max-w-md">
                      <Link to={`/tickets/${ticket._id}`} className="block space-y-0.5">
                        <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">
                          #{ticket.ticketNumber}
                        </span>
                        <p className="truncate font-medium text-slate-900 dark:text-white">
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
                    <td className="px-6 py-3.5 text-right">
                      <select
                        defaultValue=""
                        disabled={assigningId === ticket._id}
                        onChange={(e) => handleQuickAssign(ticket._id, e.target.value)}
                        aria-label={`Assign ${ticket.ticketNumber}`}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <option value="" disabled>
                          {assigningId === ticket._id ? 'Assigning...' : 'Select agent...'}
                        </option>
                        {activeAgents.map((agent) => (
                          <option key={agent._id} value={agent._id}>
                            {agent.name} ({agent.activeCount} active)
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Team workload and recent activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-6 py-4 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Agent Workload
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribution of open, active, and resolved tickets per staff member
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Agent</th>
                  <th className="px-3 py-3 text-center">Open</th>
                  <th className="px-3 py-3 text-center">In Progress</th>
                  <th className="px-3 py-3 text-center">Resolved</th>
                  <th className="px-6 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {agentWorkload.map((agent) => (
                  <tr key={agent._id}>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={agent.name} color={agent.avatarColor} size="sm" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {agent.name}
                          </p>
                          <p className="text-xs text-slate-400 capitalize">
                            {agent.role} {!agent.isActive && '· Inactive'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center text-sm font-medium text-sky-600 dark:text-sky-400 tabular-nums">
                      {agent.open}
                    </td>
                    <td className="px-3 py-3 text-center text-sm font-medium text-amber-600 dark:text-amber-400 tabular-nums">
                      {agent.inProgress}
                    </td>
                    <td className="px-3 py-3 text-center text-sm font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {agent.resolved}
                    </td>
                    <td className="px-6 py-3 text-right text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {agent.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            System Activity
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Recent actions across all tickets
          </p>
          <div className="mt-2 max-h-80 overflow-y-auto pr-1">
            <CompactActivityFeed items={recentActivity} />
          </div>
        </div>
      </div>
    </div>
  );
}
