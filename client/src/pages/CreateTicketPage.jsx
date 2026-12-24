import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FiArrowLeft, FiSend, FiInfo } from 'react-icons/fi';
import api, { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  PRIORITY_META,
} from '../utils/constants.js';

export default function CreateTicketPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    title: '',
    category: 'Technical',
    priority: 'Medium',
    description: '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 5) {
      next.title = 'Title must be at least 5 characters.';
    }
    if (form.description.trim().length < 10) {
      next.description = 'Please describe the issue in at least 10 characters.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const { data } = await api.post('/tickets', {
        title: form.title.trim(),
        category: form.category,
        priority: form.priority,
        description: form.description.trim(),
      });
      toast.success(`Ticket ${data.ticket.ticketNumber} created!`);
      navigate(`/tickets/${data.ticket._id}`);
    } catch (err) {
      setApiError(getErrorMessage(err, 'Failed to create ticket.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Link
          to="/tickets"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          aria-label="Back to tickets"
        >
          <FiArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Create support ticket
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Provide clear details so our support team can assist you faster.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900"
        >
          {apiError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              {apiError}
            </div>
          )}

          <div>
            <label
              htmlFor="ticket-title"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Issue title <span className="text-rose-500">*</span>
            </label>
            <input
              id="ticket-title"
              type="text"
              maxLength={140}
              value={form.title}
              onChange={(e) => {
                setForm((p) => ({ ...p, title: e.target.value }));
                setErrors((p) => ({ ...p, title: '' }));
              }}
              placeholder="e.g., Unable to export monthly invoice report as PDF"
              className={`w-full rounded-xl border bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-800 dark:text-white ${
                errors.title
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-brand-500 focus:ring-brand-500/20 dark:border-slate-700'
              }`}
            />
            {errors.title && (
              <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                {errors.title}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ticket-category"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Category
              </label>
              <select
                id="ticket-category"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {TICKET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ticket-priority"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Priority
              </label>
              <select
                id="ticket-priority"
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {TICKET_PRIORITIES.map((pri) => (
                  <option key={pri} value={pri}>
                    {pri}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="ticket-description"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Detailed description <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="ticket-description"
              rows={6}
              maxLength={4000}
              value={form.description}
              onChange={(e) => {
                setForm((p) => ({ ...p, description: e.target.value }));
                setErrors((p) => ({ ...p, description: '' }));
              }}
              placeholder="Include steps to reproduce, expected behavior, error messages, and affected account or browser..."
              className={`w-full rounded-xl border bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-800 dark:text-white ${
                errors.description
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-brand-500 focus:ring-brand-500/20 dark:border-slate-700'
              }`}
            />
            <div className="mt-1 flex items-center justify-between text-xs">
              {errors.description ? (
                <span className="font-medium text-rose-600 dark:text-rose-400">
                  {errors.description}
                </span>
              ) : (
                <span className="text-slate-400">Minimum 10 characters</span>
              )}
              <span className="text-slate-400 tabular-nums">
                {form.description.length} / 4000
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Link
              to="/tickets"
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 disabled:opacity-60 transition-colors"
            >
              <FiSend className="h-4 w-4" />
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </div>
        </form>

        {/* Helpful priority guide */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FiInfo className="h-4 w-4 text-brand-500" />
              Priority Guidelines
            </div>
            <ul className="mt-4 space-y-3 text-xs">
              {TICKET_PRIORITIES.map((p) => (
                <li key={p} className="space-y-0.5">
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 font-semibold ${PRIORITY_META[p].badge}`}
                  >
                    {p}
                  </span>
                  <p className="text-slate-500 dark:text-slate-400">
                    {PRIORITY_META[p].hint}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-5 text-xs text-brand-900 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-200">
            <p className="font-semibold">Tips for faster resolution</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 opacity-90">
              <li>Mention exact error messages or status codes</li>
              <li>Share which page, browser, or device is affected</li>
              <li>Keep one distinct issue per ticket</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
