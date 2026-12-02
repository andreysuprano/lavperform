import { DateTime } from 'luxon';

export const MAXLAV_TIME_ZONE = 'America/Sao_Paulo';

/** Dia civil da Linvo: meia-noite a 23:59:59.999 em Brasília. */
export function maxlavDayBounds(date: string): {
  beginDate: string;
  endDate: string;
} {
  const start = DateTime.fromISO(date, { zone: MAXLAV_TIME_ZONE }).startOf('day');
  if (!start.isValid) {
    throw new Error(`Data MaxLav inválida: ${date}`);
  }
  const end = start.endOf('day');
  return {
    beginDate: start.toUTC().toFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'"),
    endDate: end.toUTC().toFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'"),
  };
}

export function maxlavCatchupDates(now: Date = new Date()): {
  today: string;
  yesterday: string;
} {
  const today = DateTime.fromJSDate(now, { zone: 'utc' })
    .setZone(MAXLAV_TIME_ZONE)
    .startOf('day');
  return {
    today: today.toISODate()!,
    yesterday: today.minus({ days: 1 }).toISODate()!,
  };
}
