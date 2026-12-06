import { timeZones } from '../constants/timeZones.ts';

const FALLBACK_TIME_ZONE = 'UTC';

export const REVIEW_LIMIT_MIN = 1;
export const REVIEW_LIMIT_MAX = 50;

export function isTimeZone(name: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

export function accountTimeZone(stored: string | null): string {
  return stored !== null && isTimeZone(stored) ? stored : FALLBACK_TIME_ZONE;
}

export function timeZoneOptions(stored: string | null): string[] {
  if (stored !== null && isTimeZone(stored) && !timeZones.includes(stored)) {
    return [stored, ...timeZones];
  }
  return timeZones;
}

export function timeZoneLabel(zone: string, now = new Date()): string {
  const city = zone === 'UTC' ? 'UTC' : (zone.split('/').at(-1)?.replaceAll('_', ' ') ?? zone);
  const offset =
    new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      timeZoneName: 'shortOffset',
    })
      .formatToParts(now)
      .find((part) => part.type === 'timeZoneName')?.value ?? '';
  return offset === '' ? city : `${city} (${offset})`;
}
