/** The name people see. Packages, env vars, storage keys and branches keep `vouch`. */
export const APP_NAME = 'Tarebox';

const SERVER_NAME = /(?<=ask )vouch(?= to\b)|vouch(?='s GitHub App\b)/g;

/** Check messages come from the API already worded, so the name in them is swapped for display. */
export const withAppName = (message: string) => message.replace(SERVER_NAME, APP_NAME);
