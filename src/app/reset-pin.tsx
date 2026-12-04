// src/app/reset-pin.tsx
//
// RESET PIN, STEP 1 (route "/reset-pin"). Opened from My Profile.
//
// Uses the shared OTP screen (components/common/OtpRequestScreen.tsx):
// it sends an OTP to the merchant's registered mobile number ("createotp"),
// then opens step 2, /update-pin, with that mobile number.
// With USE_DUMMY_OTP = true (constants/api.ts) no SMS is sent.

import { useRouter } from 'expo-router';

import OtpRequestScreen from '@/components/common/OtpRequestScreen';

import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { sendPinOtp } from '@/services/credentials/credentialsService';

export default function ResetPinScreen() {
    const router = useRouter();
    const { user, accessToken } = useAuth();
    const { t } = useLanguage();

    return (
        <OtpRequestScreen
            title={t('resetPin')}
            send={(mobile) =>
                sendPinOtp(user?.username ?? '', accessToken ?? '', mobile)
            }
            onSent={(mobile) =>
                router.push({ pathname: '/update-pin', params: { mobile } })
            }
        />
    );
}
