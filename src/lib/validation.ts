import type { Species } from '../types/api';

export const SPECIES_LIST: Species[] = ['Cattle', 'Goat', 'Sheep', 'Pig', 'Poultry'];
export const SEX_LIST = ['Male', 'Female'] as const;
export const CASE_STATUS_LIST = ['Open', 'Under Treatment', 'Resolved'] as const;

export const MAX_SPECIES_AGE_YEARS: Record<string, number> = {
  Cattle: 30,
  Goat: 22,
  Sheep: 22,
  Pig: 20,
  Poultry: 15,
};

export function validateAnimalDob(dobStr: string | undefined, species: string): string | null {
  if (!dobStr) return null;
  const dob = new Date(`${dobStr}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return 'Please enter a valid date of birth.';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (dob > today) return 'Date of birth cannot be in the future.';
  if (dob.getFullYear() < 1990) return 'Please enter a realistic date of birth.';
  const maxYears = MAX_SPECIES_AGE_YEARS[species] ?? 30;
  const earliest = new Date(today);
  earliest.setFullYear(earliest.getFullYear() - maxYears);
  if (dob < earliest) {
    return `Date of birth cannot be more than ${maxYears} years ago for ${species}.`;
  }
  return null;
}

export function validateAppointmentDateTime(dateTimeStr: string): string | null {
  if (!dateTimeStr) return 'Please choose a date and time.';
  const dt = new Date(dateTimeStr);
  if (Number.isNaN(dt.getTime()) || dt.getFullYear() > 2100) {
    return 'Please enter a valid appointment date.';
  }
  const now = new Date();
  if (dt <= now) return 'The appointment must be in the future.';
  const max = new Date(now);
  max.setMonth(max.getMonth() + 12);
  if (dt > max) return 'Appointments cannot be booked more than 12 months ahead.';
  return null;
}

export function validateVaccinationDates(givenStr: string, nextDueStr?: string): string | null {
  if (!givenStr) return 'Please enter the vaccination date.';
  const given = new Date(`${givenStr}T00:00:00`);
  if (Number.isNaN(given.getTime()) || given.getFullYear() < 1990 || given.getFullYear() > 2100) {
    return 'Please enter a realistic vaccination date.';
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (given > today) return 'The date given cannot be in the future.';

  if (nextDueStr) {
    const next = new Date(`${nextDueStr}T00:00:00`);
    if (Number.isNaN(next.getTime()) || next.getFullYear() > 2100) {
      return 'Please enter a realistic next due date.';
    }
    if (next <= given) return 'The next due date must be after the date given.';
    const maxDue = new Date(given);
    maxDue.setFullYear(maxDue.getFullYear() + 5);
    if (next > maxDue) return 'The next due date cannot be more than 5 years after the vaccination date.';
  }
  return null;
}

export function formatDateHeading(isoDate: string): string {
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return 'Unknown date';
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTimeOnly(isoDate: string): string {
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function groupByDate<T>(items: T[], getDate: (item: T) => string): { dateLabel: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const label = formatDateHeading(getDate(item));
    const list = map.get(label);
    if (list) list.push(item);
    else map.set(label, [item]);
  }
  return Array.from(map.entries()).map(([dateLabel, grouped]) => ({ dateLabel, items: grouped }));
}
