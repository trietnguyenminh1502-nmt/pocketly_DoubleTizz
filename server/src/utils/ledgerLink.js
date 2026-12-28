export function ledgerLink(label, filters) {
  return {
    label,
    filters: Object.fromEntries(Object.entries(filters).filter(([, value]) => value != null && value !== false))
  };
}

// Date-only ledger filters refer to inclusive local calendar days.
export function dateBoundary(value, endOfDay = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(value);
  return new Date(value + (endOfDay ? 'T23:59:59.999' : 'T00:00:00'));
}
