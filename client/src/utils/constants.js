export const TICKET_CATEGORIES = [
  'Technical',
  'Billing',
  'Account',
  'General',
  'Feature Request',
  'Security',
];

export const TICKET_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export const TICKET_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

export const ROLES = ['user', 'agent', 'admin'];

export const ROLE_META = {
  user: {
    label: 'User',
    home: '/dashboard',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  agent: {
    label: 'Support Agent',
    home: '/agent',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  },
  admin: {
    label: 'Admin',
    home: '/admin',
    badgeClass:
      'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
  },
};

export const STATUS_META = {
  Open: {
    dot: 'bg-sky-500',
    badge:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    chartColor: '#0ea5e9',
  },
  'In Progress': {
    dot: 'bg-amber-500',
    badge:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    chartColor: '#f59e0b',
  },
  Resolved: {
    dot: 'bg-emerald-500',
    badge:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    chartColor: '#10b981',
  },
  Closed: {
    dot: 'bg-slate-400',
    badge:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/40 dark:text-slate-300 dark:border-slate-600/50',
    chartColor: '#64748b',
  },
};

export const PRIORITY_META = {
  Low: {
    badge:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/40 dark:text-slate-300 dark:border-slate-600/50',
    chartColor: '#94a3b8',
    hint: 'General question or minor cosmetic issue',
  },
  Medium: {
    badge:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    chartColor: '#6366f1',
    hint: 'Standard issue with workaround available',
  },
  High: {
    badge:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
    chartColor: '#f97316',
    hint: 'Major functionality impacted for team',
  },
  Critical: {
    badge:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    chartColor: '#e11d48',
    hint: 'Outage, security incident, or billing emergency',
  },
};
