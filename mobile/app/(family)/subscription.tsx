import React, { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check, Crown, ShieldCheck } from 'lucide-react-native';
import { AppText, Button, Card, Screen } from '../../src/components/ui';
import { BetaBadge } from '../../src/components/BetaBadge';
import { ErrorCard, LoadingCard } from '../../src/features/family/FamilyUi';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { subscriptionApi } from '../../src/api/endpoints';
import { effectivePlanOf, formatPrice, historyLabel, seniorsLabel, type PlanCatalogEntry } from '../../src/subscription/plans';
import { getErrorMessage } from '../../src/utils/errorMessage';
import { radius } from '../../src/theme';

type Billing = 'monthly' | 'annual';

/**
 * Formules de l'espace Famille : le catalogue (prix, limites, arguments)
 * vient de l'API, la formule effective vient du profil connecté.
 * La souscription dans l'app arrive ensuite (achats Apple/Google).
 */
export default function FamilySubscriptionScreen() {
  const { user } = useAuth();
  const { colors } = useAppearance();
  const [plans, setPlans] = useState<PlanCatalogEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [billing, setBilling] = useState<Billing>('monthly');
  const [notice, setNotice] = useState(false);
  const current = effectivePlanOf(user);

  const load = useCallback(async () => {
    try {
      setPlans(await subscriptionApi.listPlans());
      setError(null);
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <Screen>
      <View style={[styles.heroIcon, { backgroundColor: colors.accentTealSoft }]}>
        {current === 'ESSENTIEL' ? <Crown size={30} color={colors.accentTeal} /> : <ShieldCheck size={30} color={colors.accentTeal} />}
      </View>
      <AppText variant="huge">Formules Izivey</AppText>
      <AppText color={colors.inkSoft}>
        Votre proche senior garde l’app gratuitement. Choisissez la formule qui accompagne votre famille.
      </AppText>
      {user?.isBetaTester && <BetaBadge />}

      {notice && (
        <Card tone="warn">
          <AppText variant="title">Souscription bientôt disponible</AppText>
          <AppText color={colors.inkSoft}>
            Les paiements ouvriront très bientôt directement dans l’app. En attendant, votre accès actuel ne change pas.
          </AppText>
        </Card>
      )}

      {plans === null && !error && <LoadingCard label="Je récupère les formules…" />}
      {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}

      {plans && (
        <>
          <View style={[styles.toggle, { backgroundColor: colors.primarySoft }]} accessibilityRole="radiogroup" accessibilityLabel="Période de facturation">
            <BillingOption active={billing === 'monthly'} label="Mensuel" onPress={() => setBilling('monthly')} />
            <BillingOption active={billing === 'annual'} label="Annuel · 2 mois offerts" onPress={() => setBilling('annual')} />
          </View>
          {plans.map((entry) => (
            <PlanCard
              key={entry.plan}
              entry={entry}
              billing={billing}
              isCurrent={entry.plan === current}
              onChoose={() => setNotice(true)}
            />
          ))}
        </>
      )}

      <Button
        label="Continuer dans mon espace Famille"
        variant="ghost"
        onPress={() => router.replace('/(family)/(tabs)')}
      />
    </Screen>
  );
}

function BillingOption({ active, label, onPress }: Readonly<{ active: boolean; label: string; onPress: () => void }>) {
  const { colors } = useAppearance();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.toggleOption, active && { backgroundColor: colors.surface, ...styles.toggleOptionActive }]}
    >
      <AppText variant="small" color={active ? colors.primary : colors.inkSoft} style={active && styles.toggleLabelActive}>
        {label}
      </AppText>
    </Pressable>
  );
}

function PlanCard({ entry, billing, isCurrent, onChoose }: Readonly<{
  entry: PlanCatalogEntry;
  billing: Billing;
  isCurrent: boolean;
  onChoose: () => void;
}>) {
  const { colors } = useAppearance();
  const paid = entry.monthlyPriceEur !== null && entry.annualPriceEur !== null;
  const monthlyEquivalent = paid && billing === 'annual'
    ? formatPrice(entry.annualPriceEur as number / 12)
    : null;
  return (
    <Card style={entry.highlighted && !isCurrent ? [styles.highlighted, { borderColor: colors.primary }] : undefined}>
      <View style={styles.cardHeader}>
        <AppText variant="title">{entry.name}</AppText>
        <View style={styles.badges}>
          {entry.highlighted && !isCurrent && (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <AppText variant="small" color={colors.white}>La plus choisie</AppText>
            </View>
          )}
          {isCurrent && (
            <View style={[styles.badge, { backgroundColor: colors.okSoft }]}>
              <AppText variant="small" color={colors.ok}>Votre formule</AppText>
            </View>
          )}
        </View>
      </View>
      <AppText color={colors.inkSoft}>{entry.tagline}</AppText>

      {paid ? (
        <View style={styles.priceRow}>
          <AppText variant="huge">
            {billing === 'monthly' ? formatPrice(entry.monthlyPriceEur as number) : monthlyEquivalent}
          </AppText>
          <AppText color={colors.inkSoft}>
            {billing === 'monthly' ? '/mois, sans engagement' : `/mois, ${formatPrice(entry.annualPriceEur as number)} par an`}
          </AppText>
        </View>
      ) : (
        <AppText variant="huge">Gratuit</AppText>
      )}

      <AppText variant="small" color={colors.inkSoft}>
        {seniorsLabel(entry.maxSeniors)} · {historyLabel(entry.historyDays)}
      </AppText>
      {entry.highlights.map((highlight) => (
        <View key={highlight} style={styles.highlightRow}>
          <Check size={17} color={colors.ok} />
          <AppText variant="small" style={styles.highlightText}>{highlight}</AppText>
        </View>
      ))}

      {isCurrent ? (
        <Button label="C’est votre formule" variant="ghost" disabled onPress={() => undefined} />
      ) : entry.plan === 'ESSENTIEL' ? (
        <Button label="Revenir à Essentiel" variant="ghost" onPress={onChoose} />
      ) : (
        <Button
          label={`Choisir ${entry.name}`}
          variant={entry.highlighted ? 'primary' : 'ghost'}
          onPress={onChoose}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  heroIcon: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  toggle: { flexDirection: 'row', borderRadius: radius.pill, padding: 4, gap: 4 },
  toggleOption: { flex: 1, borderRadius: radius.pill, paddingVertical: 10, alignItems: 'center' },
  toggleOptionActive: { elevation: 1 },
  toggleLabelActive: { fontWeight: '700' },
  highlighted: { borderWidth: 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badges: { flexDirection: 'row', gap: 6 },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' },
  highlightRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  highlightText: { flex: 1 },
});
