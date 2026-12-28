import React from 'react';
import * as mockReact from 'react';
import { render, screen } from '@testing-library/react-native';
import { SettingsInfoPage } from '../SettingsInfoPage';
import { privacySections, termsSections } from '../legalDocuments';
import { mockAppContexts } from '../../../__tests__/fixtures';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useFocusEffect: (callback: () => void) => mockReact.useEffect(() => { callback(); }, [callback]),
}));
jest.mock('../../../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../../context/AppearanceContext', () => ({ useAppearance: jest.fn() }));
jest.mock('../../../context/AccessibilityContext', () => ({ useAccessibility: jest.fn() }));

describe('écrans légaux', () => {
  beforeEach(() => {
    mockAppContexts({ user: null });
  });

  it('affiche les CGU avec leurs rubriques', async () => {
    await render(<SettingsInfoPage title="Conditions d’utilisation" sections={termsSections} />);

    expect(screen.getByText('Conditions d’utilisation')).toBeTruthy();
    expect(screen.getByText('Données de santé : consentement explicite')).toBeTruthy();
    expect(screen.getByText('Limites du service')).toBeTruthy();
  });

  it('affiche la politique de confidentialité avec l’hébergeur', async () => {
    await render(<SettingsInfoPage title="Politique de confidentialité" sections={privacySections} />);

    expect(screen.getByText('Responsable du traitement')).toBeTruthy();
    expect(screen.getByText('Durées de conservation')).toBeTruthy();
    expect(screen.getAllByText(/OVH SAS/).length).toBeGreaterThan(0);
  });
});
