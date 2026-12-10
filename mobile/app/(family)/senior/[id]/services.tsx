import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowRight, CalendarDays, ClipboardList, FileText, History, Images, Stethoscope, UserRound } from 'lucide-react-native';
import { AppText, Card, Screen } from '../../../../src/components/ui';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { spacing } from '../../../../src/theme';

interface ServiceCardProps {
    readonly icon: React.ReactNode;
    readonly title: string;
    readonly description: string;
    readonly onPress?: () => void;
}

export default function SeniorServicesScreen() {
    const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
    const { colors } = useAppearance();
    const seniorName = name || 'votre proche';

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Services', headerRight: () => null }} />
            <AppText variant="small" color={colors.primary} style={styles.eyebrow}>ESPACE FAMILLE</AppText>
            <AppText variant="huge">Suivi de {seniorName}</AppText>
            <AppText color={colors.inkSoft}>Retrouvez les outils disponibles et les services prévus pour son accompagnement.</AppText>

            <AppText variant="title" style={styles.sectionTitle}>Disponibles</AppText>
            <ServiceCard
                icon={<UserRound size={21} color={colors.primary} />}
                title="Informations du proche"
                description="Profil, santé et consignes utiles à la famille."
                onPress={() => router.push({ pathname: '/senior/[id]/health-profile', params: { id, name } })}
            />
            <ServiceCard
                icon={<Images size={21} color={colors.primary} />}
                title="Album photo"
                description="Envoyer une photo ou un petit mot."
                onPress={() => router.push({ pathname: '/senior/[id]/photos', params: { id, name } })}
            />
            <ServiceCard
                icon={<CalendarDays size={21} color={colors.primary} />}
                title="Agenda partagé"
                description="Coordonner les rendez-vous et les tâches avec votre proche."
                onPress={() => router.push({ pathname: '/senior/[id]/day-plan', params: { id, name } })}
            />
            <ServiceCard
                icon={<History size={21} color={colors.primary} />}
                title="Historique"
                description="Consulter les pointages, alertes et messages vocaux."
                onPress={() => router.push({ pathname: '/senior/[id]', params: { id, name } })}
            />

            <View style={styles.upcomingHeading}>
                <AppText variant="title">Services à venir</AppText>
                <AppText variant="small" color={colors.inkSoft}>Ces espaces sont prévus dans la feuille de route.</AppText>
            </View>
            <ServiceCard
                icon={<FileText size={21} color={colors.primary} />}
                title="Ordonnances"
                description="Scanner ou importer et conserver les ordonnances."
                onPress={() => router.push({ pathname: '/senior/[id]/prescriptions', params: { id, name } })}
            />
            <ServiceCard
                icon={<ClipboardList size={21} color={colors.inkSoft} />}
                title="Soins et traitements"
                description="Gérer les médicaments et leurs horaires de prise."
                onPress={() => router.push({ pathname: '/senior/[id]/medications', params: { id, name } })}
            />
            <ServiceCard
                icon={<Stethoscope size={21} color={colors.primary} />}
                title="Médecins spécialistes"
                description="Coordonnées, lieux de consultation et notes utiles."
                onPress={() => router.push({ pathname: '/senior/[id]/specialists', params: { id, name } })}
            />
            <ServiceCard
                icon={<CalendarDays size={21} color={colors.inkSoft} />}
                title="Calendrier partagé"
                description="Coordonner les rendez-vous entre proches."
            />
        </Screen>
    );
}

function ServiceCard({ icon, title, description, onPress }: ServiceCardProps) {
    const { colors } = useAppearance();
    const available = Boolean(onPress);

    return (
        <Card style={[styles.serviceCard, !available && { backgroundColor: colors.bg }]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={available ? title : `${title}, bientôt disponible`}
                accessibilityState={{ disabled: !available }}
                disabled={!available}
                onPress={onPress}
                style={({ pressed }) => [styles.serviceAction, pressed && styles.pressed]}
            >
                <View style={[styles.serviceIcon, { backgroundColor: available ? colors.primarySoft : colors.surface }]}>
                    {icon}
                </View>
                <View style={styles.serviceDetails}>
                    <AppText style={styles.serviceTitle}>{title}</AppText>
                    <AppText variant="small" color={colors.inkSoft}>{description}</AppText>
                </View>
                {available ? (
                    <ArrowRight size={19} color={colors.primary} />
                ) : (
                    <View style={[styles.comingSoon, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                        <AppText variant="small" color={colors.inkSoft} style={styles.comingSoonText}>Bientôt</AppText>
                    </View>
                )}
            </Pressable>
        </Card>
    );
}

const styles = StyleSheet.create({
    eyebrow: { fontWeight: '700', letterSpacing: 0.8 },
    sectionTitle: { marginTop: spacing.sm },
    upcomingHeading: { gap: spacing.xs, marginTop: spacing.md },
    serviceCard: { padding: 0, borderRadius: 14, overflow: 'hidden' },
    serviceAction: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
    serviceIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
    serviceDetails: { flex: 1, gap: 2 },
    serviceTitle: { fontWeight: '700' },
    comingSoon: { paddingVertical: 5, paddingHorizontal: 8, borderWidth: 1, borderRadius: 999 },
    comingSoonText: { fontSize: 11, fontWeight: '700' },
    pressed: { opacity: 0.75 },
});
