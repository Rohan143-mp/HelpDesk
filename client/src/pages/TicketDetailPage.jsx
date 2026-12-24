import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  FiArrowLeft,
  FiEdit3,
  FiSave,
  FiX,
  FiSend,
  FiLock,
  FiMessageSquare,
  FiUserCheck,
  FiCheckCircle,
} from 'react-icons/fi';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { TICKET_CATEGORIES } from '../utils/constants.js';
import { formatDateTime, formatRelativeTime } from '../utils/format.js';
import { StatusBadge, PriorityBadge } from '../components/ui/Badges.jsx';
import ConfirmModal from '../components/ui/ConfirmModal.jsx';
import UnifiedTimeline from '../components/tickets/ActivityTimeline.jsx';
import TicketMetaSidebar from '../components/tickets/TicketMetaSidebar.jsx';
import { LoadingSpinner, ErrorBanner } from '../components/ui/StateViews.jsx';

export default function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [timelineFilter, setTimelineFilter] = useState('all');
  const [replyText, setReplyText] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [postingReply, setPostingReply] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', description: '', category: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isStaff = user.role === 'agent' || user.role === 'admin';
  const isAdmin = user.role === 'admin';

  const loadTicketData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [detailRes, commentsRes] = await Promise.all([
        api.get(`/tickets/${id}`),
        api.get(`/tickets/${id}/comments`),
      ]);
      setTicket(detailRes.data.ticket);
      setActivityLogs(detailRes.data.activityLogs || []);
      setComments(commentsRes.data.comments || []);
      setEditForm({
        title: detailRes.data.ticket.title,
        description: detailRes.data.ticket.description,
        category: detailRes.data.ticket.category,
      });

      if (user.role === 'admin') {
        const agentsRes = await api.get('/admin/agents');
        setAgents(agentsRes.data.agents || []);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load ticket details.'));
    } finally {
      setLoading(false);
    }
  }, [id, user.role]);

  useEffect(() => {
    // Clear any open reply or edit state when moving to another ticket
    setEditing(false);
    setTimelineFilter('all');
    setReplyText('');
    setIsInternal(false);
    setDeleteModalOpen(false);
    loadTicketData();
  }, [loadTicketData]);

  const refreshActivity = async () => {
    const [detailRes, commentsRes] = await Promise.all([
      api.get(`/tickets/${id}`),
      api.get(`/tickets/${id}/comments`),
    ]);
    setTicket(detailRes.data.ticket);
    setActivityLogs(detailRes.data.activityLogs || []);
    setComments(commentsRes.data.comments || []);
  };

  if (loading) return <LoadingSpinner label="Loading ticket conversation..." />;
  if (error || !ticket) {
    return (
      <div className="space-y-4">
        <Link
          to="/tickets"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-600 dark:text-slate-400"
        >
          <FiArrowLeft className="h-4 w-4" />
          Back to tickets
        </Link>
        <ErrorBanner message={error || 'Ticket not found.'} onRetry={loadTicketData} />
      </div>
    );
  }

  const isOwner = ticket.createdBy?._id === user._id;
  const isAssignee = ticket.assignedTo?._id === user._id;
  const canEditDetails =
    isAdmin ||
    (user.role === 'agent' && isAssignee && !ticket.isArchived) ||
    (user.role === 'user' && isOwner && !ticket.isArchived && ticket.status !== 'Closed');
  const canManageStatus =
    isAdmin || (user.role === 'agent' && isAssignee && !ticket.isArchived);
  const canManagePriority =
    isAdmin || (user.role === 'agent' && isAssignee && !ticket.isArchived);
  const canSelfAccept =
    user.role === 'agent' && !ticket.assignedTo && !ticket.isArchived;
  const canOwnerResolveAction =
    user.role === 'user' && isOwner && ticket.status === 'Resolved' && !ticket.isArchived;

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (editForm.title.trim().length < 5 || editForm.description.trim().length < 10) {
      toast.error('Title must be at least 5 characters and description at least 10.');
      return;
    }
    setSavingEdit(true);
    try {
      await api.patch(`/tickets/${id}`, {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        category: editForm.category,
      });
      toast.success('Ticket details updated.');
      setEditing(false);
      await refreshActivity();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    setUpdatingMeta(true);
    try {
      await api.patch(`/tickets/${id}/status`, { status: nextStatus });
      toast.success(`Status updated to ${nextStatus}.`);
      await refreshActivity();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handlePriorityChange = async (nextPriority) => {
    setUpdatingMeta(true);
    try {
      await api.patch(`/tickets/${id}`, { priority: nextPriority });
      toast.success(`Priority changed to ${nextPriority}.`);
      await refreshActivity();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleAssign = async (assignedTo) => {
    setUpdatingMeta(true);
    try {
      const { data } = await api.patch(`/tickets/${id}/assign`, {
        assignedTo: assignedTo || null,
      });
      toast.success(data.message);
      await refreshActivity();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleArchiveToggle = async () => {
    setUpdatingMeta(true);
    try {
      const { data } = await api.patch(`/tickets/${id}/archive`);
      toast.success(data.message);
      await refreshActivity();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const { data } = await api.delete(`/tickets/${id}`);
      toast.success(data.message);
      navigate('/tickets', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleting(false);
      setDeleteModalOpen(false);
    }
  };

  const handlePostReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setPostingReply(true);
    try {
      const { data } = await api.post(`/tickets/${id}/comments`, {
        message: replyText.trim(),
        isInternal: isStaff ? isInternal : false,
      });
      setReplyText('');
      toast.success(data.message);
      await refreshActivity();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPostingReply(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar with ticket ID and quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/tickets"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            aria-label="Back to tickets"
          >
            <FiArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-brand-600 dark:text-brand-400">
              #{ticket.ticketNumber}
            </span>
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            {ticket.isArchived && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                Archived
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canSelfAccept && (
            <button
              type="button"
              disabled={updatingMeta}
              onClick={() => handleAssign(user._id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60 transition-colors"
            >
              <FiUserCheck className="h-4 w-4" />
              Accept Ticket
            </button>
          )}
          {canEditDetails && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <FiEdit3 className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
        </div>
      </div>

      {/* Main content on the left, ticket details sidebar on the right */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Ticket body, timeline, and reply box */}
        <div className="space-y-6 xl:col-span-2">
          {/* Title and description (or edit form) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {editing ? (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Title
                  </label>
                  <input
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Category
                  </label>
                  <select
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, category: e.target.value }))
                    }
                    className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {TICKET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Description
                  </label>
                  <textarea
                    rows={5}
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, description: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <FiX className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    <FiSave className="h-3.5 w-3.5" />
                    {savingEdit ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h1 className="text-xl font-bold leading-snug text-slate-900 dark:text-white sm:text-2xl">
                  {ticket.title}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Opened by{' '}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {ticket.createdBy?.name}
                    </strong>
                  </span>
                  <span>Created {formatDateTime(ticket.createdAt)}</span>
                  <span>Updated {formatRelativeTime(ticket.updatedAt)}</span>
                </div>
                <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {ticket.description}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Let the requester close or reopen once the ticket is resolved */}
          {canOwnerResolveAction && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <div className="flex items-center gap-3 text-sm text-emerald-900 dark:text-emerald-200">
                <FiCheckCircle className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="font-semibold">This ticket has been marked Resolved.</p>
                  <p className="text-xs opacity-80">
                    Confirm closure if your issue is solved, or reopen if you still need help.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={updatingMeta}
                  onClick={() => handleStatusChange('Open')}
                  className="rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-emerald-300"
                >
                  Reopen
                </button>
                <button
                  type="button"
                  disabled={updatingMeta}
                  onClick={() => handleStatusChange('Closed')}
                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Close Ticket
                </button>
              </div>
            </div>
          )}

          {/* Full conversation and system history */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Conversation &amp; Activity Timeline
              </h2>
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'comments', label: 'Replies' },
                  ...(isStaff ? [{ key: 'internal', label: 'Internal Notes' }] : []),
                  { key: 'activity', label: 'System Log' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTimelineFilter(tab.key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      timelineFilter === tab.key
                        ? 'bg-brand-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <UnifiedTimeline
              comments={comments}
              activityLogs={activityLogs}
              filter={timelineFilter}
            />
          </section>

          {/* Reply or internal note box */}
          <form
            onSubmit={handlePostReply}
            className={`rounded-2xl border p-5 shadow-xs transition-colors ${
              isStaff && isInternal
                ? 'border-amber-300 bg-amber-50/50 dark:border-amber-500/40 dark:bg-amber-500/10'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            {isStaff && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsInternal(false)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    !isInternal
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <FiMessageSquare className="h-3.5 w-3.5" />
                  Public Reply
                </button>
                <button
                  type="button"
                  onClick={() => setIsInternal(true)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isInternal
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <FiLock className="h-3.5 w-3.5" />
                  Internal Note
                </button>
                {isInternal && (
                  <span className="text-xs font-medium text-amber-800 dark:text-amber-300">
                    Visible only to support agents &amp; admins
                  </span>
                )}
              </div>
            )}

            <textarea
              rows={4}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={
                isStaff && isInternal
                  ? 'Add a private note for fellow agents and administrators...'
                  : 'Write your reply...'
              }
              maxLength={3000}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400 tabular-nums">
                {replyText.length} / 3000
              </span>
              <button
                type="submit"
                disabled={postingReply || !replyText.trim()}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors disabled:opacity-50 ${
                  isStaff && isInternal
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-brand-600 hover:bg-brand-700'
                }`}
              >
                {isStaff && isInternal ? (
                  <FiLock className="h-3.5 w-3.5" />
                ) : (
                  <FiSend className="h-3.5 w-3.5" />
                )}
                {postingReply
                  ? 'Posting...'
                  : isStaff && isInternal
                  ? 'Save Internal Note'
                  : 'Send Reply'}
              </button>
            </div>
          </form>
        </div>

        <TicketMetaSidebar
          ticket={ticket}
          agents={agents}
          isAdmin={isAdmin}
          canManageStatus={canManageStatus}
          canManagePriority={canManagePriority}
          updating={updatingMeta}
          onStatusChange={handleStatusChange}
          onPriorityChange={handlePriorityChange}
          onAssign={handleAssign}
          onArchiveToggle={handleArchiveToggle}
          onRequestDelete={() => setDeleteModalOpen(true)}
        />
      </div>

      <ConfirmModal
        open={deleteModalOpen}
        title={`Delete ${ticket.ticketNumber}?`}
        description="This permanently removes the ticket along with all comments and activity logs. This action cannot be undone."
        confirmLabel="Delete ticket"
        tone="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </div>
  );
}
