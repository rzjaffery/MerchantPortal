// src/services/merchants/merchantTreeService.ts
//
// Builds the Merchant -> Branch -> Shop -> Till tree for the logged-in user.
//
// Two server calls are combined, because each one sends part of the picture:
//   getmerchantdetail  "superMerchantInformation": the user's own level, its
//                      tills (merchantTillInformationList) with their status,
//                      and its branches / shops (merchantInformationList).
//   getmerchantlist    the branches and shops with their parentid
//                      (merchantlist, each with its own "submerchants").
//
// The server only accepts the user's own ID as parentid, so everything comes
// from these two calls. Nothing above the user's own level is ever shown.
import { API_ENCRYPT_KEY } from '@/constants/api';
import {
    ApiError,
    postToMerchantApi,
    type ApiResponse,
} from '@/services/api/apiClient';

import type { MerchantNode, MerchantTree } from '@/types/merchantTree';

// Who is calling. The screens fill this from useAuth().
export interface MerchantTreeAuth {
    username: string;
    token: string;
    userId: string;
    merchantId: string;
}

// "No records": the merchant has nothing under it. Not an error for us.
const NO_RECORDS_CODE = '71';

type Raw = Record<string, unknown>;
type RawResponse = ApiResponse & Raw;

// The server uses different names for the same thing in different lists,
// so each value is read from the first name that has a value.
const ID_KEYS = [
    'merchantid', 'merchantID', 'merchantId', 'superMerchantID', 'subMerchantID',
    'merchanttillID', 'branchID', 'branchid', 'shopID', 'shopid', 'tillID', 'tillid',
];
const NAME_KEYS = ['businessname', 'businessName', 'merchantname', 'name'];
const TYPE_KEYS = ['merchanttype', 'merchantType'];
const PARENT_KEYS = ['parentid', 'parentId', 'parentID'];
const STATUS_KEYS = ['merchantStatus', 'merchantstatus'];
const ADDRESS_KEYS = ['address'];
const MOBILE_KEYS = ['mobilenumber', 'mobileNumber'];

// Lists that hold QR codes, not branches / shops / tills.
const IGNORED_LISTS = ['tillqrInformationList'];

function readText(value: unknown): string {
    if (value === null || value === undefined) {
        return '';
    }

    return typeof value === 'string' || typeof value === 'number'
        ? String(value).trim()
        : '';
}

function pick(raw: Raw, keys: string[]): string {
    for (const key of keys) {
        const value = readText(raw[key]);

        if (value) {
            return value;
        }
    }

    return '';
}

// The IDs start with the type: merch..., brnch..., shop..., tills...
function typeFromId(id: string): string {
    const lower = id.toLowerCase();

    if (lower.startsWith('merch')) return '1';
    if (lower.startsWith('brnch') || lower.startsWith('branch')) return '2';
    if (lower.startsWith('shop')) return '3';
    if (lower.startsWith('till')) return '4';

    return '';
}

// e.g. "merchantTillInformationList" holds tills.
function typeFromListName(listName: string): string {
    const lower = listName.toLowerCase();

    if (lower.includes('till')) return '4';
    if (lower.includes('shop')) return '3';
    if (lower.includes('branch')) return '2';

    return '';
}

// Which parent types each type may have:
//   Branch (2) only under a Merchant (1)
//   Shop (3)   only under a Branch (2)
//   Till (4)   under a Merchant, a Branch or a Shop (each can have its own tills)
// Unknown types are allowed anywhere.
const ALLOWED_PARENT_TYPES: Record<string, string[]> = {
    '2': ['1'],
    '3': ['2'],
    '4': ['1', '2', '3'],
};

function isAllowedParent(childType: string, parentType: string): boolean {
    const allowed = ALLOWED_PARENT_TYPES[childType];

    if (!allowed || !parentType) {
        return true;
    }

    return allowed.includes(parentType);
}

// Collects nodes from any shape of server data and links them together.
class TreeBuilder {
    nodes: Record<string, MerchantNode> = {};

    // List names whose field names were already printed (development only).
    private loggedLists = new Set<string>();

    // IDs whose type disagreement was already printed (development only).
    private loggedConflicts = new Set<string>();

    // For each ID: the parentid the server sent, and every item it was found inside.
    private serverParents: Record<string, string> = {};
    private foundUnder: Record<string, string[]> = {};

    // Picks the parent that follows the hierarchy rules:
    // the server's parentid if it is allowed, otherwise the deepest allowed
    // item it was found inside (a shop's tills belong to the shop, not the merchant).
    private chooseParent(node: MerchantNode): string {
        const isAllowed = (parentId: string) => {
            const parent = this.nodes[parentId];
            return Boolean(parent) && isAllowedParent(node.type, parent.type);
        };

        const serverParent = this.serverParents[node.id];
        if (serverParent && isAllowed(serverParent)) {
            return serverParent;
        }

        const candidates = (this.foundUnder[node.id] ?? []).filter(isAllowed);
        candidates.sort(
            (a, b) => (Number(this.nodes[b].type) || 0) - (Number(this.nodes[a].type) || 0)
        );

        if (candidates.length > 0) {
            return candidates[0];
        }

        if (__DEV__ && (serverParent || this.foundUnder[node.id]?.length)) {
            console.warn(
                `[MerchantTree] Server data issue: ${node.id} ("${node.name}", type ${node.type}) ` +
                `has no allowed parent (a shop must be under a branch). It is not shown.`
            );
        }

        // Kept only so the "Parent" row can show it; not used for linking.
        return serverParent ?? '';
    }

    // Adds one item, then every list of items inside it (at any depth).
    add(raw: Raw, parentId: string, listName = ''): void {
        const id = pick(raw, ID_KEYS);

        if (!id) {
            return;
        }

        if (__DEV__ && listName && !this.loggedLists.has(listName)) {
            this.loggedLists.add(listName);
            console.log(`[MerchantTree] "${listName}" item fields: ${Object.keys(raw).join(', ')}`);
        }

        const node: MerchantNode = this.nodes[id] ?? {
            id,
            name: '',
            type: '',
            parentId: '',
            status: '',
            address: '',
            mobileNumber: '',
            childIds: [],
        };

        // The type: the ID prefix (tills..., brnch..., merch...) is trusted first,
        // because the server sometimes sends a till again as a branch (type 2).
        // That is a data problem on the server; it is printed so it can be reported.
        const idType = typeFromId(id);
        const serverType = pick(raw, TYPE_KEYS);

        if (__DEV__ && idType && serverType && serverType !== idType && !this.loggedConflicts.has(id)) {
            this.loggedConflicts.add(id);
            console.warn(
                `[MerchantTree] Server data issue: ${id} ("${pick(raw, NAME_KEYS)}") is sent as type ` +
                `${serverType} in "${listName || 'root'}", but its ID is type ${idType}. Shown as type ${idType}.`
            );
        }

        // Keep what is already known; fill in what is missing.
        node.name ||= pick(raw, NAME_KEYS);
        node.type = idType || node.type || serverType || typeFromListName(listName);
        node.status ||= pick(raw, STATUS_KEYS);
        node.address ||= pick(raw, ADDRESS_KEYS);
        node.mobileNumber ||= pick(raw, MOBILE_KEYS);

        // Remember every parent this item was found under. The best one is
        // chosen in build(), once everything is known. The server's own
        // parentid is remembered separately because it is trusted first.
        const serverParent = pick(raw, PARENT_KEYS);
        if (serverParent && serverParent !== id) {
            this.serverParents[id] = serverParent;
        }
        if (parentId && parentId !== id) {
            const seen = (this.foundUnder[id] ??= []);
            if (!seen.includes(parentId)) {
                seen.push(parentId);
            }
        }

        this.nodes[id] = node;

        for (const [key, value] of Object.entries(raw)) {
            if (!Array.isArray(value) || IGNORED_LISTS.includes(key)) {
                continue;
            }

            for (const child of value) {
                if (child && typeof child === 'object') {
                    this.add(child as Raw, id, key);
                }
            }
        }
    }

    // Links children to parents and keeps only what is under rootId.
    build(rootId: string, isPartial: boolean): MerchantTree {
        const linkable = new Set<string>();

        for (const node of Object.values(this.nodes)) {
            node.childIds = [];
            node.parentId = this.chooseParent(node);

            const parent = this.nodes[node.parentId];
            if (parent && isAllowedParent(node.type, parent.type)) {
                linkable.add(node.id);
            }
        }

        for (const node of Object.values(this.nodes)) {
            const parent = this.nodes[node.parentId];

            if (parent && linkable.has(node.id) && node.id !== rootId && !parent.childIds.includes(node.id)) {
                parent.childIds.push(node.id);
            }
        }

        // Walk down from the user's own level. Anything not reached
        // (for example a parent) is left out.
        const visible: Record<string, MerchantNode> = {};
        const queue = [rootId];

        while (queue.length > 0) {
            const id = queue.shift() as string;
            const node = this.nodes[id];

            if (!node || visible[id]) {
                continue;
            }

            visible[id] = node;
            queue.push(...node.childIds);
        }

        // The user's own parent: only its ID, name and type, so a branch or
        // shop user can see who their merchant / branch is. Nothing else.
        const root = this.nodes[rootId];
        const parentId = root?.parentId ?? '';
        const parent = parentId ? this.nodes[parentId] : undefined;

        const rootParent = parentId
            ? {
                id: parentId,
                name: parent?.name ?? '',
                type: parent?.type || typeFromId(parentId) || (root?.type === '2' ? '1' : root?.type === '3' ? '2' : ''),
            }
            : null;

        return { rootId, nodes: visible, isPartial, rootParent };
    }
}

async function fetchDetail(auth: MerchantTreeAuth): Promise<Raw | null> {
    const response = await postToMerchantApi<RawResponse>('getmerchantdetail', {
        username: auth.username,
        token: auth.token,
        userid: auth.userId,
        reason: 'MERCHANTPORTAL',
        encryptkey: API_ENCRYPT_KEY,
    });

    const info =
        response.superMerchantInformation ??
        response.subMerchantInformation ??
        response.merchantInformation ??
        null;

    return info && typeof info === 'object' ? (info as Raw) : null;
}

async function fetchList(auth: MerchantTreeAuth): Promise<Raw[]> {
    try {
        const response = await postToMerchantApi<RawResponse>('getmerchantlist', {
            username: auth.username,
            token: auth.token,
            userid: auth.userId,
            // The server only accepts the logged-in user's own ID here.
            parentid: auth.merchantId,
            encryptkey: API_ENCRYPT_KEY,
        });

        return Array.isArray(response.merchantlist) ? (response.merchantlist as Raw[]) : [];
    } catch (error) {
        if (error instanceof ApiError && error.code === NO_RECORDS_CODE) {
            return [];
        }

        throw error;
    }
}

// Loads the whole tree under the logged-in user.
export async function loadMerchantTree(auth: MerchantTreeAuth): Promise<MerchantTree> {
    const [detail, list] = await Promise.allSettled([fetchDetail(auth), fetchList(auth)]);

    // Both failed: nothing to show.
    if (detail.status === 'rejected' && list.status === 'rejected') {
        throw detail.reason;
    }

    const builder = new TreeBuilder();

    // The user's own level always exists, even if the server sends nothing.
    builder.add({ merchantid: auth.merchantId }, '');

    if (detail.status === 'fulfilled' && detail.value) {
        builder.add(detail.value, '');
    }

    if (list.status === 'fulfilled') {
        for (const item of list.value) {
            builder.add(item, auth.merchantId, 'merchantlist');
        }
    }

    const isPartial = detail.status === 'rejected' || list.status === 'rejected';

    return builder.build(auth.merchantId, isPartial);
}
