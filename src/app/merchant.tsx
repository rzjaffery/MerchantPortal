// src/app/merchant.tsx
//
// MERCHANT SCREEN (route "/merchant"). Opened from the drawer ("Merchant Profile").
//
// Shows the logged-in user's OWN level of the hierarchy:
//   Merchant (1) -> Branch (2) -> Shop (3) -> Till (4)
// A merchant user sees the merchant; a branch user sees their branch; and so on.
// Below it: the branches / shops / tills directly under it. Tapping one opens
// src/app/sub-merchant/[id].tsx, one level down. Nothing ABOVE the user's own
// level can be opened (a branch user only sees their parent merchant's name).
//
// All the layout and logic is in components/merchant/MerchantNodeView.tsx,
// which this screen shares with the sub-merchant screen.
// Header: burger icon opens the drawer menu.

import { StyleSheet, View } from 'react-native';

import AppHeader from '@/components/common/AppHeader';
import MerchantNodeView from '@/components/merchant/MerchantNodeView';

import { useAuth } from '@/context/AuthContext';
import { useDrawer } from '@/context/DrawerContext';
import { useLanguage } from '@/context/LanguageContext';
import { useThemedStyles } from '@/context/ThemeContext';

import type { AppColors } from '@/theme/colors';

export default function MerchantScreen() {
    const styles = useThemedStyles(createStyles);

    const { user } = useAuth();
    const { t } = useLanguage();
    const { openDrawer } = useDrawer();

    return (
        <View style={styles.screen}>
            <AppHeader title={t('merchant')} leftIcon="menu" onLeftPress={openDrawer} />

            <MerchantNodeView nodeId={user?.merchantId ?? ''} />
        </View>
    );
}

// Styles are built from the current colours, so they follow light or dark mode.
const createStyles = (colors: AppColors) =>
    StyleSheet.create({
        screen: {
            flex: 1,
            backgroundColor: colors.background,
        },
    });
