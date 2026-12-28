import { font, getColors } from '../theme';
import type { User } from '../types';
import { useAppearance } from '../context/AppearanceContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useAuth } from '../context/AuthContext';

/** Palette réelle : les écrans restent testés avec leurs vraies couleurs. */
export const lightColors = getColors('light');

export const seniorUser: User = {
  id: 'senior-1',
  fullName: 'Marie Dupont',
  email: 'marie@example.com',
  role: 'SENIOR',
} as User;

export const familyUser: User = {
  id: 'family-1',
  fullName: 'Paul Dupont',
  email: 'paul@example.com',
  role: 'FAMILY',
  effectivePlan: 'ESSENTIEL',
} as User;

/**
 * Configure les contextes partagés. Chaque fichier de test déclare les
 * jest.mock correspondants ; ce helper ne pose que les implémentations.
 */
export function mockAppContexts(options: { user?: User | null; signIn?: jest.Mock }) {
  (useAppearance as jest.Mock).mockReturnValue({ mode: 'light', colors: lightColors, setMode: jest.fn() });
  (useAccessibility as jest.Mock).mockReturnValue({
    textSize: 'standard',
    textScale: 1,
    textStyles: {
      body: { fontSize: font.body, lineHeight: font.body * 1.4 },
      small: { fontSize: font.small, lineHeight: font.small * 1.4 },
      title: { fontSize: font.title, fontWeight: '700', lineHeight: font.title * 1.2 },
      huge: { fontSize: font.huge, fontWeight: '800', lineHeight: font.huge * 1.15 },
    },
    setTextSize: jest.fn(),
  });
  (useAuth as jest.Mock).mockReturnValue({
    user: options.user ?? null,
    token: options.user ? 'test-token' : null,
    loading: false,
    sessionNotice: null,
    clearSessionNotice: jest.fn(),
    signIn: options.signIn ?? jest.fn(),
    signOut: jest.fn(),
    updateUser: jest.fn(),
  });
}
