export const USER_FIELDS = 'name email role avatarColor isActive';
export const LIST_PROJECTION = '-description';

export function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getIdString(val) {
  if (!val) return null;
  return (val._id || val).toString();
}

export function buildCountsMap(keys, rows = []) {
  const map = Object.fromEntries(keys.map((key) => [key, 0]));
  for (const row of rows) {
    if (row._id in map) map[row._id] = row.count;
  }
  return map;
}
