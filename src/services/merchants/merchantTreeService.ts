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

// Merchant (1) -> Branch (2) -> Shop (3) -> Till (4): a child must be further
// down than its parent, so a parent can never appear as a child.
// Unknown types are allowed.
function isBelow(childType: string, parentType: string): boolean {
    const child = Number(childType);
    const parent = Number(parentType);

    if (!childType || !parentType || !Number.isFinite(child) || !Number.isFinite(parent)) {
        return true;
    }

    return child > parent;
}

// Collects nodes from any shape of server data and links them together.
class TreeBuilder {
    nodes: Record<string, MerchantNode> = {};

    // List names whose field names were already printed (development only).
    private loggedLists = new Set<string>();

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

        // Keep what is already known; fill in what is missing.
        node.name ||= pick(raw, NAME_KEYS);
        node.type ||= pick(raw, TYPE_KEYS) || typeFromId(id) || typeFromListName(listName);
        node.status ||= pick(raw, STATUS_KEYS);
        node.address ||= pick(raw, ADDRESS_KEYS);
        node.mobileNumber ||= pick(raw, MOBILE_KEYS);

        // The server's own parentid wins over where the item was found.
        const serverParent = pick(raw, PARENT_KEYS);
        if (serverParent && serverParent !== id) {
            node.parentId = serverParent;
        } else if (!node.parentId && parentId !== id) {
            node.parentId = parentId;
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
        for (const node of Object.values(this.nodes)) {
            node.childIds = [];
        }

        for (const node of Object.values(this.nodes)) {
            const parent = this.nodes[node.parentId];

            if (
                parent &&
                node.id !== rootId &&
                isBelow(node.type, parent.type) &&
                !parent.childIds.includes(node.id)
            ) {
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

        return { rootId, nodes: visible, isPartial };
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
