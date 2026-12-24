import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiSearch,
  FiPlusCircle,
  FiMessageSquare,
  FiX,
  FiArchive,
  FiArrowUpRight,
} from 'react-icons/fi';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../utils/constants.js';
import { formatRelativeTime } from '../utils/format.js';
import {
  StatusBadge,
  PriorityBadge,
  CategoryBadge,
} from '../components/ui/Badges.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import {
  LoadingSpinner,
  EmptyState,
  ErrorBanner,
} from '../components/ui/StateViews.jsx';

export default function TicketsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const status = searchParams.get('status') || '';
  const priority = searchParams.get('priority') || '';
  const category = searchParams.get('category') || '';
  const scope = searchParams.get('scope') || (user.role === 'agent' ? 'all' : '');
  const includeArchived = searchParams.get('includeArchived') === 'true';
  const sortBy = searchParams.get('sortBy') || 'createdAt';
  const sortOrder = searchParams.get('sortOrder') || 'desc';
  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';

  const updateParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(patch).forEach(([key, val]) => {
        if (val === '' || val === null || val === undefined || val === false) {
          next.delete(key);
        } else {
          next.set(key, String(val));
        }
      });
      if (!('page' in patch)) {
        next.set('page', '1');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  // Keep the search box in sync when searching from the top header
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Wait a moment after typing before calling the API
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== search) {
        updateParams({ search: searchInput.trim() });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, search, updateParams]);

  const fetchTickets = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const params = {
          page,
          limit: 10,
          sortBy,
          sortOrder,
        };
        if (search) params.search = search;
        if (status) params.status = status;
        if (priority) params.priority = priority;
        if (category) params.category = category;
        if (scope && scope !== 'all') params.scope = scope;
        if (user.role === 'admin' && includeArchived) params.includeArchived = 'true';

        const { data } = await api.get('/tickets', { params, signal });
        setTickets(data.tickets);
        setPagination(data.pagination);
      } catch (err) {
        if (err.code === 'ERR_CANCELED' || err.name === 'CanceledError') return;
        setError(getErrorMessage(err, 'Failed to load tickets.'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, sortBy, sortOrder, search, status, priority, category, scope, includeArchived, user.role]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchTickets(controller.signal);
    return () => controller.abort();
  }, [fetchTickets]);

  const hasFilters = Boolean(search || status || priority || category || includeArchived);

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams(scope && scope !== 'all' ? { scope } : {}, { replace: true });
  };

  const pageTitle =
    user.role === 'admin'
      ? 'All Support Tickets'
      : user.role === 'agent'
      ? 'Support Queue'
      : 'My Tickets';

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Page title and new ticket button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {pageTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {pagination ? `${pagination.total} ticket${pagination.total === 1 ? '' : 's'} found` : 'Search, filter, sort, and manage support requests.'}
          </p>
        </div>
        <Link
          to="/tickets/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 transition-colors"
        >
          <FiPlusCircle className="h-4 w-4" />
          New Ticket
        </Link>
      </div>

      {/* Quick queue filters for staff */}
      {(user.role === 'agent' || user.role === 'admin') && (
        <div className="flex flex-wrap items-center gap-2">
          {(user.role === 'agent'
            ? [
                { key: 'all', label: 'All Permitted' },
                { key: 'assigned', label: 'Assigned to Me' },
                { key: 'unassigned', label: 'Unassigned Queue' },
              ]
            : [
                { key: '', label: 'All Tickets' },
                { key: 'unassigned', label: 'Unassigned' },
                { key: 'assigned', label: 'Assigned' },
              ]
          ).map((tab) => {
            const active = (scope || '') === tab.key;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => updateParams({ scope: tab.key })}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => updateParams({ includeArchived: !includeArchived })}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                includeArchived
                  ? 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <FiArchive className="h-3.5 w-3.5" />
              {includeArchived ? 'Showing Archived' : 'Include Archived'}
            </button>
          )}
        </div>
      )}

      {/* Search, filters, and sort */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search ID, title, or description..."
              aria-label="Search tickets"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <select
            value={status}
            onChange={(e) => updateParams({ status: e.target.value })}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Statuses</option>
            {TICKET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => updateParams({ priority: e.target.value })}
            aria-label="Filter by priority"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Priorities</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => updateParams({ category: e.target.value })}
            aria-label="Filter by category"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Categories</option>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(':');
              updateParams({ sortBy: sb, sortOrder: so });
            }}
            aria-label="Sort tickets"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="updatedAt:desc">Recently updated</option>
            <option value="priority:desc">Highest priority</option>
            <option value="priority:asc">Lowest priority</option>
            <option value="status:asc">Status (Open → Closed)</option>
          </select>
        </div>

        {hasFilters && (
          <div className="mt-3 flex items-center justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-600 dark:text-slate-400"
            >
              <FiX className="h-3.5 w-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchTickets} />}

      {/* Ticket list */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <LoadingSpinner label="Loading tickets..." />
        ) : tickets.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No tickets match your view"
              description={
                hasFilters
                  ? 'Try adjusting or clearing your search and filters.'
                  : 'Create your first support ticket and our team will be right on it.'
              }
              action={
                hasFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Reset filters
                  </button>
                ) : (
                  <Link
                    to="/tickets/new"
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                  >
                    <FiPlusCircle className="h-4 w-4" />
                    Create ticket
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <>
            {/* Table view on larger screens */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3.5">Ticket</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Priority</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">
                      {user.role === 'user' ? 'Assigned To' : 'Requester / Agent'}
                    </th>
                    <th className="px-4 py-3.5 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tickets.map((ticket) => (
                    <tr
                      key={ticket._id}
                      className="group transition-colors hover:bg-slate-50/90 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5 max-w-md">
                        <Link
                          to={`/tickets/${ticket._id}`}
                          className="block space-y-1"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">
                              #{ticket.ticketNumber}
                            </span>
                            {ticket.isArchived && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                                Archived
                              </span>
                            )}
                            {ticket.commentCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                <FiMessageSquare className="h-3 w-3" />
                                {ticket.commentCount}
                              </span>
                            )}
                          </div>
                          <p className="truncate font-semibold text-slate-900 group-hover:text-brand-600 dark:text-slate-100 dark:group-hover:text-brand-400">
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
                      <td className="px-4 py-3.5">
                        {user.role === 'user' ? (
                          ticket.assignedTo ? (
                            <div className="flex items-center gap-2">
                              <Avatar
                                name={ticket.assignedTo.name}
                                color={ticket.assignedTo.avatarColor}
                                size="xs"
                              />
                              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                {ticket.assignedTo.name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs italic text-slate-400">Unassigned</span>
                          )
                        ) : (
                          <div className="space-y-1 text-xs">
                            <div className="font-medium text-slate-700 dark:text-slate-200">
                              {ticket.createdBy?.name || 'Unknown'}
                            </div>
                            <div className="text-slate-400">
                              {ticket.assignedTo ? (
                                `→ ${ticket.assignedTo.name}`
                              ) : (
                                <span className="text-amber-600 dark:text-amber-400 font-medium">
                                  Unassigned
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <Link
                          to={`/tickets/${ticket._id}`}
                          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600 dark:text-slate-400"
                        >
                          {formatRelativeTime(ticket.updatedAt)}
                          <FiArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Stacked cards on mobile */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {tickets.map((ticket) => (
                <Link
                  key={ticket._id}
                  to={`/tickets/${ticket._id}`}
                  className="block space-y-2.5 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">
                      #{ticket.ticketNumber}
                    </span>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {ticket.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={ticket.priority} />
                    <CategoryBadge category={ticket.category} />
                    <span className="ml-auto text-xs text-slate-400">
                      {formatRelativeTime(ticket.updatedAt)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            <Pagination
              pagination={pagination}
              onPageChange={(nextPage) => updateParams({ page: nextPage })}
            />
          </>
        )}
      </div>
    </div>
  );
}
