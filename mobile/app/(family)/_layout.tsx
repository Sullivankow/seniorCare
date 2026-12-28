import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { InterfaceDensityProvider } from '../../src/context/InterfaceDensityContext';
import { AccountMenu } from '../../src/components/navigation/AccountMenu';

/** Garde : seuls les comptes FAMILLE accèdent à cette interface. */
export default function FamilyLayout() {
  const { user, loading } = useAuth();
  const { colors } = useAppearance();
  if (loading) return null;
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'FAMILY') return <Redirect href="/" />;
  return (
    <InterfaceDensityProvider density="family">
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontWeight: '700', color: colors.ink },
          headerShadowVisible: false,
          headerBackTitle: 'Retour',
          headerRight: () => <AccountMenu alignment="end" />,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="alerts" options={{ title: 'Alertes', headerRight: () => null }} />
        <Stack.Screen name="archive" options={{ title: 'Urgences passées', headerRight: () => null }} />
        <Stack.Screen name="profile" options={{ title: 'Mon profil', headerRight: () => null }} />
        <Stack.Screen name="settings" options={{ title: 'Réglages', headerRight: () => null }} />
        <Stack.Screen name="support" options={{ title: 'Aide et contact', headerRight: () => null }} />
        <Stack.Screen name="subscription" options={{ title: 'Abonnement', headerLeft: () => null, headerRight: () => null }} />
        <Stack.Screen name="settings-pages" options={{ headerShown: false, headerRight: () => null }} />
        <Stack.Screen name="add-senior" options={{ title: 'Ajouter un proche', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]" options={{ title: 'Fiche du proche' }} />
        <Stack.Screen name="senior/[id]/history" options={{ title: 'Historique des pointages', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]/services" options={{ title: 'Services', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]/day-plan" options={{ title: 'Agenda partagé', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]/photos" options={{ title: 'Album photo', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]/voice-messages" options={{ title: 'Messages vocaux', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]/prescriptions" options={{ title: 'Ordonnances', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]/medications" options={{ title: 'Traitements', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]/specialists" options={{ title: 'Médecins', headerRight: () => null }} />
        <Stack.Screen name="senior/[id]/health-profile" options={{ title: 'Fiche santé', headerRight: () => null }} />
      </Stack>
    </InterfaceDensityProvider>
  );
}
