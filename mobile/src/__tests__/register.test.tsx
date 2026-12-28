import React from 'react';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import RegisterScreen from '../../app/(auth)/register';
import { authApi } from '../api/endpoints';
import { router } from 'expo-router';
import { mockAppContexts, seniorUser } from './fixtures';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../context/AppearanceContext', () => ({ useAppearance: jest.fn() }));
jest.mock('../context/AccessibilityContext', () => ({ useAccessibility: jest.fn() }));
jest.mock('../api/endpoints', () => ({ authApi: { register: jest.fn() } }));

const mockRouter = router as unknown as { replace: jest.Mock; back: jest.Mock };
const mockRegister = authApi.register as unknown as jest.Mock;
const signIn = jest.fn();

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Prénom et nom'), 'Marie Dupont');
  await user.type(screen.getByLabelText('Adresse e-mail'), '  MARIE@EXAMPLE.COM ');
  await user.type(screen.getByLabelText('Mot de passe (12 caractères minimum)'), 'mot-de-passe-long');
}

async function acceptBothConsents(user: ReturnType<typeof userEvent.setup>) {
  const checkboxes = screen.getAllByRole('checkbox');
  await user.press(checkboxes[0]);
  await user.press(checkboxes[1]);
}

describe('Inscription', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAppContexts({ signIn });
    mockRegister.mockResolvedValue({ accessToken: 'token', user: seniorUser });
  });

  it('crée un compte senior puis redirige vers l’accueil', async () => {
    const user = userEvent.setup();
    await render(<RegisterScreen />);

    await fillValidForm(user);
    await user.type(screen.getByLabelText('Téléphone (facultatif)'), '06 12 34 56 78');
    await acceptBothConsents(user);
    await user.press(screen.getByLabelText('Créer mon compte'));

    await waitFor(() => expect(mockRegister).toHaveBeenCalledWith({
      fullName: 'Marie Dupont',
      email: 'marie@example.com',
      phone: '06 12 34 56 78',
      password: 'mot-de-passe-long',
      role: 'SENIOR',
      termsAccepted: true,
      privacyPolicyAccepted: true,
    }));
    expect(signIn).toHaveBeenCalledWith({ accessToken: 'token', user: seniorUser });
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('reste désactivé sans les deux consentements', async () => {
    const user = userEvent.setup();
    await render(<RegisterScreen />);

    await fillValidForm(user);
    await user.press(screen.getByLabelText('Créer mon compte'));

    expect(mockRegister).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('masque le téléphone et l’omet pour un proche', async () => {
    const user = userEvent.setup();
    await render(<RegisterScreen />);

    await user.press(screen.getAllByRole('radio')[1]);
    expect(screen.queryByLabelText('Téléphone (facultatif)')).toBeNull();

    await fillValidForm(user);
    await acceptBothConsents(user);
    await user.press(screen.getByLabelText('Créer mon compte'));

    await waitFor(() => expect(mockRegister).toHaveBeenCalledWith(expect.objectContaining({
      role: 'FAMILY',
      termsAccepted: true,
      privacyPolicyAccepted: true,
    })));
    expect(mockRegister.mock.calls[0][0]).not.toHaveProperty('phone');
  });

  it('affiche l’erreur serveur sans rediriger', async () => {
    mockRegister.mockRejectedValue(new Error('Cet e-mail est déjà utilisé.'));
    const user = userEvent.setup();
    await render(<RegisterScreen />);

    await fillValidForm(user);
    await acceptBothConsents(user);
    await user.press(screen.getByLabelText('Créer mon compte'));

    await waitFor(() => expect(screen.getByText('Cet e-mail est déjà utilisé.')).toBeTruthy());
    expect(signIn).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});
