// src/services/terminals/terminalService.ts
//
// TERMINAL ID MANAGEMENT (used by app/terminals.tsx).
// Postman: 4.1 addterminal, 4.2 updateterminal, 4.3 getterminallist.
// Same base URL and helper as Transactions. Key names must be exactly these, all lowercase.
//
// There is NO delete endpoint: "removing" a terminal = disabling it (enableflag "0"),
// which is also what the website's "Disable" button does.
// updateterminal always sends both the description and the enable flag, so
// changing one never blanks the other.

import { API_ENCRYPT_KEY } from '@/constants/api';
import { ApiError, postToMerchantApi, type ApiResponse } from '@/services/api/apiClient';

import type { Terminal, TerminalFormValues } from '@/types/terminals';

// Who is calling. The screen fills this from useAuth(), like Transactions does.
export interface TerminalAuth {
    username: string;
    token: string;
    userId: string;
    merchantId: string;
}

// Response codes that mean "this merchant has no terminals yet" rather than "something broke".
// If a merchant with no terminals shows an error, look in the Expo terminal for a line like
// "[API] getterminallist -> 71 ..." and add that code here as a string.
const NO_RECORD_CODES: string[] = ['71'];

// Names the list might come back under. If none match, the first list in the answer is used.
const LIST_KEYS = ['terminallist', 'terminalList', 'terminals', 'terminalidlist', 'terminalIdList'];

type Row = Record<string, unknown>;
type TerminalApiResponse = ApiResponse & Record<string, unknown>;

// Fields every merchant-portal call needs (same as transactionsService.ts).
function baseBody(auth: TerminalAuth): Record<string, string> {
    return {
        username: auth.username,
        token: auth.token,
        userid: auth.userId,
        merchantid: auth.merchantId,
        encryptkey: API_ENCRYPT_KEY,
    };
}

// First non-empty value among several possible field names.
function pick(row: Row, keys: string[]): string {
    for (const key of keys) {
        const value = row[key];

        if (value !== undefined && value !== null && String(value).trim() !== '') {
            return String(value).trim();
        }
    }

    return '';
}

function parseEnabled(raw: string): boolean {
    // Newly added terminals are enabled by default.
    if (raw === '') {
        return true;
    }

    return ['1', 'true', 'y', 'yes', 'enabled', 'active'].includes(raw.toLowerCase());
}

function extractRows(response: TerminalApiResponse): Row[] {
    for (const key of LIST_KEYS) {
        const value = response[key];

        if (Array.isArray(value)) {
            return value as Row[];
        }
    }

    const firstList = Object.values(response).find((value) => Array.isArray(value));

    return (firstList as Row[] | undefined) ?? [];
}

function mapTerminal(row: Row): Terminal {
    return {
        terminalId: pick(row, ['terminalid', 'terminalId', 'tid', 'terminalID']),
        description: pick(row, ['description', 'terminaldescription', 'desc']),
        enabled: parseEnabled(pick(row, ['enableflag', 'enableFlag', 'status', 'terminalstatus', 'isenabled'])),
        creationDate: pick(row, ['creationdate', 'creationDate', 'createdate', 'createddate', 'createdDate', 'datecreated']),
    };
}

const enableFlag = (enabled: boolean): string => (enabled ? '1' : '0');

// 4.3 Get Terminal List, newest first.
export async function getTerminalList(auth: TerminalAuth): Promise<Terminal[]> {
    let response: TerminalApiResponse;

    try {
        response = await postToMerchantApi<TerminalApiResponse>('getterminallist', baseBody(auth));
    } catch (error) {
        if (error instanceof ApiError && NO_RECORD_CODES.includes(error.code)) {
            return [];
        }

        throw error;
    }

    const rows = extractRows(response);

    // While developing, print the field NAMES of the first row (never the values).
    if (__DEV__ && rows.length > 0) {
        console.log(`[Terminals] first row fields: ${Object.keys(rows[0]).join(', ')}`);
    }

    return rows
        .map(mapTerminal)
        .filter((terminal) => terminal.terminalId !== '')
        .sort((a, b) => b.creationDate.localeCompare(a.creationDate));
}

// 4.1 Add Terminal.
export async function addTerminal(auth: TerminalAuth, values: TerminalFormValues): Promise<void> {
    await postToMerchantApi('addterminal', {
        ...baseBody(auth),
        terminalid: values.terminalId.trim(),
        description: values.description.trim(),
    });
}

// 4.2 Update Terminal: enable or disable.
// Sends the current description too, so the server never blanks it.
export async function setTerminalEnabled(
    auth: TerminalAuth,
    terminal: Terminal,
    enabled: boolean
): Promise<void> {
    await postToMerchantApi('updateterminal', {
        ...baseBody(auth),
        terminalid: terminal.terminalId,
        description: terminal.description,
        enableflag: enableFlag(enabled),
    });
}

// 4.2 Update Terminal: change the description.
// Sends the current enable flag too, so the status never changes by accident.
export async function updateTerminalDescription(
    auth: TerminalAuth,
    terminal: Terminal,
    description: string
): Promise<void> {
    await postToMerchantApi('updateterminal', {
        ...baseBody(auth),
        terminalid: terminal.terminalId,
        description: description.trim(),
        enableflag: enableFlag(terminal.enabled),
    });
}