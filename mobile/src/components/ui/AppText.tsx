import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useInterfaceDensity } from '../../context/InterfaceDensityContext';

const familyTextSizes = { body: 16, small: 14.5, title: 20, huge: 27 };
const familyLineHeightRatios = { body: 1.4, small: 1.4, title: 1.22, huge: 1.15 };

interface Props {
  readonly children: React.ReactNode;
  readonly variant?: 'body' | 'small' | 'title' | 'huge';
  readonly color?: string;
  readonly style?: StyleProp<TextStyle>;
  readonly center?: boolean;
  readonly numberOfLines?: number;
}

/** Texte avec tailles harmonisées (jamais de fontSize en dur dans les écrans). */
export function AppText({ children, variant = 'body', color, style, center, numberOfLines }: Props) {
  const { colors } = useAppearance();
  const { textScale, textStyles } = useAccessibility();
  const density = useInterfaceDensity();
  const familyFontSize = familyTextSizes[variant];
  const textStyle = density === 'family'
    ? {
      ...textStyles[variant],
      fontSize: familyFontSize * textScale,
      lineHeight: familyFontSize * textScale * familyLineHeightRatios[variant],
    }
    : textStyles[variant];
  return (
    <Text
      style={[
        textStyle,
        { color: color ?? (variant === 'small' ? colors.inkSoft : colors.ink) },
        center && { textAlign: 'center' },
        style,
      ]}
      numberOfLines={numberOfLines}
    >
      {children}
    </Text>
  );
}
