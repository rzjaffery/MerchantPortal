// src/app/terminals.tsx
//
// TERMINAL ID CONFIGURATION SCREEN (route "/terminals"). Mobile version of the
// website's "Terminal ID Configuration" page. Opened from the drawer menu.
//
//   - Lists the merchant's terminals: ID, description, Enabled / Disabled, creation date.
//   - Search box and All / Enabled / Disabled chips filter on the phone.
//   - "Add Terminal" opens the form popup (components/terminals/TerminalFormModal.tsx).
//   - Each row has Edit (change the description) and Disable / Enable (asks to confirm).
//   - There is no delete on the server: Disable is how a terminal is removed from use.
//
// Server (services/terminals/terminalService.ts):
//   getterminallist, addterminal, updateterminal.
//   The user's username / token / merchant ID come from useAuth(), like Transactions.

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

import { useRouter } from 'expo-router';
import { Modal, Portal, Snackbar } from 'react-native-paper';
import { SymbolView } from 'expo-symbols';

import AppButton from '@/components/common/AppButton';
import AppCard from '@/components/common/AppCard';
import AppHeader from '@/components/common/AppHeader';
import TerminalFormModal from '@/components/terminals/TerminalFormModal';

import { useAuth } from '@/context/AuthContext';
import { useDrawer } from '@/context/DrawerContext';
import { useLanguage } from '@/context/LanguageContext';
import { useAppTheme, useThemedStyles } from '@/context/ThemeContext';

import {
    addTerminal,
    getTerminalList,
    setTerminalEnabled,
    updateTerminalDescription,
    type TerminalAuth,
} from '@/services/terminals/terminalService';

import type { TranslationKey } from '@/i18n/translations';
import {
    formatTerminalDate,
    type Terminal,
    type TerminalFormValues,
    type TerminalStatusFilter,
} from '@/types/terminals';
import type { AppColors } from '@/theme/colors';
import { radius, spacing } from '@/theme/metrics';
import { fontFamilies } from '@/theme/typography';

const statusOptions: { value: TerminalStatusFilter; labelKey: TranslationKey }[] = [
    { value: 'ALL', labelKey: 'terminals_filter_all' },
    { value: 'ENABLED', labelKey: 'terminals_enabled' },
    { value: 'DISABLED', labelKey: 'terminals_disabled' },
];

export default function TerminalsScreen() {
    const { colors } = useAppTheme();
    const styles = useThemedStyles(createStyles);

    const router = useRouter();
    const { user, accessToken } = useAuth();
    const { t } = useLanguage();
    const { openDrawer } = useDrawer();

    // Who is calling, from the login (same values Transactions uses).
    const auth = useMemo<TerminalAuth | null>(() => {
        if (!user?.username || !accessToken || !user.merchantId) {
            return null;
        }

        return {
            username: user.username,
            token: accessToken,
            userId: user.id ?? '',
            merchantId: user.merchantId,
        };
    }, [user, accessToken]);

    // Data from the server.
    const [terminals, setTerminals] = useState<Terminal[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState('');

    // Filters (on the phone, no server call).
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState<TerminalStatusFilter>('ALL');

    // Add / Edit popup. undefined = closed, null = Add, a terminal = Edit.
    const [editing, setEditing] = useState<Terminal | null | undefined>(undefined);
    const [isSaving, setIsSaving] = useState(false);
    const [formError, setFormError] = useState('');

    // Enable / Disable.
    const [pendingToggle, setPendingToggle] = useState<Terminal | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    // Short message at the bottom ("Terminal added").
    const [message, setMessage] = useState('');

    /* ---------------- Load ---------------- */

    const loadTerminals = useCallback(async () => {
        if (!auth) {
            return;
        }

        setError('');

        try {
            setTerminals(await getTerminalList(auth));
        } catch (loadError) {
            setTerminals([]);
            setError(loadError instanceof Error ? loadError.message : t('terminals_load_error'));
        }
    }, [auth, t]);

    const loadFirstTime = useCallback(async () => {
        setIsLoading(true);
        await loadTerminals();
        setIsLoading(false);
    }, [loadTerminals]);

    useEffect(() => {
        void loadFirstTime();
    }, [loadFirstTime]);

    async function handleRefresh() {
        setIsRefreshing(true);
        await loadTerminals();
        setIsRefreshing(false);
    }

    /* ---------------- Filtering ---------------- */

    const visibleTerminals = useMemo(() => {
        const search = query.trim().toLowerCase();

        return terminals.filter((terminal) => {
            if (status === 'ENABLED' && !terminal.enabled) return false;
            if (status === 'DISABLED' && terminal.enabled) return false;
            if (search === '') return true;

            return (
                terminal.terminalId.toLowerCase().includes(search) ||
                terminal.description.toLowerCase().includes(search)
            );
        });
    }, [terminals, query, status]);

    const existingIds = useMemo(() => terminals.map((terminal) => terminal.terminalId), [terminals]);

    /* ---------------- Add / Edit ---------------- */

    function openForm(terminal: Terminal | null) {
        setFormError('');
        setEditing(terminal);
    }

    function closeForm() {
        if (!isSaving) {
            setEditing(undefined);
        }
    }

    async function handleSubmit(values: TerminalFormValues) {
        if (!auth || editing === undefined) {
            return;
        }

        setIsSaving(true);
        setFormError('');

        try {
            if (editing) {
                const target = editing;
                await updateTerminalDescription(auth, target, values.description);

                setTerminals((previous) =>
                    previous.map((terminal) =>
                        terminal.terminalId === target.terminalId
                            ? { ...terminal, description: values.description }
                            : terminal
                    )
                );
                setMessage(t('terminals_updated'));
            } else {
                await addTerminal(auth, values);
                setMessage(t('terminals_added'));
                // Reload so the new terminal has its creation date from the server.
                void loadTerminals();
            }

            setEditing(undefined);
        } catch (saveError) {
            setFormError(saveError instanceof Error ? saveError.message : t('terminals_save_error'));
        } finally {
            setIsSaving(false);
        }
    }

    /* ---------------- Enable / Disable ---------------- */

    async function confirmToggle() {
        const target = pendingToggle;

        if (!auth || !target) {
            return;
        }

        const nextEnabled = !target.enabled;
        setPendingToggle(null);
        setBusyId(target.terminalId);

        try {
            await setTerminalEnabled(auth, target, nextEnabled);

            setTerminals((previous) =>
                previous.map((terminal) =>
                    terminal.terminalId === target.terminalId
                        ? { ...terminal, enabled: nextEnabled }
                        : terminal
                )
            );
            setMessage(nextEnabled ? t('terminals_enabled_msg') : t('terminals_disabled_msg'));
        } catch (toggleError) {
            setMessage(toggleError instanceof Error ? toggleError.message : t('terminals_save_error'));
        } finally {
            setBusyId(null);
        }
    }

    /* ---------------- Render ---------------- */

    // Search, status chips and the Add button, shown above the list.
    const listHeader = (
        <View>
            <View style={styles.searchBox}>
                <SymbolView
                    name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                    size={18}
                    tintColor={colors.text.secondary}
                />
                <TextInput
                    style={styles.searchInput}
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t('terminals_search')}
                    placeholderTextColor={colors.text.secondary}
                    autoCorrect={false}
                    autoCapitalize="none"
                />
            </View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
            >
                {statusOptions.map((option) => {
                    const isSelected = option.value === status;

                    return (
                        <Pressable
                            key={option.value}
                            onPress={() => setStatus(option.value)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                            style={[styles.chip, isSelected && styles.chipSelected]}
                        >
                            <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                                {t(option.labelKey)}
                            </Text>
                        </Pressable>
                    );
                })}
            </ScrollView>

            <View style={styles.addButton}>
                <AppButton title={t('terminals_add')} onPress={() => openForm(null)} />
            </View>
        </View>
    );

    function renderTerminal({ item }: { item: Terminal }) {
        const isBusy = busyId === item.terminalId;

        return (
            <AppCard style={styles.entryCard}>
                <View style={styles.entryTopRow}>
                    <Text style={styles.entryTitle} numberOfLines={1}>
                        {item.terminalId}
                    </Text>

                    <View style={[styles.badge, { backgroundColor: colors.background }]}>
                        <Text
                            style={[
                                styles.badgeText,
                                { color: item.enabled ? colors.status.success : colors.text.secondary },
                            ]}
                        >
                            {item.enabled ? t('terminals_enabled') : t('terminals_disabled')}
                        </Text>
                    </View>
                </View>

                <Text style={styles.entryDescription} numberOfLines={2}>
                    {item.description || '—'}
                </Text>

                <Text style={styles.entryMeta}>
                    {t('terminals_created')}: {formatTerminalDate(item.creationDate)}
                </Text>

                <View style={styles.actionRow}>
                    {isBusy ? (
                        <ActivityIndicator color={colors.brand.primary} />
                    ) : (
                        <>
                            <Pressable
                                onPress={() => openForm(item)}
                                accessibilityRole="button"
                                style={styles.actionButton}
                            >
                                <Text style={styles.actionButtonText}>{t('terminals_edit_short')}</Text>
                            </Pressable>

                            <Pressable
                                onPress={() => setPendingToggle(item)}
                                accessibilityRole="button"
                                style={[styles.actionButton, item.enabled && styles.actionButtonDanger]}
                            >
                                <Text
                                    style={[
                                        styles.actionButtonText,
                                        item.enabled && styles.actionButtonTextDanger,
                                    ]}
                                >
                                    {item.enabled ? t('terminals_disable') : t('terminals_enable')}
                                </Text>
                            </Pressable>
                        </>
                    )}
                </View>
            </AppCard>
        );
    }

    const filtering = query.trim() !== '' || status !== 'ALL';

    return (
        <View style={styles.screen}>
            <AppHeader
                title={t('terminals_title')}
                leftIcon="menu"
                onLeftPress={openDrawer}
                onProfilePress={() => router.push('/profile')}
            />

            <FlatList
                data={isLoading || error ? [] : visibleTerminals}
                keyExtractor={(item) => item.terminalId}
                contentContainerStyle={styles.listContent}
                ListHeaderComponent={listHeader}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => void handleRefresh()}
                        colors={[colors.brand.primary]}
                        tintColor={colors.brand.primary}
                    />
                }
                renderItem={renderTerminal}
                ListEmptyComponent={
                    isLoading ? (
                        <View style={styles.stateBox}>
                            <ActivityIndicator size="large" color={colors.brand.primary} />
                        </View>
                    ) : error ? (
                        <View style={styles.stateBox}>
                            <Text style={styles.errorText}>{error}</Text>
                            <AppButton
                                title={t('tryAgain')}
                                variant="outline"
                                onPress={() => void loadFirstTime()}
                            />
                        </View>
                    ) : (
                        <View style={styles.stateBox}>
                            <Text style={styles.mutedText}>
                                {filtering ? t('terminals_no_match') : t('terminals_empty')}
                            </Text>
                        </View>
                    )
                }
            />

            <TerminalFormModal
                visible={editing !== undefined}
                editing={editing ?? null}
                existingIds={existingIds}
                saving={isSaving}
                serverError={formError}
                onDismiss={closeForm}
                onSubmit={(values) => void handleSubmit(values)}
            />

            {/* Enable / Disable confirmation */}
            <Portal>
                <Modal
                    visible={pendingToggle !== null}
                    onDismiss={() => setPendingToggle(null)}
                    contentContainerStyle={styles.sheet}
                >
                    <Text style={styles.sheetTitle}>
                        {pendingToggle?.enabled
                            ? t('terminals_confirm_disable_title')
                            : t('terminals_confirm_enable_title')}
                    </Text>

                    <Text style={styles.sheetBody}>
                        {(pendingToggle?.enabled
                                ? t('terminals_confirm_disable_body')
                                : t('terminals_confirm_enable_body')
                        ).replace('{id}', pendingToggle?.terminalId ?? '')}
                    </Text>

                    <View style={styles.sheetButtons}>
                        <AppButton
                            title={pendingToggle?.enabled ? t('terminals_disable') : t('terminals_enable')}
                            onPress={() => void confirmToggle()}
                        />
                        <AppButton
                            title={t('terminals_cancel')}
                            variant="outline"
                            onPress={() => setPendingToggle(null)}
                        />
                    </View>
                </Modal>
            </Portal>

            <Snackbar visible={message !== ''} onDismiss={() => setMessage('')} duration={3000}>
                {message}
            </Snackbar>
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

        listContent: {
            padding: spacing.lg,
            paddingBottom: spacing.xxxl,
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
            backgroundColor: colors.surface,
            marginBottom: spacing.md,
        },

        searchInput: {
            flex: 1,
            fontFamily: fontFamilies.regular,
            fontSize: 14,
            color: colors.text.primary,
            paddingVertical: 0,
        },

        chipRow: {
            gap: spacing.sm,
            paddingBottom: spacing.md,
        },

        chip: {
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            borderRadius: radius.full,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
        },

        chipSelected: {
            backgroundColor: colors.brand.primary,
            borderColor: colors.brand.primary,
        },

        chipText: {
            fontFamily: fontFamilies.medium,
            fontSize: 12,
            color: colors.text.secondary,
        },

        chipTextSelected: {
            fontFamily: fontFamilies.semiBold,
            color: colors.brand.onPrimary,
        },

        addButton: {
            marginBottom: spacing.md,
        },

        entryCard: {
            marginBottom: spacing.sm,
            gap: spacing.xs,
        },

        entryTopRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
        },

        entryTitle: {
            flex: 1,
            fontFamily: fontFamilies.semiBold,
            fontSize: 15,
            color: colors.text.primary,
        },

        entryDescription: {
            fontFamily: fontFamilies.regular,
            fontSize: 13,
            color: colors.text.primary,
        },

        entryMeta: {
            fontFamily: fontFamilies.regular,
            fontSize: 12,
            color: colors.text.secondary,
        },

        badge: {
            paddingHorizontal: spacing.sm,
            paddingVertical: 2,
            borderRadius: radius.full,
        },

        badgeText: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 11,
        },

        actionRow: {
            flexDirection: 'row',
            justifyContent: 'flex-end',
            gap: spacing.sm,
            marginTop: spacing.sm,
            minHeight: 34,
            alignItems: 'center',
        },

        actionButton: {
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.xs + 2,
            borderRadius: radius.full,
            borderWidth: 1,
            borderColor: colors.brand.primary,
        },

        actionButtonDanger: {
            borderColor: colors.status.error,
        },

        actionButtonText: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 13,
            color: colors.brand.primary,
        },

        actionButtonTextDanger: {
            color: colors.status.error,
        },

        stateBox: {
            alignItems: 'center',
            gap: spacing.md,
            paddingVertical: spacing.xxxl,
        },

        mutedText: {
            fontFamily: fontFamilies.regular,
            fontSize: 13,
            color: colors.text.secondary,
            textAlign: 'center',
        },

        errorText: {
            fontFamily: fontFamilies.medium,
            fontSize: 13,
            color: colors.status.error,
            textAlign: 'center',
        },

        sheet: {
            backgroundColor: colors.surface,
            marginHorizontal: spacing.lg,
            padding: spacing.lg,
            borderRadius: radius.xl,
        },

        sheetTitle: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 17,
            color: colors.text.primary,
            marginBottom: spacing.sm,
        },

        sheetBody: {
            fontFamily: fontFamilies.regular,
            fontSize: 14,
            color: colors.text.primary,
        },

        sheetButtons: {
            gap: spacing.sm,
            marginTop: spacing.lg,
        },
    });