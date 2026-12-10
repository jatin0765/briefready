/** ₹ with Indian digit grouping: 150000 → ₹1,50,000. */
export function formatINR(n: number): string {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** yyyy-mm-dd → "20 January 2027". */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "20 January 2027", or "January 2027" when the client gave no day. */
export function formatDateValue(d: { iso: string; hasDay?: boolean }): string {
  if (d.hasDay === false) {
    const [y, m] = d.iso.split("-").map(Number);
    return `${MONTHS[m - 1]} ${y}`;
  }
  return formatDate(d.iso);
}

/** yyyy-mm-dd → "20 January" (no year). */
export function formatDayMonth(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}
