/** 날짜 유틸 — 화면 전반에서 공용으로 씁니다. */

/** "2027-03-06" → Date (로컬 자정 기준) */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** from → to 까지 남은 일수 (지났으면 음수) */
export function daysUntil(iso: string, from: Date = startOfToday()): number {
  const diff = parseDate(iso).getTime() - from.getTime();
  return Math.round(diff / 86_400_000);
}

/** "2027-03-06" → "2027. 3. 6. (토)" */
export function formatDate(iso: string): string {
  const d = parseDate(iso);
  const weekday = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. (${weekday})`;
}

/** "2027-03-06" → "2027-03" */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

/** "2027-03" → "2027년 3월" */
export function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  return `${y}년 ${Number(m)}월`;
}

/** 값이 YYYY-MM-DD 형태이고 실재하는 날짜인지 */
export function isValidDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}
