// src/components/common/AppDrawer.tsx
//
// BURGER MENU (the drawer that slides in from the left).
//
// Opened and closed through DrawerContext (useDrawer().openDrawer); this file
// only draws it. Shows the logo, the menu, and at the bottom the merchant ID and
// username of the logged-in user.
//
// The menu is the "menuItems" list below. Items with a "route" open that screen;
// items without one show "Soon" and can't be tapped. Many website menu items are
// commented out because they are not built for mobile yet.
// To add a screen to the menu: create it in src/app/, register it in
// _layout.tsx, then add an entry here with its route.
//
// Navigation rules (the same as BottomNavBar), so Back always leads to Home:
//   - Home:             close every screen above the dashboard.
//   - From the dashboard: open the screen on top of it.
//   - From another menu screen: replace it, so Home stays underneath.

import { useEffect, useState } from 'react';

import {
    Animated,
    Dimensions,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';

import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

import type { AppColors } from '@/theme/colors';
import { useAppTheme, useThemedStyles } from '@/context/ThemeContext';
import { radius, spacing } from '@/theme/metrics';
import { fontFamilies } from '@/theme/typography';

// The drawer covers most of the screen width, up to 320.
const PANEL_WIDTH = Math.min(320, Dimensions.get('window').width * 0.82);

// The menu. Items with a "route" open a screen. The rest show "Soon".
const menuItems = [
    {
        label: 'Home',
        route: '/dashboard',
        icon: { ios: 'house', android: 'home', web: 'home' },
    },
    // {
    //     label: 'Wallets And Accounts',
    //     icon: {
    //         ios: 'creditcard',
    //         android: 'account_balance_wallet',
    //         web: 'account_balance_wallet',
    //     },
    // },
    // {
    //     label: 'Wallet To Account Push Pull',
    //     icon: {
    //         ios: 'arrow.left.arrow.right',
    //         android: 'swap_horiz',
    //         web: 'swap_horiz',
    //     },
    // },
    {
        label: 'Merchant Profile',
        route: '/merchant',
        icon: { ios: 'storefront', android: 'storefront', web: 'storefront' },
    },
    // {
    //     label: 'Wallet To Wallet Push Pull',
    //     icon: {
    //         ios: 'arrow.left.arrow.right',
    //         android: 'swap_horiz',
    //         web: 'swap_horiz',
    //     },
    // },
    {
        label: 'Transactions',
        route: '/transactions',
        icon: {
            ios: 'list.bullet.rectangle',
            android: 'receipt_long',
            web: 'receipt_long',
        },
    },
    // {
    //     label: 'illicocash Reporting',
    //     icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
    // },
    // {
    //     label: 'Bulk Payment',
    //     icon: { ios: 'banknote', android: 'payments', web: 'payments' },
    // },
    // {
    //     label: 'Bulk Payment Checker',
    //     icon: {
    //         ios: 'checkmark.circle',
    //         android: 'check_circle',
    //         web: 'check_circle',
    //     },
    // },
    // {
    //     label: 'Bulk Payment Approver',
    //     icon: {
    //         ios: 'checkmark.shield',
    //         android: 'verified_user',
    //         web: 'verified_user',
    //     },
    // },
    // {
    //     label: 'Portal QR',
    //     icon: { ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' },
    // },
    // {
    //     label: 'Register Employee Excel',
    //     icon: {
    //         ios: 'person.badge.plus',
    //         android: 'group_add',
    //         web: 'group_add',
    //     },
    // },
    {
        label: 'TID Configuration',
        route: 'terminals',
        icon: {
            ios: 'desktopcomputer',
            android: 'point_of_sale',
            web: 'point_of_sale',
        },
    },
    {
        label: 'Dynamic QR',
        route: '/dynamic-qr',
        icon: { ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' },
    },
    // {
    //     label: 'Dynamic Payment Via Mobile',
    //     icon: { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
    // },
    // {
    //     label: 'Payment via Mobile Number',
    //     icon: { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
    // },
    {
        label: 'Merchant Payment History',
        route: '/qr-payment-log',
        icon: { ios: 'list.bullet', android: 'list_alt', web: 'list_alt' },
    },
    // {
    //     label: 'Wallet Sweeping Batch Summary',
    //     icon: {
    //         ios: 'arrow.triangle.2.circlepath',
    //         android: 'sync_alt',
    //         web: 'sync_alt',
    //     },
    // },
    // {
    //     label: 'Per Transaction Wallet Sweep',
    //     icon: {
    //         ios: 'arrow.triangle.2.circlepath',
    //         android: 'sync_alt',
    //         web: 'sync_alt',
    //     },
    // },
] as const;

interface AppDrawerProps {
    visible: boolean;
    onClose: () => void;
}

export default function AppDrawer({ visible, onClose }: AppDrawerProps) {
    const { colors } = useAppTheme();
    const styles = useThemedStyles(createStyles);

    const router = useRouter();
    const pathname = usePathname();
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const { t } = useLanguage();

    const [query, setQuery] = useState('');

    // The panel's horizontal position. It starts off-screen on the left.
    const [translateX] = useState(() => new Animated.Value(-PANEL_WIDTH));

    // Slide the panel in each time the drawer opens.
    useEffect(() => {
        if (visible) {
            translateX.setValue(-PANEL_WIDTH);

            Animated.timing(translateX, {
                toValue: 0,
                duration: 220,
                useNativeDriver: true,
            }).start();
        }
    }, [visible, translateX]);

    const visibleItems = menuItems.filter((item) =>
        item.label.toLowerCase().includes(query.trim().toLowerCase())
    );

    function handleClose() {
        setQuery('');
        onClose();
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={handleClose}
        >
            <View style={styles.overlay}>
                <Animated.View
                    style={[
                        styles.panel,
                        {
                            paddingTop: insets.top + spacing.md,
                            paddingBottom: insets.bottom + spacing.md,
                            transform: [{ translateX }],
                        },
                    ]}
                >
                    {/* Logo and app name */}
                    <View style={styles.header}>
                        <Image
                            source={require('@/assets/images/illico_cash.png')}
                            style={styles.logo}
                            contentFit="contain"
                            accessibilityLabel="Merchant Portal logo"
                        />

                        <Text style={styles.appName}>
                            Merchant Portal
                        </Text>
                        {/* Burger button: closes the drawer */}
                        <Pressable
                            onPress={handleClose}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="Close menu"
                            style={styles.closeButton}
                        >
                            <SymbolView
                                name={{ ios: 'line.3.horizontal', android: 'menu', web: 'menu' }}
                                size={24}
                                tintColor={colors.text.primary}
                            />
                        </Pressable>
                    </View>

                    {/*/!* Search *!/*/}
                    {/*<View style={styles.searchBox}>*/}
                    {/*    <SymbolView*/}
                    {/*        name={{*/}
                    {/*            ios: 'magnifyingglass',*/}
                    {/*            android: 'search',*/}
                    {/*            web: 'search',*/}
                    {/*        }}*/}
                    {/*        size={18}*/}
                    {/*        tintColor={colors.text.secondary}*/}
                    {/*    />*/}

                    {/*    <TextInput*/}
                    {/*        style={styles.searchInput}*/}
                    {/*        value={query}*/}
                    {/*        onChangeText={setQuery}*/}
                    {/*        placeholder={t('search')}*/}
                    {/*        placeholderTextColor={colors.text.secondary}*/}
                    {/*        autoCorrect={false}*/}
                    {/*        autoCapitalize="none"*/}
                    {/*    />*/}
                    {/*</View>*/}

                    {/* Menu */}
                    <ScrollView
                        style={styles.menu}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {visibleItems.map((item) => {
                            const route = 'route' in item ? item.route : null;
                            const selected = route !== null && pathname === route;

                            return (
                                <Pressable
                                    key={item.label}
                                    disabled={route === null}
                                    onPress={() => {
                                        handleClose();

                                        if (route === null || selected) {
                                            return;
                                        }

                                        if (route === '/dashboard') {
                                            // Going Home: close every screen
                                            // above it instead of adding one.
                                            router.dismissTo('/dashboard');
                                        } else if (pathname === '/dashboard') {
                                            // From Home: open on top of it,
                                            // so Back returns to Home.
                                            router.push(
                                                route as Parameters<
                                                    typeof router.push
                                                >[0]
                                            );
                                        } else {
                                            // From another menu screen: swap it,
                                            // so Home stays directly underneath.
                                            router.replace(
                                                route as Parameters<
                                                    typeof router.replace
                                                >[0]
                                            );
                                        }
                                    }}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected }}
                                    style={[
                                        styles.menuRow,
                                        selected && styles.menuRowSelected,
                                    ]}
                                >
                                    <SymbolView
                                        name={item.icon}
                                        size={20}
                                        tintColor={
                                            selected
                                                // Dark text on the yellow row,
                                                // in both light and dark mode.
                                                ? colors.brand.onPrimary
                                                : route === null
                                                    ? colors.text.secondary
                                                    : colors.text.primary
                                        }
                                    />

                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.menuLabel,
                                            route === null &&
                                            styles.menuLabelMuted,
                                            selected &&
                                            styles.menuLabelSelected,
                                        ]}
                                    >
                                        {item.label}
                                    </Text>

                                    {route === null ? (
                                        <Text style={styles.soonTag}>
                                            {t('soon')}
                                        </Text>
                                    ) : null}
                                </Pressable>
                            );
                        })}

                        {visibleItems.length === 0 ? (
                            <Text style={styles.noResults}>
                                {t('noMenuResults')}
                            </Text>
                        ) : null}
                    </ScrollView>

                    {/* Footer */}
                    {user?.merchantId ? (
                        <Text style={styles.footerText}>
                            {t('merchantId')}: {user.merchantId}
                        </Text>
                    ) : null}
                    {user?.username ?(
                        <Text style={styles.footerText}>
                            {t('username')}: {user.username}
                        </Text>
                    ): null}
                </Animated.View>

                {/* Tapping the dark area closes the drawer */}
                <Pressable
                    style={styles.backdrop}
                    onPress={handleClose}
                    accessibilityRole="button"
                    accessibilityLabel="Close menu"
                />
            </View>
        </Modal>
    );
}

// Styles are built from the current colours, so they follow light or dark mode.
const createStyles = (colors: AppColors) =>
    StyleSheet.create({
        overlay: {
            flex: 1,
            flexDirection: 'row',
            backgroundColor: 'rgba(23, 26, 33, 0.45)',
        },

        panel: {
            width: PANEL_WIDTH,
            backgroundColor: colors.surface,
            paddingHorizontal: spacing.md,
        },

        backdrop: {
            flex: 1,
        },

        header: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingHorizontal: spacing.sm,
            marginBottom: spacing.lg,
        },

        logo: {
            width: 44,
            height: 44,
        },

        appName: {
            flex: 1,
            fontFamily: fontFamilies.semiBold,
            fontSize: 16,
            color: colors.text.primary,
        },

        closeButton: {
            width: 40,
            height: 40,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
        },

        searchBox: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            height: 44,
            paddingHorizontal: spacing.md,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.background,
            marginBottom: spacing.md,
        },

        searchInput: {
            flex: 1,
            fontFamily: fontFamilies.regular,
            fontSize: 14,
            color: colors.text.primary,
            paddingVertical: 0,
        },

        menu: {
            flex: 1,
        },

        menuRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            minHeight: 48,
            paddingHorizontal: spacing.md,
            borderRadius: radius.md,
        },

        menuRowSelected: {
            backgroundColor: colors.brand.primary,
        },

        menuLabel: {
            flex: 1,
            fontFamily: fontFamilies.medium,
            fontSize: 13,
            color: colors.text.primary,
        },

        menuLabelSelected: {
            color: colors.brand.onPrimary,
        },

        menuLabelMuted: {
            color: colors.text.secondary,
        },

        soonTag: {
            fontFamily: fontFamilies.medium,
            fontSize: 10,
            color: colors.text.secondary,
        },

        noResults: {
            fontFamily: fontFamilies.regular,
            fontSize: 13,
            color: colors.text.secondary,
            textAlign: 'center',
            marginTop: spacing.xl,
        },

        footerText: {
            fontFamily: fontFamilies.regular,
            fontSize: 11,
            color: colors.text.secondary,
            paddingHorizontal: spacing.sm,
            paddingTop: spacing.md,
        },
    });
