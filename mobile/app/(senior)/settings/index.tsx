import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Bell, BellRing, ChevronRight, Clock3, FileText, Headset, Info, Moon, Scale, ShieldCheck, Type, UserRound } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Screen } from '../../../src/components/ui';
import { checkinsApi } from '../../../src/api/endpoints';
import { useAuth } from '../../../src/context/AuthContext';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { TextSize, useAccessibility } from '../../../src/context/AccessibilityContext';
import {
    configureCheckInReminder,
    getCheckInReminderTime,
    isCheckInReminderEnabled,
    saveCheckInReminderTime,
} from '../../../src/services/checkInReminder';
import { usePushNotifications } from '../../../src/hooks/usePushNotifications';
import { getErrorMessage } from '../../../src/utils/errorMessage';
import { areMedicationRemindersEnabled, configureMedicationReminders } from '../../../src/services/medicationReminders';
import { radius, spacing } from '../../../src/theme';
import { SettingsNavigationSection } from '../../../src/features/settings/SettingsNavigationSection';
import { DevicePermissionsSection } from '../../../src/features/settings/DevicePermissionsSection';

const informationPages = [
    { title: 'À propos', subtitle: 'Version et application', href: '/settings/about', Icon: Info },
    { title: 'Confidentialité', subtitle: 'Données et vie privée', href: '/settings/privacy', Icon: ShieldCheck },
    { title: 'Mentions légales', subtitle: 'Éditeur et hébergement', href: '/settings/legal', Icon: Scale },
    { title: "Conditions d'utilisation", subtitle: 'Règles du service', href: '/settings/terms', Icon: FileText },
] as const;

const textSizeOptions: { value: TextSize; label: string }[] = [
    { value: 'standard', label: 'Standard' },
    { value: 'large', label: 'Grand' },
    { value: 'extraLarge', label: 'Très grand' },
];

function dateFromTime(time: string) {
    const [hour, minute] = time.split(':').map(Number);
    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    return date;
}

function timeFromDate(date: Date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export default function SettingsScreen() {
    const { mode, setMode, colors } = useAppearance();
    const { textSize, setTextSize } = useAccessibility();
    const { user } = useAuth();
    const [reminderEnabled, setReminderEnabled] = useState(false);
    const [reminderTime, setReminderTime] = useState('20:00');
    const [reminderLoading, setReminderLoading] = useState(true);
    const [reminderError, setReminderError] = useState<string | null>(null);
    const [timePickerVisible, setTimePickerVisible] = useState(false);
    const [medicationRemindersEnabled, setMedicationRemindersEnabled] = useState(false);
    const [medicationReminderLoading, setMedicationReminderLoading] = useState(false);
    const [medicationReminderError, setMedicationReminderError] = useState<string | null>(null);
    const [medicationPermissionBlocked, setMedicationPermissionBlocked] = useState(false);
    const [timePickerDate, setTimePickerDate] = useState(() => dateFromTime('20:00'));
    const pushNotifications = usePushNotifications('Autorisez les notifications pour recevoir les nouvelles photos et les informations de votre agenda.');

    useEffect(() => {
        let isCurrent = true;
        if (!user) return () => { isCurrent = false; };
        void areMedicationRemindersEnabled(user.id).then((enabled) => { if (isCurrent) setMedicationRemindersEnabled(enabled); }).catch(() => undefined);
        void Promise.all([isCheckInReminderEnabled(user.id), getCheckInReminderTime(user.id)])
            .then(([enabled, time]) => {
                if (!isCurrent) return;
                setReminderEnabled(enabled);
                setReminderTime(time);
                setTimePickerDate(dateFromTime(time));
            })
            .catch((error: unknown) => { if (isCurrent) setReminderError(getErrorMessage(error)); })
            .finally(() => { if (isCurrent) setReminderLoading(false); });
        return () => { isCurrent = false; };
    }, [user]);

    const changeMedicationReminders = async (enabled: boolean) => {
        if (!user) return;
        setMedicationReminderLoading(true);
        setMedicationReminderError(null);
        setMedicationPermissionBlocked(false);
        try {
            const configured = await configureMedicationReminders(user.id, enabled);
            setMedicationRemindersEnabled(configured);
            if (enabled && !configured) {
                setMedicationReminderError('Autorisez les notifications dans les réglages du téléphone pour recevoir les rappels.');
                setMedicationPermissionBlocked(true);
            }
        } catch (error: unknown) { setMedicationReminderError(getErrorMessage(error)); }
        finally { setMedicationReminderLoading(false); }
    };

    const changeReminder = async (enabled: boolean) => {
        if (!user) return;
        setReminderLoading(true);
        setReminderError(null);
        try {
            const lastCheckIn = enabled ? await checkinsApi.last() : null;
            const configured = await configureCheckInReminder(user.id, enabled, lastCheckIn?.createdAt ?? null);
            if (enabled && !configured) {
                setReminderError('Autorisez les notifications dans les réglages du téléphone pour activer le rappel.');
            }
            setReminderEnabled(configured);
        } catch (error: unknown) {
            setReminderError(getErrorMessage(error));
        } finally {
            setReminderLoading(false);
        }
    };

    const saveReminderTime = async (date: Date) => {
        if (!user) return;
        setReminderLoading(true);
        setReminderError(null);
        const time = timeFromDate(date);
        try {
            const lastCheckIn = reminderEnabled ? await checkinsApi.last() : null;
            await saveCheckInReminderTime(user.id, time, lastCheckIn?.createdAt ?? null);
            setReminderTime(time);
        } catch (error: unknown) {
            setReminderError(getErrorMessage(error));
        } finally {
            setReminderLoading(false);
            setTimePickerVisible(false);
        }
    };

    const handleTimeChange = (event: { type: string }, selectedDate?: Date) => {
        if (Platform.OS === 'android') {
            setTimePickerVisible(false);
            if (event.type === 'set' && selectedDate) void saveReminderTime(selectedDate);
            return;
        }
        if (selectedDate) setTimePickerDate(selectedDate);
    };

    return (
        <Screen reserveTabBarSpace>
            <AppText variant="huge">Réglages</AppText>
            <AppText color={colors.inkSoft}>Personnalisez l’application pour qu’elle vous convienne.</AppText>

            <SettingsNavigationSection
                title="MON COMPTE"
                items={[{
                    title: 'Mon profil',
                    subtitle: 'Coordonnées, photo et sécurité du compte',
                    Icon: UserRound,
                    onPress: () => router.navigate('/(senior)/profile'),
                }, {
                    title: 'Aide et contact',
                    subtitle: 'Poser une question ou signaler un problème',
                    Icon: Headset,
                    onPress: () => router.push('/(senior)/settings/support'),
                }]}
            />

            <View style={styles.section}>
                <AppText variant="small" color={colors.inkSoft} style={styles.sectionTitle}>APPARENCE</AppText>
                <Card style={styles.card}>
                    <View style={styles.settingRow}>
                        <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                            <Moon size={22} color={colors.primary} />
                        </View>
                        <AppText style={styles.settingLabel}>Mode sombre</AppText>
                        <Switch
                            accessibilityLabel="Activer le mode sombre"
                            value={mode === 'dark'}
                            onValueChange={(enabled) => setMode(enabled ? 'dark' : 'light')}
                            trackColor={{ false: colors.line, true: colors.primary }}
                            thumbColor={colors.surface}
                            style={styles.modeSwitch}
                        />
                    </View>
                </Card>
            </View>

            <View style={styles.section}>
                <AppText variant="small" color={colors.inkSoft} style={styles.sectionTitle}>ACCESSIBILITÉ</AppText>
                <Card style={styles.card}>
                    <View style={styles.settingRow}>
                        <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                            <Type size={22} color={colors.primary} />
                        </View>
                        <View style={styles.linkCopy}>
                            <AppText style={styles.settingLabel}>Taille du texte</AppText>
                            <AppText variant="small" color={colors.inkSoft}>S’applique dans toute l’application</AppText>
                        </View>
                    </View>
                    <View style={styles.textSizeOptions}>
                        {textSizeOptions.map(({ value, label }) => {
                            const selected = textSize === value;
                            return (
                                <Pressable
                                    key={value}
                                    accessibilityRole="radio"
                                    accessibilityLabel={`Taille du texte : ${label}`}
                                    accessibilityState={{ checked: selected }}
                                    onPress={() => setTextSize(value)}
                                    style={({ pressed }) => [
                                        styles.textSizeOption,
                                        { backgroundColor: selected ? colors.primary : colors.surface, borderColor: selected ? colors.primary : colors.line },
                                        pressed && styles.pressed,
                                    ]}
                                >
                                    <AppText variant="small" color={selected ? colors.white : colors.ink} center style={styles.textSizeLabel}>{label}</AppText>
                                </Pressable>
                            );
                        })}
                    </View>
                </Card>
            </View>

            {Platform.OS !== 'web' && (
                <View style={styles.section}>
                    <AppText variant="small" color={colors.inkSoft} style={styles.sectionTitle}>NOTIFICATIONS</AppText>
                    <Card style={styles.card}>
                        <View style={styles.settingRow}>
                            <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                                <Bell size={22} color={colors.primary} />
                            </View>
                            <View style={styles.linkCopy}>
                                <AppText style={styles.settingLabel}>Notifications push</AppText>
                                <AppText variant="small" color={colors.inkSoft}>{pushNotifications.permissionLabel}</AppText>
                            </View>
                            <Switch
                                accessibilityLabel="Activer les notifications push"
                                value={pushNotifications.enabled && pushNotifications.permission === 'granted'}
                                disabled={pushNotifications.loading || pushNotifications.permission === 'loading' || pushNotifications.permission === 'unsupported' || !pushNotifications.hasUser}
                                onValueChange={(enabled) => { void pushNotifications.changeEnabled(enabled); }}
                                trackColor={{ false: colors.line, true: colors.primary }}
                                thumbColor={colors.surface}
                            />
                        </View>
                        <ErrorText message={pushNotifications.error} />
                        {(pushNotifications.permission === 'denied' || pushNotifications.permission === 'blocked') && (
                            <Button label="Ouvrir les réglages des notifications" variant="ghost" size="compact" onPress={() => { void pushNotifications.openSystemSettings(); }} />
                        )}
                    </Card>
                    <Card style={styles.card}>
                        <View style={styles.settingRow}>
                            <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                                <BellRing size={22} color={colors.primary} />
                            </View>
                            <View style={styles.linkCopy}>
                                <AppText style={styles.settingLabel}>Rappels de médicaments</AppText>
                                <AppText variant="small" color={colors.inkSoft}>Un rappel à chaque horaire prévu</AppText>
                            </View>
                            <Switch
                                accessibilityLabel="Activer les rappels de médicaments"
                                value={medicationRemindersEnabled}
                                disabled={medicationReminderLoading || !user}
                                onValueChange={(enabled) => { void changeMedicationReminders(enabled); }}
                                trackColor={{ false: colors.line, true: colors.primary }}
                                thumbColor={colors.surface}
                            />
                        </View>
                        <ErrorText message={medicationReminderError} />
                        {medicationPermissionBlocked && (
                            <Button label="Ouvrir les réglages des notifications" variant="ghost" size="compact" onPress={() => { void pushNotifications.openSystemSettings(); }} />
                        )}
                    </Card>
                </View>
            )}

            <DevicePermissionsSection role="SENIOR" />

            {Platform.OS !== 'web' && (
                <View style={styles.section}>
                    <AppText variant="small" color={colors.inkSoft} style={styles.sectionTitle}>POINTAGE</AppText>
                    <Card style={styles.card}>
                        <View style={styles.settingRow}>
                            <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                                <BellRing size={22} color={colors.primary} />
                            </View>
                            <View style={styles.linkCopy}>
                                <AppText style={styles.settingLabel}>Rappel quotidien</AppText>
                                <AppText variant="small" color={colors.inkSoft}>À {reminderTime} si vous n’avez pas pointé</AppText>
                            </View>
                            <Switch
                                accessibilityLabel="Activer le rappel quotidien de pointage"
                                value={reminderEnabled}
                                disabled={reminderLoading || !user}
                                onValueChange={(enabled) => { void changeReminder(enabled); }}
                                trackColor={{ false: colors.line, true: colors.primary }}
                                thumbColor={colors.surface}
                            />
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Choisir l’heure du rappel, ${reminderTime}`}
                            disabled={reminderLoading || !user}
                            onPress={() => {
                                setTimePickerDate(dateFromTime(reminderTime));
                                setTimePickerVisible(true);
                            }}
                            style={({ pressed }) => [
                                styles.settingRow,
                                styles.dividedRow,
                                { borderTopColor: colors.line },
                                pressed && styles.pressed,
                            ]}
                        >
                            <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                                <Clock3 size={22} color={colors.primary} />
                            </View>
                            <AppText style={styles.settingLabel}>Heure du rappel</AppText>
                            <AppText style={{ color: colors.primary, fontWeight: '700' }}>{reminderTime}</AppText>
                            <ChevronRight size={20} color={colors.inkSoft} />
                        </Pressable>
                    </Card>
                    <ErrorText message={reminderError} />
                    {timePickerVisible && Platform.OS === 'android' && (
                        <DateTimePicker
                            value={timePickerDate}
                            mode="time"
                            display="default"
                            onChange={handleTimeChange}
                        />
                    )}
                    <Modal
                        visible={timePickerVisible && Platform.OS === 'ios'}
                        transparent
                        animationType="fade"
                        onRequestClose={() => setTimePickerVisible(false)}
                    >
                        <View style={styles.modalOverlay}>
                            <View style={[styles.timePickerDialog, { backgroundColor: colors.surface }]}>
                                <AppText variant="title">Heure du rappel</AppText>
                                <DateTimePicker
                                    value={timePickerDate}
                                    mode="time"
                                    display="spinner"
                                    onChange={handleTimeChange}
                                />
                                <View style={styles.pickerActions}>
                                    <Button label="Annuler" variant="ghost" onPress={() => setTimePickerVisible(false)} />
                                    <Button label="Enregistrer" onPress={() => { void saveReminderTime(timePickerDate); }} />
                                </View>
                            </View>
                        </View>
                    </Modal>
                </View>
            )}

            <SettingsNavigationSection
                title="SÉCURITÉ"
                items={[{
                    title: 'Appareils connectés',
                    subtitle: 'Cet appareil et votre session',
                    Icon: ShieldCheck,
                    onPress: () => router.push('/settings/security'),
                }]}
            />
            <SettingsNavigationSection
                title="INFORMATIONS"
                items={informationPages.map(({ title, subtitle, href, Icon }) => ({
                    title,
                    subtitle,
                    Icon,
                    onPress: () => router.push(href),
                }))}
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    section: { gap: spacing.sm },
    sectionTitle: { fontWeight: '700', letterSpacing: 0.8 },
    card: { paddingVertical: spacing.xs, paddingHorizontal: spacing.md },
    settingRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    textSizeOptions: { flexDirection: 'row', gap: spacing.xs, paddingVertical: spacing.sm },
    textSizeOption: { flex: 1, minHeight: 56, borderWidth: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs },
    textSizeLabel: { fontWeight: '700' },
    modeSwitch: { alignSelf: 'center', transform: [{ translateY: 4 }] },
    iconBox: { width: 48, height: 48, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    settingLabel: { flex: 1, fontWeight: '600' },
    linkCopy: { flex: 1, gap: spacing.xs },
    dividedRow: { borderTopWidth: 1, paddingTop: spacing.sm, marginTop: spacing.xs },
    pressed: { opacity: 0.7 },
    modalOverlay: { flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
    timePickerDialog: { borderRadius: radius.card, padding: spacing.md, gap: spacing.sm },
    pickerActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
});
