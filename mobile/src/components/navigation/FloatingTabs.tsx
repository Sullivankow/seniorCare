import React from 'react';
import { StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../../context/AppearanceContext';
import { useInterfaceDensity } from '../../context/InterfaceDensityContext';
import { FamilyMenu } from './FamilyMenu';

interface Props {
    readonly children: React.ReactNode;
}

export function FloatingTabs({ children }: Props) {
    const { colors, mode } = useAppearance();
    const density = useInterfaceDensity();
    const insets = useSafeAreaInsets();

    return (
        <Tabs
            screenOptions={{
                headerShown: density === 'family',
                headerLeft: density === 'family' ? () => <FamilyMenu alignment="start" /> : undefined,
                headerStyle: { backgroundColor: colors.bg },
                headerShadowVisible: false,
                headerTitleStyle: { color: colors.ink, fontSize: 18, fontWeight: '700' },
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.inkSoft,
                // Les libellés restent visibles dans l'espace senior : les icônes seules
                // sont difficiles à mémoriser et à distinguer rapidement.
                tabBarShowLabel: true,
                tabBarItemStyle: { alignItems: 'center', justifyContent: 'center' },
                tabBarIconStyle: { margin: 0, transform: [{ translateY: density === 'family' ? 0 : -2 }] },
                tabBarLabelStyle: density === 'family' ? styles.familyLabel : styles.seniorLabel,
                tabBarBackground: () => (
                    <BlurView
                        tint={mode === 'dark' ? 'dark' : 'light'}
                        intensity={90}
                        style={[
                            StyleSheet.absoluteFill,
                            styles.glassBackground,
                            { backgroundColor: mode === 'dark' ? 'rgba(17, 27, 31, 0.68)' : 'rgba(255, 255, 255, 0.62)' },
                        ]}
                    />
                ),
                tabBarStyle: {
                    backgroundColor: 'transparent',
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.18)' : 'rgba(21, 37, 45, 0.12)',
                    borderRadius: density === 'family' ? 18 : 28,
                    bottom: Math.max(insets.bottom, 8) + 8,
                    elevation: 8,
                    height: density === 'family' ? 64 : 82,
                    left: 12,
                    overflow: 'hidden',
                    paddingVertical: 0,
                    position: 'absolute',
                    right: 12,
                    shadowColor: '#15252D',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.14,
                    shadowRadius: 14,
                },
            }}
        >
            {children}
        </Tabs>
    );
}

const styles = StyleSheet.create({
    glassBackground: { borderRadius: 28 },
    familyLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
    seniorLabel: { fontSize: 12, fontWeight: '700', marginBottom: 8 },
});
