// src/components/merchant/MerchantNodeView.tsx
//
// ONE LEVEL OF THE MERCHANT HIERARCHY, shared by app/merchant.tsx (the user's
// own level) and app/sub-merchant/[id].tsx (any level under it).
//
// Shows, top to bottom:
//   - Name, type (Merchant / Branch / Shop / Till) and status (Enabled / Disabled)
//   - USD and CDF wallet balances (not for tills), from getMerchantProfile(id)
//   - Details: type, parent (branches and shops only), business name, ID,
//     email, mobile number, address
//   - The branches, shops and tills directly under it, grouped. Tapping one
//     opens /sub-merchant/<its id>, the same view one level down.
// Pull down to refresh (reloads the tree and the balances).
//
// Where the data comes from:
//   - The tree (who is under whom, names, statuses) from MerchantTreeContext,
//     loaded once by services/merchants/merchantTreeService.ts.
//   - Balances / email per level from getMerchantProfile.
//   - The parent's name from the tree; if it isn't there, from the parent's profile.
// An ID that is not in the user's own tree shows "not available".

import { useCallback, useEffect, useState } from 'react';

import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import AppButton from '@/components/common/AppButton';
import AppCard from '@/components/common/AppCard';

import { useLanguage } from '@/context/LanguageContext';
import { useMerchantTree } from '@/context/MerchantTreeContext';
import { useAppTheme, useThemedStyles } from '@/context/ThemeContext';

import { getMerchantProfile } from '@/services/profile/profileService';

import type { TranslationKey } from '@/i18n/translations';
import type { MerchantNode } from '@/types/merchantTree';
import type { MerchantProfile } from '@/types/profile';

import type { AppColors } from '@/theme/colors';
import { radius, spacing } from '@/theme/metrics';
import { fontFamilies } from '@/theme/typography';
import { merchantTypeKey } from '@/utils/merchantType';

// Icon names for each platform.
const icons = {
    merchant: { ios: 'building.columns', android: 'account_balance', web: 'account_balance' },
    branch: { ios: 'building.2', android: 'apartment', web: 'apartment' },
    shop: { ios: 'storefront', android: 'storefront', web: 'storefront' },
    till: { ios: 'desktopcomputer', android: 'point_of_sale', web: 'point_of_sale' },
    chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
    store: { ios: 'storefront', android: 'storefront', web: 'storefront' },
    badge: { ios: 'person.text.rectangle', android: 'badge', web: 'badge' },
    mail: { ios: 'envelope', android: 'mail', web: 'mail' },
    call: { ios: 'phone', android: 'call', web: 'call' },
    place: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
} as const;

function iconForType(type: string) {
    if (type === '1') return icons.merchant;
    if (type === '2') return icons.branch;
    if (type === '3') return icons.shop;
    return icons.till;
}

// The groups shown under a node, in this order. "" = type not known.
const childGroups: { type: string; titleKey: TranslationKey }[] = [
    { type: '2', titleKey: 'branches' },
    { type: '3', titleKey: 'shops' },
    { type: '4', titleKey: 'tills' },
    { type: '', titleKey: 'otherSubMerchants' },
];

// Formats money with two decimals, e.g. 10,854.44
function formatAmount(amount: number): string {
    return amount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

interface MerchantNodeViewProps {
    // The merchant, branch, shop or till to show.
    nodeId: string;
}

export default function MerchantNodeView({ nodeId }: MerchantNodeViewProps) {
    const { colors } = useAppTheme();
    const styles = useThemedStyles(createStyles);

    const router = useRouter();
    const { t } = useLanguage();
    const { tree, isLoading, error, ensureLoaded, reload, getNode } = useMerchantTree();

    // Balances, email, etc. come from the profile call.
    const [profile, setProfile] = useState<MerchantProfile | null>(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileError, setProfileError] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const node = getNode(nodeId);
    // Tills have no wallet of their own on the website, so no profile call.
    const isTill = node?.type === '4';

    useEffect(() => {
        ensureLoaded();
    }, [ensureLoaded]);

    /* ---------- Parent (shown for branches and shops only) ---------- */

    const nodeTypeForParent = node?.type || profile?.merchantType || '';
    const showsParent = nodeTypeForParent === '2' || nodeTypeForParent === '3';
    const rootParent = tree?.rootParent ?? null;
    const isOwnLevel = tree?.rootId === nodeId;

    // Where the parent ID comes from: the tree, or (for the user's own level)
    // the parent the server sent, or the profile.
    const parentId =
        node?.parentId || (isOwnLevel ? rootParent?.id ?? '' : '') || profile?.parentId || '';
    const parentInTree = parentId ? tree?.nodes[parentId] ?? null : null;
    const parentFromServer = rootParent && rootParent.id === parentId ? rootParent : null;

    const knownParentName = parentInTree?.name || parentFromServer?.name || '';
    const knownParentType = parentInTree?.type || parentFromServer?.type || '';

    // Only when the name isn't known: ask the profile for the parent's name.
    const [fetchedParent, setFetchedParent] = useState<{ id: string; name: string; type: string } | null>(null);

    useEffect(() => {
        if (!showsParent || !parentId || knownParentName || fetchedParent?.id === parentId) {
            return;
        }

        let isActive = true;

        getMerchantProfile(parentId)
            .then((parentProfile) => {
                if (isActive) {
                    setFetchedParent({
                        id: parentId,
                        name: parentProfile.businessName || parentProfile.merchantName,
                        type: parentProfile.merchantType,
                    });
                }
            })
            .catch(() => {
                // Not critical: the row then shows the parent's ID.
            });

        return () => {
            isActive = false;
        };
    }, [showsParent, parentId, knownParentName, fetchedParent?.id]);

    const loadProfile = useCallback(async () => {
        if (!nodeId || isTill) {
            return;
        }

        setProfileLoading(true);
        setProfileError(false);

        try {
            setProfile(await getMerchantProfile(nodeId));
        } catch {
            setProfileError(true);
        } finally {
            setProfileLoading(false);
        }
    }, [nodeId, isTill]);

    // Wait until the tree says this node is allowed before asking for its profile.
    useEffect(() => {
        if (node) {
            void loadProfile();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nodeId, node !== null, loadProfile]);

    async function handleRefresh() {
        setIsRefreshing(true);
        await Promise.all([reload(), loadProfile()]);
        setIsRefreshing(false);
    }

    function typeLabel(type: string): string {
        const key = merchantTypeKey(type);
        return key ? t(key) : '';
    }

    function statusLabel(status: string): { text: string; color: string } | null {
        if (!status) {
            return null;
        }

        return status === '00'
            ? { text: t('statusEnabled'), color: colors.status.success }
            : { text: t('statusDisabled'), color: colors.status.error };
    }

    function openChild(child: MerchantNode) {
        router.push(`/sub-merchant/${child.id}` as Parameters<typeof router.push>[0]);
    }

    /* ---------- Loading / error / not allowed ---------- */

    if (!tree) {
        return (
            <View style={styles.stateContainer}>
                {error ? (
                    <>
                        <Text style={styles.errorText}>
                            {error || t('subMerchantsLoadFailed')}
                        </Text>
                        <AppButton
                            title={t('tryAgain')}
                            variant="outline"
                            onPress={() => void reload()}
                        />
                    </>
                ) : (
                    <>
                        <ActivityIndicator size="large" color={colors.brand.primary} />
                        <Text style={styles.mutedText}>{t('loadingProfile')}</Text>
                    </>
                )}
            </View>
        );
    }

    if (!node) {
        // Not in the user's own tree (for example a parent): never shown.
        return (
            <View style={styles.stateContainer}>
                <Text style={styles.mutedText}>{t('merchantNotAvailable')}</Text>
            </View>
        );
    }

    /* ---------- The node ---------- */

    const nodeType = node.type || profile?.merchantType || '';
    const status = statusLabel(node.status);

    const children = node.childIds
        .map((id) => tree.nodes[id])
        .filter((child): child is MerchantNode => Boolean(child));

    const groups = childGroups
        .map((group) => ({
            ...group,
            items: children
                .filter((child) =>
                    group.type === ''
                        ? !['2', '3', '4'].includes(child.type)
                        : child.type === group.type
                )
                .sort((a, b) => a.name.localeCompare(b.name)),
        }))
        .filter((group) => group.items.length > 0);

    // The parent's name (or its ID while the name isn't known).
    const fetchedForThis = fetchedParent?.id === parentId ? fetchedParent : null;
    const parentName = knownParentName || fetchedForThis?.name || '';
    const parentType =
        knownParentType ||
        fetchedForThis?.type ||
        (nodeType === '2' ? '1' : nodeType === '3' ? '2' : '');
    const parentLabel =
        parentType === '1'
            ? t('parentMerchant')
            : parentType === '2'
                ? t('parentBranch')
                : t('parentLabel');

    // Rows with no value are left out.
    const infoRows = [
        { key: 'type', icon: icons.store, label: t('merchantType'), value: typeLabel(nodeType) },
        {
            key: 'parent',
            icon: parentType === '2' ? icons.branch : icons.merchant,
            label: parentLabel,
            value: showsParent ? parentName || parentId : '',
        },
        { key: 'business', icon: icons.store, label: t('businessName'), value: profile?.businessName || node.name },
        { key: 'id', icon: icons.badge, label: t('merchantId'), value: node.id },
        { key: 'email', icon: icons.mail, label: t('email'), value: profile?.email ?? '' },
        { key: 'mobile', icon: icons.call, label: t('mobileNumber'), value: profile?.mobileNumber || node.mobileNumber },
        { key: 'address', icon: icons.place, label: t('address'), value: profile?.address || node.address },
    ].filter((row) => row.value !== '');

    return (
        <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
                <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => void handleRefresh()}
                    colors={[colors.brand.primary]}
                    tintColor={colors.brand.primary}
                />
            }
        >
            {/* Name, type and status */}
            <View style={styles.titleBox}>
                <Text style={styles.title} numberOfLines={2}>
                    {node.name || profile?.businessName || node.id}
                </Text>

                <View style={styles.titleMetaRow}>
                    {typeLabel(nodeType) ? (
                        <Text style={styles.typeText}>{typeLabel(nodeType)}</Text>
                    ) : null}

                    {status ? (
                        <View style={styles.statusPill}>
                            <Text style={[styles.statusText, { color: status.color }]}>
                                {status.text}
                            </Text>
                        </View>
                    ) : null}
                </View>
            </View>

            {tree.isPartial ? (
                <Text style={styles.warningText}>{t('merchantTreePartial')}</Text>
            ) : null}

            {/* Wallet balances (not for tills) */}
            {!isTill ? (
                profileLoading && !profile ? (
                    <View style={styles.balanceLoading}>
                        <ActivityIndicator color={colors.brand.primary} />
                    </View>
                ) : profileError && !profile ? (
                    <View style={styles.balanceLoading}>
                        <Text style={styles.errorText}>{t('balanceLoadFailed')}</Text>
                        <AppButton
                            title={t('tryAgain')}
                            variant="outline"
                            onPress={() => void loadProfile()}
                        />
                    </View>
                ) : profile ? (
                    <View style={styles.balanceGrid}>
                        <AppCard style={styles.balanceCard}>
                            <Text style={styles.balanceLabel}>{t('usdBalance')}</Text>
                            <Text
                                style={styles.balanceValue}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.6}
                            >
                                {formatAmount(profile.usdBalance)}
                            </Text>
                        </AppCard>

                        <AppCard style={styles.balanceCard}>
                            <Text style={styles.balanceLabel}>{t('cdfBalance')}</Text>
                            <Text
                                style={styles.balanceValue}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.6}
                            >
                                {formatAmount(profile.cdfBalance)}
                            </Text>
                        </AppCard>
                    </View>
                ) : null
            ) : null}

            {/* Details */}
            {infoRows.length > 0 ? (
                <AppCard>
                    {infoRows.map((row, index) => (
                        <View
                            key={row.key}
                            style={[styles.infoRow, index > 0 && styles.rowDivider]}
                        >
                            <View style={styles.rowIcon}>
                                <SymbolView name={row.icon} size={18} tintColor={colors.text.primary} />
                            </View>

                            <View style={styles.rowTextBox}>
                                <Text style={styles.rowLabel}>{row.label}</Text>
                                <Text style={styles.rowValue}>{row.value}</Text>
                            </View>
                        </View>
                    ))}
                </AppCard>
            ) : null}

            {/* Branches, shops and tills directly under this one */}
            {groups.map((group) => (
                <View key={group.titleKey} style={styles.group}>
                    <Text style={styles.groupTitle}>
                        {t(group.titleKey)} ({group.items.length})
                    </Text>

                    <AppCard style={styles.listCard}>
                        {group.items.map((child, index) => {
                            const childStatus = statusLabel(child.status);

                            return (
                                <Pressable
                                    key={child.id}
                                    onPress={() => openChild(child)}
                                    accessibilityRole="button"
                                    accessibilityLabel={child.name || child.id}
                                    style={({ pressed }) => [
                                        styles.childRow,
                                        index > 0 && styles.rowDivider,
                                        pressed && styles.childRowPressed,
                                    ]}
                                >
                                    <View style={styles.rowIcon}>
                                        <SymbolView
                                            name={iconForType(child.type)}
                                            size={18}
                                            tintColor={colors.text.primary}
                                        />
                                    </View>

                                    <View style={styles.rowTextBox}>
                                        <Text style={styles.childName} numberOfLines={1}>
                                            {child.name || child.id}
                                        </Text>
                                        <Text style={styles.rowLabel} numberOfLines={1}>
                                            {child.id}
                                        </Text>
                                    </View>

                                    {childStatus ? (
                                        <Text style={[styles.childStatus, { color: childStatus.color }]}>
                                            {childStatus.text}
                                        </Text>
                                    ) : null}

                                    <SymbolView
                                        name={icons.chevron}
                                        size={16}
                                        tintColor={colors.text.secondary}
                                    />
                                </Pressable>
                            );
                        })}
                    </AppCard>
                </View>
            ))}

            {groups.length === 0 && !isTill ? (
                <Text style={[styles.mutedText, styles.emptyText]}>{t('noSubMerchants')}</Text>
            ) : null}
        </ScrollView>
    );
}

// Styles are built from the current colours, so they follow light or dark mode.
const createStyles = (colors: AppColors) =>
    StyleSheet.create({
        scrollContent: {
            padding: spacing.lg,
            paddingBottom: spacing.xxxl,
        },

        stateContainer: {
            flex: 1,
            minHeight: 200,
            justifyContent: 'center',
            alignItems: 'center',
            gap: spacing.md,
            padding: spacing.lg,
        },

        titleBox: {
            alignItems: 'center',
            marginVertical: spacing.lg,
            gap: spacing.xs,
        },

        title: {
            fontFamily: fontFamilies.bold,
            fontSize: 22,
            color: colors.text.primary,
            textAlign: 'center',
        },

        titleMetaRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
        },

        typeText: {
            fontFamily: fontFamilies.medium,
            fontSize: 13,
            color: colors.brand.primary,
        },

        statusPill: {
            paddingHorizontal: spacing.sm,
            paddingVertical: 2,
            borderRadius: radius.full,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
        },

        statusText: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 11,
        },

        warningText: {
            fontFamily: fontFamilies.medium,
            fontSize: 12,
            color: colors.status.warning,
            textAlign: 'center',
            marginBottom: spacing.md,
        },

        balanceLoading: {
            minHeight: 80,
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.sm,
            marginBottom: spacing.md,
        },

        balanceGrid: {
            flexDirection: 'row',
            gap: spacing.sm,
            marginBottom: spacing.md,
        },

        balanceCard: {
            flex: 1,
            padding: spacing.md,
        },

        balanceLabel: {
            fontFamily: fontFamilies.medium,
            fontSize: 11,
            color: colors.text.secondary,
            textAlign: 'right',
        },

        balanceValue: {
            fontFamily: fontFamilies.bold,
            fontSize: 20,
            color: colors.text.primary,
            marginTop: spacing.sm,
            textAlign: 'right',
        },

        infoRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingVertical: spacing.md,
        },

        rowDivider: {
            borderTopWidth: 1,
            borderTopColor: colors.border,
        },

        rowIcon: {
            width: 36,
            height: 36,
            borderRadius: radius.md,
            backgroundColor: colors.brand.soft,
            alignItems: 'center',
            justifyContent: 'center',
        },

        rowTextBox: {
            flex: 1,
        },

        rowLabel: {
            fontFamily: fontFamilies.regular,
            fontSize: 11,
            color: colors.text.secondary,
        },

        rowValue: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 14,
            color: colors.text.primary,
        },

        group: {
            marginTop: spacing.lg,
        },

        groupTitle: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 15,
            color: colors.text.primary,
            marginBottom: spacing.sm,
        },

        listCard: {
            paddingVertical: 0,
        },

        childRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingVertical: spacing.md,
        },

        childRowPressed: {
            opacity: 0.6,
        },

        childName: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 14,
            color: colors.text.primary,
        },

        childStatus: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 11,
        },

        mutedText: {
            fontFamily: fontFamilies.regular,
            fontSize: 13,
            color: colors.text.secondary,
            textAlign: 'center',
        },

        emptyText: {
            marginTop: spacing.lg,
        },

        errorText: {
            fontFamily: fontFamilies.medium,
            fontSize: 13,
            color: colors.status.error,
            textAlign: 'center',
        },
    });
