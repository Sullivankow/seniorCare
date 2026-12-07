import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarDays, CheckCircle2, Circle, Clock3, ListTodo, TriangleAlert } from 'lucide-react-native';
import { Alert, CheckIn, DailyItem } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { formatDateTime } from '../../utils/time';
import { AppText } from '../../components/ui';
import { spacing } from '../../theme';

interface Props {
    readonly lastCheckIn: CheckIn | null;
    readonly activeAlert: Alert | null;
    readonly tasks: DailyItem[];
    readonly appointments: DailyItem[];
    readonly onManage: () => void;
}

/** Résumé synthétique, réutilisé sur chaque carte du tableau de bord famille. */
export function TodaySummary({ lastCheckIn, activeAlert, tasks, appointments, onManage }: Props) {
    const { colors } = useAppearance();
    let checkInLabel = 'Aucun pointage reçu';
    if (lastCheckIn) {
        checkInLabel = lastCheckIn.status === 'OK'
            ? 'Dernier pointage : tout va bien'
            : 'Dernier pointage : pas très en forme';
    }
    let checkInIconColor = colors.inkSoft;
    if (lastCheckIn) {
        checkInIconColor = lastCheckIn.status === 'OK' ? colors.ok : colors.warn;
    }

    return (
        <View style={[styles.container, { borderColor: colors.line }]}>
            <AppText variant="small" color={colors.inkSoft}>AUJOURD'HUI</AppText>

            <View style={styles.row}>
                {lastCheckIn?.status === 'OK'
                    ? <CheckCircle2 size={20} color={checkInIconColor} />
                    : <Clock3 size={20} color={checkInIconColor} />}
                <View style={styles.rowText}>
                    <AppText variant="small" color={colors.ink}>
                        {checkInLabel}
                    </AppText>
                    {lastCheckIn && (
                        <AppText variant="small" color={colors.inkSoft}>
                            {formatDateTime(lastCheckIn.createdAt)}
                            {lastCheckIn.note ? ` · ${lastCheckIn.note}` : ''}
                        </AppText>
                    )}
                </View>
            </View>

            <View style={styles.row}>
                <TriangleAlert size={20} color={activeAlert ? colors.danger : colors.ok} />
                <View style={styles.rowText}>
                    <AppText variant="small" color={activeAlert ? colors.danger : colors.ink}>
                        {activeAlert ? 'Alerte en cours' : 'Aucune alerte en cours'}
                    </AppText>
                    {activeAlert && (
                        <AppText variant="small" color={colors.inkSoft}>
                            {formatDateTime(activeAlert.createdAt)}
                            {activeAlert.message ? ` · ${activeAlert.message}` : ''}
                        </AppText>
                    )}
                </View>
            </View>

            <View style={styles.group}>
                <View style={styles.row}>
                    <ListTodo size={20} color={colors.primary} />
                    <AppText variant="small" color={colors.ink}>Tâches du jour</AppText>
                </View>
                {tasks.length === 0 ? (
                    <AppText variant="small" color={colors.inkSoft}>Aucune tâche planifiée</AppText>
                ) : tasks.slice(0, 3).map((task) => (
                    <View key={task.id} style={styles.itemRow}>
                        {task.completed ? <CheckCircle2 size={17} color={colors.ok} /> : <Circle size={17} color={colors.inkSoft} />}
                        <AppText variant="small" color={task.completed ? colors.inkSoft : colors.ink} style={task.completed ? styles.completed : undefined}>
                            {task.title}
                        </AppText>
                    </View>
                ))}
                {tasks.length > 3 && <AppText variant="small" color={colors.inkSoft}>+{tasks.length - 3} autres tâches</AppText>}
            </View>

            <View style={styles.group}>
                <View style={styles.row}>
                    <CalendarDays size={20} color={colors.primary} />
                    <AppText variant="small" color={colors.ink}>Prochains rendez-vous</AppText>
                </View>
                {appointments.length === 0 ? (
                    <AppText variant="small" color={colors.inkSoft}>Aucun rendez-vous dans les 30 prochains jours</AppText>
                ) : appointments.slice(0, 2).map((appointment) => (
                    <View key={appointment.id} style={styles.itemRow}>
                        <View style={styles.rowText}>
                            <AppText variant="small" color={colors.ink}>{appointment.title}</AppText>
                            <AppText variant="small" color={colors.inkSoft}>{formatDateTime(appointment.scheduledAt)}</AppText>
                        </View>
                    </View>
                ))}
                {appointments.length > 2 && <AppText variant="small" color={colors.inkSoft}>+{appointments.length - 2} autres rendez-vous</AppText>}
            </View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Gérer les tâches et rendez-vous"
                onPress={onManage}
                style={({ pressed }) => [styles.manage, { borderColor: colors.line, opacity: pressed ? 0.7 : 1 }]}
            >
                <AppText variant="small" color={colors.primary} style={styles.manageText}>Gérer la journée</AppText>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { borderTopWidth: 1, paddingTop: spacing.sm, gap: spacing.sm },
    group: { gap: spacing.xs },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    rowText: { flex: 1, gap: 2 },
    itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingLeft: 28 },
    completed: { textDecorationLine: 'line-through' },
    manage: { minHeight: 40, justifyContent: 'center', borderTopWidth: 1, paddingTop: spacing.xs },
    manageText: { fontWeight: '700' },
});