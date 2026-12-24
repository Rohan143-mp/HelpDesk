import { getInitials } from '../../utils/format.js';

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
};

export default function Avatar({ name = 'User', color = '#4f46e5', size = 'sm', className = '' }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white dark:ring-slate-900 select-none ${
        SIZES[size] || SIZES.sm
      } ${className}`}
      style={{ backgroundColor: color || '#4f46e5' }}
      title={name}
      aria-hidden="true"
    >
      {getInitials(name) || 'U'}
    </span>
  );
}
