import React, { ElementRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { CircleCheck, KeyRound } from 'lucide-react-native';
import { Screen, AppText, Button, Card, ErrorText } from '../../src/components/ui';
import { familyApi } from '../../src/api/endpoints';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';
import { useAppearance } from '../../src/context/AppearanceContext';
import { useAccessibility } from '../../src/context/AccessibilityContext';
import { radius, spacing } from '../../src/theme';

/** Ajout guidé : code en 6 cases, retour de succès clair avant de revenir à Aujourd'hui. */
export default function AddSeniorScreen() {
    const { colors } = useAppearance();
    const { textScale } = useAccessibility();
    const [code, setCode] = useState('');
    const [linkedName, setLinkedName] = useState<string | null>(null);
    const inputRef = useRef<ElementRef<typeof TextInput>>(null);

    const link = useAsyncAction(async () => {
        const senior = await familyApi.linkSenior(code.trim().toUpperCase());
        setLinkedName(senior.fullName);
    });

    if (linkedName) {
        return (
            <Screen>
                <Card style={styles.successCard}>
                    <CircleCheck size={44} color={colors.ok} />
                    <AppText variant="title" center>Vous suivez {linkedName}</AppText>
                    <AppText color={colors.inkSoft} center>
                        Ses pointages, son agenda partagé et ses alertes apparaîtront dans votre espace famille.
                    </AppText>
                    <Button label="Voir ses nouvelles" onPress={() => router.replace('/')} />
                </Card>
            </Screen>
        );
    }

    const boxes = Array.from({ length: 6 }, (_, index) => code[index] ?? '');

    return (
        <Screen>
            <View style={styles.heading}>
                <AppText variant="huge">Ajouter un proche</AppText>
                <AppText color={colors.inkSoft}>
                    Demandez à votre proche le code à 6 caractères affiché sur son écran,
                    puis saisissez-le ici. Il pourra retirer votre accès à tout moment.
                </AppText>
            </View>

            <Card style={styles.card}>
                <View style={styles.cardHeader}>
                    <View style={[styles.iconBox, { backgroundColor: colors.accentTealSoft }]}>
                        <KeyRound size={20} color={colors.accentTeal} />
                    </View>
                    <AppText variant="title">Code du proche</AppText>
                </View>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Saisir le code du proche"
                    onPress={() => inputRef.current?.focus()}
                    style={styles.boxes}
                >
                    {boxes.map((char, index) => (
                        <View
                            key={index}
                            style={[
                                styles.box,
                                {
                                    borderColor: index === code.length ? colors.primary : colors.line,
                                    backgroundColor: char ? colors.primarySoft : colors.surface,
                                },
                            ]}
                        >
                            <AppText style={{ fontSize: 22 * textScale, fontWeight: '700' }} color={colors.primary}>
                                {char}
                            </AppText>
                        </View>
                    ))}
                </Pressable>
                <TextInput
                    ref={inputRef}
                    accessibilityLabel="Code du proche, 6 caractères"
                    value={code}
                    onChangeText={(value) => setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={6}
                    style={styles.hiddenInput}
                />
                <AppText variant="small" color={colors.inkSoft}>
                    {code.length}/6 caractères. Le code expire au bout de 7 jours, votre proche peut le renouveler.
                </AppText>
                <ErrorText message={link.error} />
                {link.errorCode === 'PLAN_LIMIT_REACHED' && (
                    <Button
                        label="Voir les formules"
                        variant="ghost"
                        onPress={() => router.push('/(family)/subscription')}
                    />
                )}
                <Button
                    label="Suivre ce proche"
                    onPress={() => link.run()}
                    loading={link.loading}
                    disabled={code.trim().length !== 6}
                />
            </Card>
        </Screen>
    );
}

const styles = StyleSheet.create({
    heading: { gap: 6 },
    card: { gap: spacing.md },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    iconBox: { width: 44, height: 44, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    boxes: { flexDirection: 'row', gap: 8, minHeight: 64 },
    box: {
        flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center',
        borderWidth: 1.5, borderRadius: radius.md,
    },
    hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
    successCard: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
});
