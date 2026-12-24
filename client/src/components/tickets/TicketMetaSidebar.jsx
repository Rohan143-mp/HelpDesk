import {
  FiClock,
  FiArchive,
  FiRotateCcw,
  FiTrash2,
} from 'react-icons/fi';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '../../utils/constants.js';
import { formatDateTime, formatMinutes } from '../../utils/format.js';
import { StatusBadge, PriorityBadge, CategoryBadge } from '../ui/Badges.jsx';
import Avatar from '../ui/Avatar.jsx';

export default function TicketMetaSidebar({
  ticket,
  agents,
  isAdmin,
  canManageStatus,
  canManagePriority,
  updating,
  onStatusChange,
  onPriorityChange,
  onAssign,
  onArchiveToggle,
  onRequestDelete,
}) {
  const firstResponseMins = ticket.firstResponseAt
    ? Math.max(
        1,
        Math.round((new Date(ticket.firstResponseAt) - new Date(ticket.createdAt)) / 60000)
      )
    : null;

  return (
    <aside className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Ticket Details
        </h3>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Status
          </label>
          {canManageStatus ? (
            <select
              value={ticket.status}
              disabled={updating}
              onChange={(e) => onStatusChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          ) : (
            <StatusBadge status={ticket.status} />
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Priority
          </label>
          {canManagePriority ? (
            <select
              value={ticket.priority}
              disabled={updating}
              onChange={(e) => onPriorityChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          ) : (
            <PriorityBadge priority={ticket.priority} />
          )}
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Category
          </p>
          <CategoryBadge category={ticket.category} />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Assigned Agent
          </label>
          {isAdmin ? (
            <select
              value={ticket.assignedTo?._id || ''}
              disabled={updating}
              onChange={(e) => onAssign(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">Unassigned</option>
              {agents.map((ag) => (
                <option key={ag._id} value={ag._id}>
                  {ag.name} ({ag.role})
                </option>
              ))}
            </select>
          ) : ticket.assignedTo ? (
            <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
              <Avatar name={ticket.assignedTo.name} color={ticket.assignedTo.avatarColor} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {ticket.assignedTo.name}
                </p>
                <p className="truncate text-xs text-slate-400">{ticket.assignedTo.email}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm italic text-slate-400">Unassigned</p>
          )}
        </div>

        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Created By
          </p>
          <div className="flex items-center gap-2.5">
            <Avatar name={ticket.createdBy?.name} color={ticket.createdBy?.avatarColor} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {ticket.createdBy?.name}
              </p>
              <p className="truncate text-xs text-slate-400">{ticket.createdBy?.email}</p>
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <FiClock className="h-3.5 w-3.5" />
              First Response
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
              {firstResponseMins ? formatMinutes(firstResponseMins) : 'Pending'}
            </span>
          </div>
          {ticket.resolvedAt && (
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Resolved</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                {formatDateTime(ticket.resolvedAt)}
              </span>
            </div>
          )}
          {ticket.closedAt && (
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Closed</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {formatDateTime(ticket.closedAt)}
              </span>
            </div>
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Admin Actions
          </h3>
          <button
            type="button"
            disabled={updating}
            onClick={onArchiveToggle}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            {ticket.isArchived ? (
              <><FiRotateCcw className="h-3.5 w-3.5" /> Restore from Archive</>
            ) : (
              <><FiArchive className="h-3.5 w-3.5" /> Archive Ticket</>
            )}
          </button>
          <button
            type="button"
            onClick={onRequestDelete}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 transition-colors"
          >
            <FiTrash2 className="h-3.5 w-3.5" />
            Delete Permanently
          </button>
        </div>
      )}
    </aside>
  );
}
