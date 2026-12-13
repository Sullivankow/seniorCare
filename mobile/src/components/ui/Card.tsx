import React from 'react';
import { StyleSheet, View, ViewStyle, StyleProp } from 'react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { useInterfaceDensity } from '../../context/InterfaceDensityContext';
import { radius, shadow } from '../../theme';

interface Props {
  readonly children: React.ReactNode;
  readonly tone?: 'ok' | 'warn' | 'danger';
  readonly style?: StyleProp<ViewStyle>;
}

/** Surface blanche arrondie. `tone` colore le fond pour signaler un état (ok / alerte). */
export function Card({ children, tone, style }: Readonly<Props>) {
  const { colors } = useAppearance();
  const density = useInterfaceDensity();
  let backgroundColor = colors.surface;
  if (tone === 'ok') backgroundColor = colors.okSoft;
  else if (tone === 'warn') backgroundColor = colors.warnSoft;
  else if (tone === 'danger') backgroundColor = colors.dangerSoft;
  return <View style={[styles.card, density === 'family' && styles.familyCard, { backgroundColor, borderColor: colors.line }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: 20, gap: 10, borderWidth: 1, ...shadow.card },
  familyCard: { borderRadius: radius.md, padding: 16, gap: 8, shadowOpacity: 0, elevation: 0 },
});
