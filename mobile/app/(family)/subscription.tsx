import React from 'react';
import { router } from 'expo-router';
import { Crown, ShieldCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Screen } from '../../src/components/ui';
import { BetaBadge } from '../../src/components/BetaBadge';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';

/** Paywall unique: ouvert depuis la navigation ou lorsqu'une fonction premium est demandée. */
export default function FamilySubscriptionScreen() {
  const { user } = useAuth();
  const { colors } = useAppearance();
  const hasAccess = Boolean(user?.premiumAccess);

  return (
    <Screen>
      <View style={[styles.heroIcon, { backgroundColor: colors.accentTealSoft }]}>
        {hasAccess ? <ShieldCheck size={30} color={colors.accentTeal} /> : <Crown size={30} color={colors.accentTeal} />}
      </View>
      <AppText variant="huge" style={styles.title}>{hasAccess ? 'Votre accès SeniorCare' : 'Découvrez SeniorCare Famille'}</AppText>
      <AppText color={colors.inkSoft}>
        {hasAccess
          ? 'Votre compte dispose actuellement des fonctions premium.'
          : 'L’espace Famille et ses services sont accessibles avec un abonnement ou une invitation à la bêta.'}
      </AppText>
      {user?.isBetaTester && <BetaBadge />}

      <Card style={styles.benefits}>
        <AppText variant="title">Toutes les fonctions Famille</AppText>
        <AppText color={colors.inkSoft}>Suivi des proches, alertes, agenda partagé, informations de santé, photos et services associés.</AppText>
        {user?.isBetaTester && <AppText color={colors.accentTeal}>Accès bêta actif · aucun paiement requis</AppText>}
      </Card>

      {!hasAccess && (
        <Card tone="warn">
          <AppText variant="title">Les formules arrivent bientôt</AppText>
          <AppText color={colors.inkSoft}>
            La souscription sera proposée directement dans l’application. En attendant, l’accès est réservé aux comptes bêta activés par l’équipe SeniorCare.
          </AppText>
        </Card>
      )}
      <Button
        label={hasAccess ? 'Continuer vers l’application' : 'Continuer dans mon espace Famille'}
        onPress={() => router.replace('/(family)/(tabs)')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroIcon: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  title: { marginBottom: 4 },
  benefits: { marginTop: 16 },
});
