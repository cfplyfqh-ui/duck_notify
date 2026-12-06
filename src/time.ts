const TZ = 'Asia/Shanghai';

export function formatTime(ms: number): string {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(ms));
}

export function shanghaiDate(ms = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

export function startOfTodayShanghai(now = Date.now()): number {
  return new Date(`${shanghaiDate(now)}T00:00:00+08:00`).getTime();
}

export function parseShanghaiDate(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const time = new Date(`${date}T00:00:00+08:00`).getTime();
  return Number.isNaN(time) ? null : time;
}
