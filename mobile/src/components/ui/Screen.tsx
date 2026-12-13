import React from 'react';
import { RefreshControlProps, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppearance } from '../../context/AppearanceContext';
import { useInterfaceDensity } from '../../context/InterfaceDensityContext';
import { spacing } from '../../theme';

interface Props {
  children: React.ReactNode;
  /** Active le pull-to-refresh (passer un <RefreshControl />). */
  refreshControl?: React.ReactElement<RefreshControlProps>;
  /** Contenu non scrollable (écrans courts, centrés). */
  fixed?: boolean;
  backgroundColor?: string;
  /** Réserve l'espace de la barre d'onglets flottante sur les écrans senior. */
  reserveTabBarSpace?: boolean;
}

/** Conteneur d'écran standard : zone sûre, fond, marges, scroll. */
export function Screen({ children, refreshControl, fixed, backgroundColor, reserveTabBarSpace }: Readonly<Props>) {
  const { colors } = useAppearance();
  const density = useInterfaceDensity();
  const contentStyle = [
    styles.content,
    density === 'family' && styles.familyContent,
    reserveTabBarSpace && (density === 'family' ? styles.familyTabBarContent : styles.tabBarContent),
  ];
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: backgroundColor ?? colors.bg }]}>
      {fixed ? (
        <View style={contentStyle}>{children}</View>
      ) : (
        <ScrollView contentContainerStyle={contentStyle} refreshControl={refreshControl} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.page, gap: 14, flexGrow: 1 },
  familyContent: { padding: spacing.page, gap: 14 },
  tabBarContent: { paddingBottom: 104 },
  familyTabBarContent: { paddingBottom: 112 },
});
