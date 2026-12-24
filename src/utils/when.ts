/** "Hoje", "Ontem", "Há 5 dias" e, depois de um mês, a data. Compara dias do calendário, não intervalos de 24h. */
export function sinceLabel(iso: string, now = new Date()): string {
  const then = new Date(iso);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(then)) / 86_400_000);
  if (days <= 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  return days < 30 ? `Há ${days} dias` : then.toLocaleDateString('pt-BR');
}
