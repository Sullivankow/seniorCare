import React from 'react';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import FamilySubscriptionScreen from '../../app/(family)/subscription';
import { subscriptionApi } from '../api/endpoints';
import { mockAppContexts, familyUser } from './fixtures';
import type { PlanCatalogEntry } from '../subscription/plans';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../context/AppearanceContext', () => ({ useAppearance: jest.fn() }));
jest.mock('../context/AccessibilityContext', () => ({ useAccessibility: jest.fn() }));
jest.mock('../api/endpoints', () => ({ subscriptionApi: { listPlans: jest.fn() } }));

const mockListPlans = subscriptionApi.listPlans as unknown as jest.Mock;

const catalog: PlanCatalogEntry[] = [
  {
    plan: 'ESSENTIEL', name: 'Essentiel', tagline: 'L’indispensable.',
    monthlyPriceEur: null, annualPriceEur: null, maxSeniors: 1, historyDays: 7,
    highlights: ['Pointages temps réel'], highlighted: false,
  },
  {
    plan: 'FAMILLE', name: 'Famille', tagline: 'Le quotidien partagé.',
    monthlyPriceEur: 6.99, annualPriceEur: 69.99, maxSeniors: 3, historyDays: 365,
    highlights: ['Agenda partagé'], highlighted: true,
  },
  {
    plan: 'FAMILLE_PLUS', name: 'Famille Plus', tagline: 'Sans limite.',
    monthlyPriceEur: 9.99, annualPriceEur: 99.99, maxSeniors: null, historyDays: null,
    highlights: ['Dossier santé'], highlighted: false,
  },
];

describe('Abonnement famille', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAppContexts({ user: familyUser });
    mockListPlans.mockResolvedValue(catalog);
  });

  it('affiche le catalogue et la formule actuelle', async () => {
    await render(<FamilySubscriptionScreen />);

    await waitFor(() => expect(screen.getByText('Famille Plus')).toBeTruthy());
    expect(screen.getByText('Essentiel')).toBeTruthy();
    expect(screen.getByText('Famille')).toBeTruthy();
    expect(screen.getByText('6,99 €')).toBeTruthy();
    expect(screen.getByText('Votre formule')).toBeTruthy();
    expect(screen.getByLabelText('C’est votre formule')).toBeTruthy();
  });

  it('bascule en facturation annuelle', async () => {
    const user = userEvent.setup();
    await render(<FamilySubscriptionScreen />);
    await waitFor(() => expect(screen.getByText('Famille Plus')).toBeTruthy());

    await user.press(screen.getByLabelText('Annuel · 2 mois offerts'));

    expect(screen.getByText('5,83 €')).toBeTruthy();
    expect(screen.getByText(/69,99 € par an/)).toBeTruthy();
  });

  it('annonce la souscription bientôt disponible', async () => {
    const user = userEvent.setup();
    await render(<FamilySubscriptionScreen />);
    await waitFor(() => expect(screen.getByText('Famille Plus')).toBeTruthy());

    await user.press(screen.getByLabelText('Choisir Famille'));

    expect(screen.getByText('Souscription bientôt disponible')).toBeTruthy();
  });

  it('propose de réessayer après une erreur de chargement', async () => {
    mockListPlans.mockRejectedValueOnce(new Error('Catalogue indisponible.'));
    const user = userEvent.setup();
    await render(<FamilySubscriptionScreen />);

    await waitFor(() => expect(screen.getByText('Catalogue indisponible.')).toBeTruthy());
    await user.press(screen.getByLabelText('Réessayer'));

    await waitFor(() => expect(screen.getByText('Famille Plus')).toBeTruthy());
    expect(mockListPlans).toHaveBeenCalledTimes(2);
  });
});
