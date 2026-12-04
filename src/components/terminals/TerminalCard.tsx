// src/components/terminals/TerminalCard.tsx
//
// CARD for one terminal (React Native Paper version).
//
// NOT USED ANYWHERE now: app/terminals.tsx draws its own rows in the app's
// style. Can be deleted.

import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';

import type { Terminal } from '@/types/terminals';
import {useLanguage} from "@/context/LanguageContext";
// Same path as the useLanguage import in src/app/terminals.tsx.

/** The exact type of your app's t() function, so only real translation keys are accepted. */
type TFunction = ReturnType<typeof useLanguage>['t'];

type Props = {
    terminal: Terminal;
    busy: boolean;
    t: TFunction;
    onEdit: (terminal: Terminal) => void;
    onToggle: (terminal: Terminal) => void;
};

/** "20260827185712" -> "27/08/2026 18:57". Returns the raw value if it is not 14 digits. */
export function formatCreationDate(raw: string): string {
    if (!/^\d{14}$/.test(raw)) return raw || '—';
    const y = raw.slice(0, 4);
    const mo = raw.slice(4, 6);
    const d = raw.slice(6, 8);
    const h = raw.slice(8, 10);
    const mi = raw.slice(10, 12);
    return `${d}/${mo}/${y} ${h}:${mi}`;
}

function StatusBadge({ enabled, label }: { enabled: boolean; label: string }) {
    return (
        <View style={[styles.badge, enabled ? styles.badgeOn : styles.badgeOff]}>
            <Text style={[styles.badgeText, enabled ? styles.badgeTextOn : styles.badgeTextOff]}>{label}</Text>
        </View>
    );
}

function TerminalCard({ terminal, busy, t, onEdit, onToggle }: Props) {
    const theme = useTheme();

    return (
        <Card mode="elevated" style={styles.card}>
            <Card.Content>
                <View style={styles.headerRow}>
                    <Text variant="titleMedium" style={styles.terminalId} numberOfLines={1}>
                        {terminal.terminalId}
                    </Text>
                    <StatusBadge
                        enabled={terminal.enabled}
                        label={terminal.enabled ? t('terminals_enabled') : t('terminals_disabled')}
                    />
                </View>

                <Text variant="bodyMedium" style={styles.description} numberOfLines={2}>
                    {terminal.description || '—'}
                </Text>

                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {t('terminals_created')}: {formatCreationDate(terminal.creationDate)}
                </Text>
            </Card.Content>

            <Card.Actions>
                <Button icon="pencil-outline" mode="text" disabled={busy} onPress={() => onEdit(terminal)}>
                    {t('terminals_edit_short')}
                </Button>
                <Button
                    mode={terminal.enabled ? 'outlined' : 'contained'}
                    loading={busy}
                    disabled={busy}
                    onPress={() => onToggle(terminal)}
                >
                    {terminal.enabled ? t('terminals_disable') : t('terminals_enable')}
                </Button>
            </Card.Actions>
        </Card>
    );
}

export default memo(TerminalCard);

const styles = StyleSheet.create({
    card: {
        marginHorizontal: 16,
        marginBottom: 12,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    terminalId: {
        flex: 1,
        fontWeight: '600',
        marginRight: 12,
    },
    description: {
        marginBottom: 6,
    },
    badge: {
        borderRadius: 6,
        paddingHorizontal: 10,
        paddingVertical: 3,
    },
    badgeOn: { backgroundColor: '#E6F4EA' },
    badgeOff: { backgroundColor: '#EEEEEE' },
    badgeText: { fontSize: 12, fontWeight: '600' },
    badgeTextOn: { color: '#1E7E34' },
    badgeTextOff: { color: '#616161' },
});