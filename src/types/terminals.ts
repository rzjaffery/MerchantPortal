// src/types/terminals.ts
//
// TERMINAL TYPES (Terminal ID Configuration screen), the form limits and the
// date formatter for terminal creation dates.

// One terminal as the app uses it.
export interface Terminal {
    terminalId: string;
    description: string;
    enabled: boolean;
    // Raw server value, normally 14 digits yyyyMMddHHmmss, e.g. "20260827185712".
    creationDate: string;
}

// What the Add / Edit form hands back to the screen.
export interface TerminalFormValues {
    terminalId: string;
    description: string;
}

export type TerminalStatusFilter = 'ALL' | 'ENABLED' | 'DISABLED';

// Limits used by the form. Change them once backend confirms the column sizes.
export const TERMINAL_ID_MAX_LENGTH = 50;
export const TERMINAL_DESCRIPTION_MAX_LENGTH = 100;

// Letters, digits, space, dash, underscore. "TID001", "21" and "Generic Terminal" all pass.
export const TERMINAL_ID_PATTERN = /^[A-Za-z0-9 _-]+$/;

// "20260827185712" -> "2026-08-27 18:57". Anything else is shown as it is.
export function formatTerminalDate(raw: string): string {
    if (!/^\d{14}$/.test(raw)) {
        return raw || '—';
    }

    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)} ${raw.slice(8, 10)}:${raw.slice(10, 12)}`;
}