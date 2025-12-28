import ms from 'ms';
import { DateTime } from 'luxon';

export function parseRelativeMs(input: string): number | null {
  const value = ms(input as ms.StringValue);
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

export function formatTimestamp(msEpoch: number): string {
  return DateTime.fromMillis(msEpoch).toLocaleString(DateTime.DATETIME_MED);
}
