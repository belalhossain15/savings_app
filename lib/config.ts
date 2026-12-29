/**
 * Application-wide constants and public runtime configuration.
 */

export const APP_NAME = 'RollSave';
export const APP_VERSION = '1.2.0';
export const APP_DESCRIPTION =
  'Roll the dice once a day and save whatever it lands on. A playful, open-source daily savings habit.';

export const DEFAULT_TIMEZONE = 'Asia/Dhaka';
export const CURRENCY_CODE = 'BDT';
export const CURRENCY_SYMBOL = '৳';

export const DEFAULT_MULTIPLIER_MINOR = 1000; // ৳10.00
export const MIN_MULTIPLIER_MINOR = 100; // ৳1.00
export const MAX_MULTIPLIER_MINOR = 1_000_000; // ৳10,000.00

export const MIN_TXN_MINOR = 100; // ৳1.00
export const MAX_TXN_MINOR = 100_000_000; // ৳1,000,000.00

export const MAX_IMPORT_ROLLS = 5000;
export const MAX_IMPORT_TRANSACTIONS = 10_000;

/** 365-Day Challenge: save ৳1–৳365 in any order, once each (total ৳66,795). */
export const CHALLENGE_365_MAX_NUMBER = 365;
export const CHALLENGE_365_TOTAL_MINOR = ((CHALLENGE_365_MAX_NUMBER * (CHALLENGE_365_MAX_NUMBER + 1)) / 2) * 100;
export const MAX_IMPORT_CHALLENGE_ROUNDS = 100;
export const MAX_IMPORT_CHALLENGE_SAVINGS = 50_000;

export const DEFAULT_REMINDER_TIME = '21:00';

/**
 * Everything RollSave stores lives in this browser's localStorage.
 * - `localData`: the whole savings database (profile, settings, rolls, savings, audit log)
 * - `theme`, `sound`: instant UI preferences mirrored from settings
 */
export const STORAGE_KEYS = {
  theme: 'rollsave.theme',
  sound: 'rollsave.sound',
  localData: 'rollsave.data.v1',
  /** Device id + laptop address/pairing + last synced base (never part of backups). */
  sync: 'rollsave.sync.v1',
} as const;

/** Curated IANA timezones offered in Settings (a user's current zone is always added if missing). */
export const TIMEZONE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'Asia/Dhaka', label: 'Dhaka — Asia/Dhaka (default)' },
  { value: 'Asia/Kolkata', label: 'Kolkata — Asia/Kolkata' },
  { value: 'Asia/Karachi', label: 'Karachi — Asia/Karachi' },
  { value: 'Asia/Kathmandu', label: 'Kathmandu — Asia/Kathmandu' },
  { value: 'Asia/Dubai', label: 'Dubai — Asia/Dubai' },
  { value: 'Asia/Riyadh', label: 'Riyadh — Asia/Riyadh' },
  { value: 'Asia/Singapore', label: 'Singapore — Asia/Singapore' },
  { value: 'Asia/Kuala_Lumpur', label: 'Kuala Lumpur — Asia/Kuala_Lumpur' },
  { value: 'Asia/Jakarta', label: 'Jakarta — Asia/Jakarta' },
  { value: 'Asia/Bangkok', label: 'Bangkok — Asia/Bangkok' },
  { value: 'Asia/Shanghai', label: 'Shanghai — Asia/Shanghai' },
  { value: 'Asia/Tokyo', label: 'Tokyo — Asia/Tokyo' },
  { value: 'Asia/Seoul', label: 'Seoul — Asia/Seoul' },
  { value: 'Europe/Istanbul', label: 'Istanbul — Europe/Istanbul' },
  { value: 'Europe/Moscow', label: 'Moscow — Europe/Moscow' },
  { value: 'Europe/Berlin', label: 'Berlin — Europe/Berlin' },
  { value: 'Europe/Paris', label: 'Paris — Europe/Paris' },
  { value: 'Europe/Madrid', label: 'Madrid — Europe/Madrid' },
  { value: 'Europe/London', label: 'London — Europe/London' },
  { value: 'Africa/Cairo', label: 'Cairo — Africa/Cairo' },
  { value: 'Africa/Lagos', label: 'Lagos — Africa/Lagos' },
  { value: 'Africa/Nairobi', label: 'Nairobi — Africa/Nairobi' },
  { value: 'Africa/Johannesburg', label: 'Johannesburg — Africa/Johannesburg' },
  { value: 'America/Toronto', label: 'Toronto — America/Toronto' },
  { value: 'America/New_York', label: 'New York — America/New_York' },
  { value: 'America/Chicago', label: 'Chicago — America/Chicago' },
  { value: 'America/Denver', label: 'Denver — America/Denver' },
  { value: 'America/Los_Angeles', label: 'Los Angeles — America/Los_Angeles' },
  { value: 'America/Mexico_City', label: 'Mexico City — America/Mexico_City' },
  { value: 'America/Sao_Paulo', label: 'São Paulo — America/Sao_Paulo' },
  { value: 'Australia/Sydney', label: 'Sydney — Australia/Sydney' },
  { value: 'Australia/Melbourne', label: 'Melbourne — Australia/Melbourne' },
  { value: 'Pacific/Auckland', label: 'Auckland — Pacific/Auckland' },
  { value: 'UTC', label: 'UTC — Coordinated Universal Time' },
];

export const MOTIVATIONAL_MESSAGES: readonly string[] = [
  'Ready to save something today?',
  'A tiny roll, a little more saved.',
  'Small amounts add up faster than you think.',
  'One roll. One save. That is the whole game.',
  'Your future self is quietly cheering for you.',
  'Consistency beats amount — let’s roll.',
  'A little today, a lot by next year.',
  'Good habits love a little play.',
  'Every roll is a tiny promise to yourself.',
  'Save first, scroll later. You’ve got this.',
  'Big goals are built from small rolls.',
  'Come for the dice, stay for the savings.',
];
