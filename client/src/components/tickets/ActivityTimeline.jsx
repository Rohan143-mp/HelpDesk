import {
  FiPlusCircle,
  FiEdit3,
  FiUserCheck,
  FiUserX,
  FiFlag,
  FiRefreshCw,
  FiMessageSquare,
  FiLock,
  FiArchive,
  FiRotateCcw,
} from 'react-icons/fi';
import { formatDateTime, formatRelativeTime } from '../../utils/format.js';
import Avatar from '../ui/Avatar.jsx';

const ACTION_CONFIG = {
  CREATED: { icon: FiPlusCircle, color: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  UPDATED: { icon: FiEdit3, color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  ASSIGNED: { icon: FiUserCheck, color: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
  ACCEPTED: { icon: FiUserCheck, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  UNASSIGNED: { icon: FiUserX, color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  PRIORITY_CHANGED: { icon: FiFlag, color: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300' },
  STATUS_CHANGED: { icon: FiRefreshCw, color: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  COMMENT_ADDED: { icon: FiMessageSquare, color: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
  INTERNAL_NOTE_ADDED: { icon: FiLock, color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' },
  ARCHIVED: { icon: FiArchive, color: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
  RESTORED: { icon: FiRotateCcw, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
};

export function CompactActivityFeed({ items = [] }) {
  if (!items.length) {
    return (
      <p className="py-6 text-center text-sm text-slate-400">No recent activity yet.</p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {items.map((item) => {
        const cfg = ACTION_CONFIG[item.action] || ACTION_CONFIG.UPDATED;
        const Icon = cfg.icon;
        const ticket = item.ticketId && typeof item.ticketId === 'object' ? item.ticketId : null;
        return (
          <li key={item._id} className="flex items-start gap-3 py-3">
            <span
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${cfg.color}`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-snug">
                {item.details || `${item.performedBy?.name || 'User'} updated ticket`}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                {ticket?.ticketNumber && (
                  <span className="font-semibold text-brand-600 dark:text-brand-400">
                    #{ticket.ticketNumber}
                  </span>
                )}
                <span title={formatDateTime(item.createdAt)}>
                  {formatRelativeTime(item.createdAt)}
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function UnifiedTimeline({
  comments = [],
  activityLogs = [],
  filter = 'all',
}) {
  const commentEvents = comments.map((c) => ({
    kind: 'comment',
    id: `c-${c._id}`,
    createdAt: c.createdAt,
    isInternal: c.isInternal,
    data: c,
  }));

  // Avoid showing duplicate tiny "replied" log entry in the "all" view where the full comment card already renders
  const systemEvents = activityLogs
    .filter((log) => {
      if (filter === 'all') {
        return !['COMMENT_ADDED', 'INTERNAL_NOTE_ADDED'].includes(log.action);
      }
      return true;
    })
    .map((log) => ({
      kind: 'activity',
      id: `a-${log._id}`,
      createdAt: log.createdAt,
      isInternal: log.isInternal,
      data: log,
    }));

  let timeline = [];
  if (filter === 'comments') {
    timeline = commentEvents.filter((c) => !c.isInternal);
  } else if (filter === 'internal') {
    timeline = commentEvents.filter((c) => c.isInternal);
  } else if (filter === 'activity') {
    timeline = systemEvents;
  } else {
    timeline = [...commentEvents, ...systemEvents];
  }

  timeline.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  if (timeline.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-400 dark:border-slate-700">
        No entries in this view yet.
      </div>
    );
  }

  return (
    <div className="relative space-y-4">
      <div className="absolute left-4 top-2 bottom-2 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
      {timeline.map((event) => {
        if (event.kind === 'comment') {
          const c = event.data;
          const isInternal = c.isInternal;
          const author = c.userId;
          return (
            <div key={event.id} className="relative flex gap-3.5">
              <div className="relative z-10 mt-0.5 shrink-0">
                <Avatar name={author?.name} color={author?.avatarColor} size="sm" />
              </div>
              <div
                className={`min-w-0 flex-1 rounded-2xl border p-4 shadow-xs ${
                  isInternal
                    ? 'border-amber-300/80 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-500/10'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {author?.name || 'Unknown User'}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {author?.role === 'agent'
                        ? 'Agent'
                        : author?.role === 'admin'
                        ? 'Admin'
                        : 'User'}
                    </span>
                    {isInternal && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900 dark:bg-amber-500/25 dark:text-amber-200">
                        <FiLock className="h-3 w-3" />
                        Internal Staff Note
                      </span>
                    )}
                  </div>
                  <time
                    className="text-xs text-slate-400"
                    title={formatDateTime(c.createdAt)}
                  >
                    {formatDateTime(c.createdAt)}
                  </time>
                </div>
                <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {c.message}
                </p>
              </div>
            </div>
          );
        }

        const log = event.data;
        const cfg = ACTION_CONFIG[log.action] || ACTION_CONFIG.UPDATED;
        const Icon = cfg.icon;
        return (
          <div key={event.id} className="relative flex items-center gap-3.5 py-0.5">
            <span
              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-slate-50 dark:ring-slate-950 ${cfg.color}`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {log.details}
                </span>
                {log.oldValue && log.newValue && (
                  <span className="ml-1.5 text-slate-400">
                    ({log.oldValue} → {log.newValue})
                  </span>
                )}
              </p>
              <time
                className="shrink-0 text-slate-400"
                title={formatDateTime(log.createdAt)}
              >
                {formatDateTime(log.createdAt)}
              </time>
            </div>
          </div>
        );
      })}
    </div>
  );
}
