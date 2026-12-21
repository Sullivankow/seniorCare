import React from 'react';
import { router } from 'expo-router';
import { Crown } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card } from './ui';
import { useAppearance } from '../context/AppearanceContext';

/** Carte commune qui mène aux formules depuis les écrans Famille accessibles gratuitement. */
export function PremiumAccessCard() {
  const { colors } = useAppearance();
  return (
    <Card style={styles.card}>
      <View style={[styles.icon, { backgroundColor: colors.accentAmberSoft }]}>
        <Crown size={22} color={colors.accentAmber} />
      </View>
      <AppText variant="title">Découvrez les services SeniorCare</AppText>
      <AppText color={colors.inkSoft}>
        Votre espace reste accessible. Les services de suivi et d’accompagnement sont inclus avec un abonnement ou l’accès bêta.
      </AppText>
      <Button label="Voir l’abonnement et les formules" onPress={() => router.push('/(family)/subscription')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 8 },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
