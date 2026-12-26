/** duração legível em português: 45 min, 1 h, 3 h 10 min */
export function fmtDuration(secs: number): string {
  const min = Math.max(1, Math.round(secs / 60));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60),
    m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
