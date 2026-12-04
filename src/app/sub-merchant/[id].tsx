// src/app/sub-merchant/[id].tsx
//
// SUB-MERCHANT SCREEN (route "/sub-merchant/<id>", e.g. /sub-merchant/brnch0000000000000781).
//
// A branch, shop or till under the logged-in user, opened by tapping it on the
// Merchant screen or on another level. "[id]" in the file name means the ID is
// part of the address; useLocalSearchParams() reads it.
//
// Same layout as the Merchant screen (components/merchant/MerchantNodeView.tsx),
// with a back arrow and the type ("Branch", "Shop", "Till / Terminal") as the title.
// An ID that is not in the user's own tree shows "not available", so typing a
// parent's ID can't show its data.

import { StyleSheet, View } from 'react-native';

import { useLocalSearchParams, useRouter } from 'expo-router';

import AppHeader from '@/components/common/AppHeader';
import MerchantNodeView from '@/components/merchant/MerchantNodeView';

import { useLanguage } from '@/context/LanguageContext';
import { useMerchantTree } from '@/context/MerchantTreeContext';
import { useThemedStyles } from '@/context/ThemeContext';

import type { AppColors } from '@/theme/colors';
import { merchantTypeKey } from '@/utils/merchantType';

export default function SubMerchantScreen() {
    const styles = useThemedStyles(createStyles);

    const router = useRouter();
    const { t } = useLanguage();
    const { getNode } = useMerchantTree();

    const { id } = useLocalSearchParams<{ id: string }>();
    const nodeId = typeof id === 'string' ? id : '';

    // Header: "Branch", "Shop" or "Till / Terminal".
    const typeKey = merchantTypeKey(getNode(nodeId)?.type ?? '');
    const title = typeKey ? t(typeKey) : t('merchant');

    return (
        <View style={styles.screen}>
            <AppHeader title={title} leftIcon="back" onLeftPress={() => router.back()} />

            <MerchantNodeView nodeId={nodeId} />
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
