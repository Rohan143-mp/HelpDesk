import { ActivityLog } from '../models/ActivityLog.js';

function compactEntry({
  ticketId,
  performedBy,
  action,
  field,
  oldValue,
  newValue,
  details = '',
  isInternal = false,
}) {
  const entry = {
    ticketId,
    performedBy,
    action,
    details,
    isInternal,
  };
  if (field !== undefined && field !== null) entry.field = field;
  if (oldValue !== undefined && oldValue !== null) entry.oldValue = String(oldValue);
  if (newValue !== undefined && newValue !== null) entry.newValue = String(newValue);
  return entry;
}

export async function logActivity(payload) {
  return ActivityLog.create(compactEntry(payload));
}

export async function logActivitiesBulk(payloads = []) {
  if (!payloads.length) return [];
  return ActivityLog.insertMany(payloads.map(compactEntry), { ordered: false });
}
