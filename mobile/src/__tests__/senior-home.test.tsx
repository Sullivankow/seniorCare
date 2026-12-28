import React from 'react';
import * as mockReact from 'react';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import SeniorHome from '../../app/(senior)/index';
import { alertsApi, checkinsApi, seniorCalendarApi } from '../api/endpoints';
import { usePhotoNotifications } from '../features/photos/PhotoNotificationContext';
import { syncCheckInReminders } from '../services/checkInReminder';
import { mockAppContexts, seniorUser } from './fixtures';
import type { Alert, CheckIn } from '../types';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useFocusEffect: (callback: () => void) => mockReact.useEffect(() => { callback(); }, [callback]),
}));
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../context/AppearanceContext', () => ({ useAppearance: jest.fn() }));
jest.mock('../context/AccessibilityContext', () => ({ useAccessibility: jest.fn() }));
jest.mock('../api/endpoints', () => ({
  checkinsApi: { last: jest.fn(), create: jest.fn() },
  alertsApi: { myActive: jest.fn(), create: jest.fn(), resolve: jest.fn(), updatePosition: jest.fn() },
  seniorCalendarApi: { list: jest.fn() },
}));
jest.mock('../hooks/useRealtime', () => ({ useRealtime: jest.fn() }));
jest.mock('../features/photos/PhotoNotificationContext', () => ({ usePhotoNotifications: jest.fn() }));
jest.mock('../services/checkInReminder', () => ({ syncCheckInReminders: jest.fn() }));
jest.mock('../services/sosLocation', () => ({ getSosCoordinates: jest.fn() }));
// Parcours hors sujet : vocaux, appel et demandes d’aide ont leurs propres écrans.
jest.mock('../features/senior/VoiceMessageRecorder', () => ({ VoiceMessageRecorder: () => null }));
jest.mock('../features/senior/CallContactPicker', () => ({ CallContactPicker: () => null }));
jest.mock('../features/senior/HelpRequestSheet', () => ({ HelpRequestSheet: () => null }));

const mockLast = checkinsApi.last as unknown as jest.Mock;
const mockCreate = checkinsApi.create as unknown as jest.Mock;
const mockMyActive = alertsApi.myActive as unknown as jest.Mock;
const mockCalendarList = seniorCalendarApi.list as unknown as jest.Mock;
const mockSyncReminders = syncCheckInReminders as unknown as jest.Mock;

const todayCheckIn: CheckIn = {
  id: 'checkin-1',
  seniorId: seniorUser.id,
  status: 'OK',
  note: null,
  createdAt: new Date().toISOString(),
};
const noActiveAlert: Alert | null = null;

describe('Pointage du senior', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAppContexts({ user: seniorUser });
    (usePhotoNotifications as jest.Mock).mockReturnValue({
      hasUnreadPhotos: false,
      unreadPhotoCount: 0,
      checkForNewPhotos: jest.fn(),
    });
    mockSyncReminders.mockResolvedValue(undefined);
    mockLast.mockResolvedValue(null);
    mockMyActive.mockResolvedValue(noActiveAlert);
    mockCalendarList.mockResolvedValue([]);
  });

  it('affiche le pointage du jour et propose un nouveau signe', async () => {
    mockLast.mockResolvedValue(todayCheckIn);
    await render(<SeniorHome />);

    await waitFor(() => expect(screen.getByLabelText(/Envoyer un nouveau signe/)).toBeTruthy());
    expect(screen.getByText(/Signe envoyé aujourd’hui à/)).toBeTruthy();
  });

  it('envoie « Je vais bien » et confirme l’envoi', async () => {
    mockCreate.mockResolvedValue(todayCheckIn);
    const user = userEvent.setup();
    await render(<SeniorHome />);

    await user.press(screen.getByLabelText(/Je vais bien/));

    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith('OK'));
    expect(screen.getByText('Votre message « Je vais bien » a été envoyé à vos proches reliés.')).toBeTruthy();
  });

  it('envoie « Pas très en forme » avec le bon libellé', async () => {
    mockCreate.mockResolvedValue({ ...todayCheckIn, status: 'NOT_GREAT' });
    const user = userEvent.setup();
    await render(<SeniorHome />);

    await user.press(screen.getByLabelText('Je ne suis pas très en forme. Prévenir mes proches'));

    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith('NOT_GREAT', 'Pas très en forme'));
    expect(screen.getByText('Votre message « Pas très en forme » a été envoyé à vos proches reliés.')).toBeTruthy();
  });

  it('affiche une erreur quand le chargement échoue', async () => {
    mockLast.mockRejectedValue(new Error('Plus de réseau.'));
    await render(<SeniorHome />);

    await waitFor(() => expect(screen.getByText('Vos informations ne sont pas disponibles')).toBeTruthy());
    expect(screen.getByText('Plus de réseau.')).toBeTruthy();
  });
});
