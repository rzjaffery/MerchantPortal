// src/services/profile/profileService.ts
//
// MERCHANT PROFILE: "getmerchantprofile" for one merchant / branch / shop ID.
// Returns the business details and the USD / CDF wallet balances
// (converted by profileMapper.ts).
//
// Used by: login (name / email), My Profile, Dynamic QR (name / address),
// the static QR popup, the OTP screen (mobile number) and the Merchant
// screens (balances of each level, parent's name).
// Note: the server does not ask for a token here (see README, "Known issues").
// Calling it with a till's ID fails.

import { API_ENCRYPT_KEY } from '@/constants/api';
import { postToMerchantApi } from '@/services/api/apiClient';
import { mapMerchantProfile } from '@/services/profile/profileMapper';

import type {
    MerchantProfile,
    MerchantProfileApiResponse,
} from '@/types/profile';

// Retrieves the merchant's profile from the server.
export async function getMerchantProfile(
    merchantId: string
): Promise<MerchantProfile> {
    const response = await postToMerchantApi<MerchantProfileApiResponse>(
        'getmerchantprofile',
        {
            merchantid: merchantId,
            reason: 'MerchantAccountNumberUpdate',
            encryptkey: API_ENCRYPT_KEY,
        }
    );

    return mapMerchantProfile(response);
}