// src/services/profile/profileMapper.ts
//
// Turns the server's profile answer into the MerchantProfile the screens use.
// Empty values become '', balances in cents are divided by 100,
// the name falls back from "first last" to merchant name to "Merchant".

import type {
    MerchantProfile,
    MerchantProfileApiResponse,
} from '@/types/profile';

// The server sends null for missing values. Turn those into
// empty text, and remove extra spaces.
function clean(value: string | null | undefined): string {
    return (value ?? '').trim();
}

// The server sends money in cents (1085444 means 10,854.44).
function toAmount(value: string | null | undefined): number {
    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed / 100 : 0;
}

// Converts the server's answer into the shape our screens use.
export function mapMerchantProfile(
    response: MerchantProfileApiResponse
): MerchantProfile {
    // "First Last", or the merchant name, or a safe default.
    const fullName =
        [clean(response.firstname), clean(response.lastname)]
            .filter(Boolean)
            .join(' ') ||
        clean(response.merchantname) ||
        'Merchant';

    const wallets = response.walletsAndLinkedAccounts;

    return {
        merchantId: clean(response.merchantid),
        merchantCode: clean(response.merchantcode),
        merchantType: clean(response.merchanttype),
        parentId: clean(response.parentid),
        fullName,
        merchantName: clean(response.merchantname),
        businessName: clean(response.businessname),
        email: clean(response.emailaddress),
        mobileNumber: clean(response.mobilenumber),
        city: clean(response.city),
        country: clean(response.country),
        address: clean(response.address),
        usdBalance: toAmount(wallets?.walletUSDBalance),
        cdfBalance: toAmount(wallets?.walletCDFBalance),
    };
}