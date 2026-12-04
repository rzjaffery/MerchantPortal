// src/components/terminals/TerminalFormModal.tsx
//
// ADD / EDIT TERMINAL POPUP, used by app/terminals.tsx (the website's
// "Add Terminal" side panel, as a sheet).
//
//   - Add:  Terminal ID + Description. The ID is checked on the phone first:
//           required, allowed characters only, not already in the list.
//   - Edit: the Terminal ID is locked; only the description can change.
// The popup only collects the values; the screen calls the server and passes
// any server error back in "serverError".

import { useEffect, useState } from 'react';

import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

import { Modal, Portal } from 'react-native-paper';
import { SymbolView } from 'expo-symbols';

import AppButton from '@/components/common/AppButton';

import { useLanguage } from '@/context/LanguageContext';
import { useAppTheme, useThemedStyles } from '@/context/ThemeContext';

import {
    TERMINAL_DESCRIPTION_MAX_LENGTH,
    TERMINAL_ID_MAX_LENGTH,
    TERMINAL_ID_PATTERN,
    type Terminal,
    type TerminalFormValues,
} from '@/types/terminals';
import type { AppColors } from '@/theme/colors';
import { radius, spacing } from '@/theme/metrics';
import { fontFamilies } from '@/theme/typography';

interface TerminalFormModalProps {
    visible: boolean;
    // null = Add. A terminal = Edit (its Terminal ID can't be changed).
    editing: Terminal | null;
    // IDs already in the list, to stop duplicates before calling the server.
    existingIds: string[];
    saving: boolean;
    // Message from the server when saving failed.
    serverError: string;
    onDismiss: () => void;
    onSubmit: (values: TerminalFormValues) => void;
}

export default function TerminalFormModal({
                                              visible,
                                              editing,
                                              existingIds,
                                              saving,
                                              serverError,
                                              onDismiss,
                                              onSubmit,
                                          }: TerminalFormModalProps) {
    const { colors } = useAppTheme();
    const styles = useThemedStyles(createStyles);
    const { t } = useLanguage();

    const isEdit = editing !== null;

    const [terminalId, setTerminalId] = useState('');
    const [description, setDescription] = useState('');
    const [idError, setIdError] = useState('');

    // Fill the form each time it opens.
    useEffect(() => {
        if (visible) {
            setTerminalId(editing?.terminalId ?? '');
            setDescription(editing?.description ?? '');
            setIdError('');
        }
    }, [visible, editing]);

    // Checks the Terminal ID. Returns the error text, or '' when it is fine.
    function validateId(): string {
        if (isEdit) {
            return '';
        }

        const id = terminalId.trim();

        if (id === '') {
            return t('terminals_err_id_required');
        }

        if (!TERMINAL_ID_PATTERN.test(id)) {
            return t('terminals_err_id_format');
        }

        if (existingIds.some((existing) => existing.toLowerCase() === id.toLowerCase())) {
            return t('terminals_err_id_exists');
        }

        return '';
    }

    function handleSave() {
        const error = validateId();
        setIdError(error);

        if (error) {
            return;
        }

        onSubmit({ terminalId: terminalId.trim(), description: description.trim() });
    }

    return (
        <Portal>
            <Modal
                visible={visible}
                onDismiss={saving ? undefined : onDismiss}
                dismissable={!saving}
                contentContainerStyle={styles.sheet}
            >
                {/* iOS needs "padding" so the keyboard doesn't cover the fields. */}
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <View style={styles.titleRow}>
                        <Text style={styles.sheetTitle}>
                            {isEdit ? t('terminals_edit') : t('terminals_add')}
                        </Text>

                        <Pressable
                            onPress={onDismiss}
                            disabled={saving}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={t('terminals_cancel')}
                        >
                            <SymbolView
                                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                                size={20}
                                tintColor={colors.text.secondary}
                            />
                        </Pressable>
                    </View>

                    <ScrollView keyboardShouldPersistTaps="handled">
                        <Text style={styles.fieldLabel}>{t('terminals_id')}</Text>
                        <TextInput
                            value={terminalId}
                            onChangeText={(value) => {
                                setTerminalId(value);
                                setIdError('');
                            }}
                            editable={!isEdit && !saving}
                            maxLength={TERMINAL_ID_MAX_LENGTH}
                            autoCapitalize="none"
                            autoCorrect={false}
                            placeholderTextColor={colors.text.secondary}
                            style={[
                                styles.input,
                                isEdit && styles.inputDisabled,
                                idError ? styles.inputError : null,
                            ]}
                        />
                        {idError ? <Text style={styles.errorText}>{idError}</Text> : null}

                        <Text style={styles.fieldLabel}>{t('terminals_description')}</Text>
                        <TextInput
                            value={description}
                            onChangeText={setDescription}
                            editable={!saving}
                            maxLength={TERMINAL_DESCRIPTION_MAX_LENGTH}
                            multiline
                            textAlignVertical="top"
                            placeholderTextColor={colors.text.secondary}
                            style={[styles.input, styles.inputMultiline]}
                        />

                        {serverError ? (
                            <Text style={[styles.errorText, styles.serverError]}>{serverError}</Text>
                        ) : null}

                        <View style={styles.buttons}>
                            {saving ? (
                                <ActivityIndicator size="large" color={colors.brand.primary} />
                            ) : (
                                <>
                                    <AppButton title={t('terminals_save')} onPress={handleSave} />
                                    <AppButton
                                        title={t('terminals_cancel')}
                                        variant="outline"
                                        onPress={onDismiss}
                                    />
                                </>
                            )}
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </Modal>
        </Portal>
    );
}

// Styles are built from the current colours, so they follow light or dark mode.
const createStyles = (colors: AppColors) =>
    StyleSheet.create({
        sheet: {
            backgroundColor: colors.surface,
            marginHorizontal: spacing.lg,
            padding: spacing.lg,
            borderRadius: radius.xl,
        },

        titleRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: spacing.md,
        },

        sheetTitle: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 17,
            color: colors.text.primary,
        },

        fieldLabel: {
            fontFamily: fontFamilies.medium,
            fontSize: 12,
            color: colors.text.secondary,
            marginBottom: spacing.xs,
            marginTop: spacing.sm,
        },

        input: {
            minHeight: 44,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.background,
            fontFamily: fontFamilies.regular,
            fontSize: 14,
            color: colors.text.primary,
        },

        inputDisabled: {
            opacity: 0.6,
        },

        inputError: {
            borderColor: colors.status.error,
        },

        inputMultiline: {
            minHeight: 88,
        },

        errorText: {
            fontFamily: fontFamilies.medium,
            fontSize: 12,
            color: colors.status.error,
            marginTop: spacing.xs,
        },

        serverError: {
            marginTop: spacing.md,
            textAlign: 'center',
        },

        buttons: {
            gap: spacing.sm,
            marginTop: spacing.lg,
        },
    });