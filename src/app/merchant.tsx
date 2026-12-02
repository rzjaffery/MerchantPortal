// src/app/merchant.tsx
//
// The logged-in user's own level: a merchant, branch, shop or till.
// Shows what is under it; tapping an item opens src/app/sub-merchant/[id].tsx.
// Nothing above the user's own level is shown.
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
