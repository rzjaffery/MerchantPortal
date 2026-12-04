// src/types/merchantTree.ts
//
// MERCHANT HIERARCHY TYPES: Merchant (1) -> Branch (2) -> Shop (3) -> Till (4).
// A merchant, branch and shop can each also have their own tills.
// Built by services/merchants/merchantTreeService.ts, kept in MerchantTreeContext.

// One merchant, branch, shop or till in the tree.
export interface MerchantNode {
    id: string;
    name: string;
    // "1" merchant, "2" branch, "3" shop, "4" till. Empty when unknown.
    type: string;
    parentId: string;
    // Server status code. "00" means enabled. Empty when the server didn't send one.
    status: string;
    address: string;
    mobileNumber: string;
    // IDs of the branches, shops and tills directly under this one.
    childIds: string[];
}

// Everything the logged-in user may see. The top (rootId) is always the
// user's own merchant ID, so a branch or shop user never sees its parent.
export interface MerchantTree {
    rootId: string;
    nodes: Record<string, MerchantNode>;
    // True when one of the two server calls failed, so some items may be missing.
    isPartial: boolean;
    // The logged-in user's own parent (for a branch or shop user), shown as a
    // name only. It is not part of "nodes", so it can never be opened.
    rootParent: MerchantParentInfo | null;
}

// Just enough to show "Parent Merchant: sharyar". Empty name = not known yet.
export interface MerchantParentInfo {
    id: string;
    name: string;
    // "1" merchant, "2" branch. Empty when unknown.
    type: string;
}
