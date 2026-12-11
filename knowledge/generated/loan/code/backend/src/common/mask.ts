/**
 * Implements: TC-08, TC-23, LON-NF08, BRL-77
 * Masking: keeps the last N characters and replaces the rest with "*".
 * Applied to national ID and phone in every list, search result, CSV, notification recipient and log field.
 */
export function maskTail(value: string | null | undefined, keep = 4): string {
  if (!value) return '';
  if (value.length <= keep) return '*'.repeat(value.length);
  return '*'.repeat(value.length - keep) + value.slice(-keep);
}
