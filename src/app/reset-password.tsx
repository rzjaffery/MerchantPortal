// src/app/reset-password.tsx
//
// RESET PASSWORD, STEP 1 (route "/reset-password"). Opened from My Profile.
//
// Uses the shared OTP screen (components/common/OtpRequestScreen.tsx), then
// opens step 2, /update-password.
// The server has no OTP for passwords yet, so this step is always a dummy
// (sendPasswordOtp in services/credentials/credentialsService.ts).

import { useRouter } from 'expo-router';

import OtpRequestScreen from '@/components/common/OtpRequestScreen';

import { useLanguage } from '@/context/LanguageContext';
import { sendPasswordOtp } from '@/services/credentials/credentialsService';

export default function ResetPasswordScreen() {
    const router = useRouter();
    const { t } = useLanguage();

    return (
        <OtpRequestScreen
            title={t('resetPassword')}
            send={() => sendPasswordOtp()}
            onSent={(mobile) =>
                router.push({
                    pathname: '/update-password',
                    params: { mobile },
                })
            }
        />
    );
}
