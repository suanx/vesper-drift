// The discovery log: the ship's journal, newest first, shown big in the panel.
export function createLog() {
  return { entries: [] };
}

export function addLog(log, clock, text, tone = 'info') {
  log.entries.unshift({ clock, text, tone });
  if (log.entries.length > 30) log.entries.length = 30;
}

export function formatClock(seconds) {
  const days = Math.floor(seconds / 45) + 1; // one survey day per 45 seconds
  const rest = Math.floor(seconds % 45);
  return `Day ${days} · ${String(rest).padStart(2, '0')}h`;
}
