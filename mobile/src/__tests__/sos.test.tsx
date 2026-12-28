import React from 'react';
import * as mockReact from 'react';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import SeniorHome from '../../app/(senior)/index';
import { SosButton } from '../features/senior/SosButton';
import { alertsApi, checkinsApi, seniorCalendarApi } from '../api/endpoints';
import { usePhotoNotifications } from '../features/photos/PhotoNotificationContext';
import { syncCheckInReminders } from '../services/checkInReminder';
import { getSosCoordinates } from '../services/sosLocation';
import { mockAppContexts, seniorUser } from './fixtures';
import type { Alert } from '../types';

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
jest.mock('../features/senior/VoiceMessageRecorder', () => ({ VoiceMessageRecorder: () => null }));
jest.mock('../features/senior/CallContactPicker', () => ({ CallContactPicker: () => null }));
jest.mock('../features/senior/HelpRequestSheet', () => ({ HelpRequestSheet: () => null }));

const mockCreate = alertsApi.create as unknown as jest.Mock;
const mockResolve = alertsApi.resolve as unknown as jest.Mock;
const mockMyActive = alertsApi.myActive as unknown as jest.Mock;
const mockLast = checkinsApi.last as unknown as jest.Mock;
const mockCalendarList = seniorCalendarApi.list as unknown as jest.Mock;

const SOS_LABEL = 'Urgence. Maintenez appuyé pour prévenir votre famille';

const activeAlert: Alert = {
  id: 'alert-1',
  seniorId: seniorUser.id,
  status: 'ACTIVE',
  message: "J'ai besoin d'aide",
  createdAt: new Date().toISOString(),
};

describe('Bouton SOS', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAppContexts({ user: seniorUser });
  });

  it('déclenche après un appui long', async () => {
    const user = userEvent.setup();
    const onTrigger = jest.fn();
    await render(<SosButton onTrigger={onTrigger} />);

    await user.longPress(screen.getByLabelText(SOS_LABEL), { duration: 1600 });

    expect(onTrigger).toHaveBeenCalledTimes(1);
  });

  it('ignore un appui court', async () => {
    const user = userEvent.setup();
    const onTrigger = jest.fn();
    await render(<SosButton onTrigger={onTrigger} />);

    await user.press(screen.getByLabelText(SOS_LABEL));

    expect(onTrigger).not.toHaveBeenCalled();
  });

  it('ignore l’appui long quand il est désactivé', async () => {
    const user = userEvent.setup();
    const onTrigger = jest.fn();
    await render(<SosButton onTrigger={onTrigger} disabled />);

    await user.longPress(screen.getByLabelText(SOS_LABEL), { duration: 1600 });

    expect(onTrigger).not.toHaveBeenCalled();
  });
});

describe('Parcours SOS', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAppContexts({ user: seniorUser });
    (usePhotoNotifications as jest.Mock).mockReturnValue({
      hasUnreadPhotos: false,
      unreadPhotoCount: 0,
      checkForNewPhotos: jest.fn(),
    });
    (syncCheckInReminders as unknown as jest.Mock).mockResolvedValue(undefined);
    (getSosCoordinates as unknown as jest.Mock).mockResolvedValue(null);
    mockLast.mockResolvedValue(null);
    mockMyActive.mockResolvedValue(null);
    mockCalendarList.mockResolvedValue([]);
    mockCreate.mockResolvedValue(activeAlert);
  });

  it('envoie un SOS après un appui long et confirme', async () => {
    const user = userEvent.setup();
    await render(<SeniorHome />);

    await user.longPress(screen.getByLabelText(SOS_LABEL), { duration: 1600 });

    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith("J'ai besoin d'aide"));
    expect(screen.getByText('Votre famille a été prévenue')).toBeTruthy();
  });

  it('annule une alerte active', async () => {
    mockMyActive.mockResolvedValue(activeAlert);
    mockResolve.mockResolvedValue({ ...activeAlert, status: 'RESOLVED' });
    const user = userEvent.setup();
    await render(<SeniorHome />);

    await user.press(screen.getByLabelText("C'était une erreur : annuler"));

    await waitFor(() => expect(mockResolve).toHaveBeenCalledWith('alert-1'));
    expect(screen.getByLabelText(SOS_LABEL)).toBeTruthy();
  });
});
