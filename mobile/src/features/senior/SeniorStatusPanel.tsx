import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../../components/ui';
import { useAppearance } from '../../context/AppearanceContext';

function formatDate(date: Date) {
    const value = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Date et heure en une ligne discrète : repère utile sans rivaliser
 * avec l'action principale de l'écran.
 */
export function SeniorStatusPanel() {
    const { colors } = useAppearance();
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 30_000);
        return () => clearInterval(timer);
    }, []);

    return (
        <View style={styles.row}>
            <AppText variant="small" color={colors.inkSoft} style={styles.date}>
                {formatDate(now)}
            </AppText>
            <AppText variant="small" color={colors.primary} style={styles.time}>
                {now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </AppText>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    date: { flex: 1, fontWeight: '600' },
    time: { fontWeight: '800' },
});
