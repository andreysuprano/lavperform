export type MonthRange = { startMonth: string; endMonth: string };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function toIndex(month: string) {
  const [year, value] = month.split('-').map(Number);
  return year * 12 + value - 1;
}

function fromIndex(index: number) {
  const month = String((index % 12) + 1).padStart(2, '0');
  return `${Math.floor(index / 12)}-${month}`;
}

export function isMonthRange(startMonth: string, endMonth: string) {
  return (
    MONTH.test(startMonth ?? '') &&
    MONTH.test(endMonth ?? '') &&
    startMonth <= endMonth
  );
}

/** Último mês encerrado, no formato YYYY-MM. */
export function lastClosedMonth(now = new Date()) {
  return fromIndex(now.getUTCFullYear() * 12 + now.getUTCMonth() - 1);
}

/**
 * O Google só publica as palavras buscadas depois que o mês termina.
 * Recorta o intervalo para meses encerrados; se nenhum sobrar, usa o
 * último mês encerrado.
 */
export function closedMonthRange(
  startMonth: string,
  endMonth: string,
  now = new Date(),
): MonthRange {
  const latest = lastClosedMonth(now);
  return {
    startMonth: startMonth > latest ? latest : startMonth,
    endMonth: endMonth > latest ? latest : endMonth,
  };
}

/** Mesmo intervalo, terminando um mês antes. */
export function earlierMonthRange(range: MonthRange): MonthRange {
  const end = toIndex(range.endMonth) - 1;
  const start = Math.min(toIndex(range.startMonth), end);
  return { startMonth: fromIndex(start), endMonth: fromIndex(end) };
}
