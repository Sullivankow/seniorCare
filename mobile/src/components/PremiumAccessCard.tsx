import React from 'react';
import { router } from 'expo-router';
import { Crown } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card } from './ui';
import { useAppearance } from '../context/AppearanceContext';

/** Carte upsell pour les comptes Essentiel : mène aux formules depuis les écrans gratuits. */
export function PremiumAccessCard() {
  const { colors } = useAppearance();
  return (
    <Card style={styles.card}>
      <View style={[styles.icon, { backgroundColor: colors.accentAmberSoft }]}>
        <Crown size={22} color={colors.accentAmber} />
      </View>
      <AppText variant="title">Débloquez les services Famille</AppText>
      <AppText color={colors.inkSoft}>
        Agenda partagé, photos, messages vocaux et dossier santé : découvrez les formules Famille et Famille Plus.
      </AppText>
      <Button label="Voir les formules" variant="ghost" onPress={() => router.push('/(family)/subscription')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 8 },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
