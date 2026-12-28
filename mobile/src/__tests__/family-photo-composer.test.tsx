import React from 'react';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { FamilyPhotoComposer } from '../features/photos/FamilyPhotoComposer';
import { familyPhotosApi } from '../api/endpoints';
import * as ImagePicker from 'expo-image-picker';
import { mockAppContexts, familyUser } from './fixtures';
import type { FamilyPhoto } from '../types';

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
}));
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../context/AppearanceContext', () => ({ useAppearance: jest.fn() }));
jest.mock('../context/AccessibilityContext', () => ({ useAccessibility: jest.fn() }));
jest.mock('../api/endpoints', () => ({ familyPhotosApi: { upload: jest.fn() } }));

const mockRequestLibrary = ImagePicker.requestMediaLibraryPermissionsAsync as unknown as jest.Mock;
const mockLaunchLibrary = ImagePicker.launchImageLibraryAsync as unknown as jest.Mock;
const mockUpload = familyPhotosApi.upload as unknown as jest.Mock;
const onUploaded = jest.fn().mockResolvedValue(undefined);

const pickedAsset = {
  uri: 'file:///photo.jpg',
  fileName: 'photo.jpg',
  mimeType: 'image/jpeg',
  width: 1200,
  height: 900,
};

const sentPhoto: FamilyPhoto = {
  id: 'photo-1',
  seniorId: 'senior-1',
  senderName: 'Paul Dupont',
  mimeType: 'image/jpeg',
  fileSizeBytes: 12345,
  caption: 'On pense fort à toi !',
  memoryDate: '2024-12-25',
  surpriseDate: null,
  likedAt: null,
  createdAt: new Date().toISOString(),
};

describe('Envoi de photo famille', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAppContexts({ user: familyUser });
    mockRequestLibrary.mockResolvedValue({ granted: true });
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [pickedAsset] });
    mockUpload.mockResolvedValue(sentPhoto);
  });

  it('envoie une photo avec petit mot et date du souvenir', async () => {
    const user = userEvent.setup();
    await render(<FamilyPhotoComposer seniorId="senior-1" onUploaded={onUploaded} />);

    await user.press(screen.getByLabelText('Choisir une photo dans la galerie'));
    await user.type(screen.getByLabelText('Petit mot pour votre proche'), 'On pense fort à toi !');
    await user.type(screen.getByLabelText('Date du souvenir (facultative)'), '25/12/2024');
    await user.press(screen.getByLabelText('Envoyer à mon proche'));

    await waitFor(() => expect(mockUpload).toHaveBeenCalledWith(
      'senior-1',
      { uri: 'file:///photo.jpg', name: 'photo.jpg', type: 'image/jpeg', blob: undefined },
      { caption: 'On pense fort à toi !', memoryDate: '2024-12-25' },
    ));
    expect(screen.getByText('Photo envoyée à votre proche.')).toBeTruthy();
    expect(onUploaded).toHaveBeenCalled();
  });

  it('n’envoie rien sans photo choisie', async () => {
    const user = userEvent.setup();
    await render(<FamilyPhotoComposer seniorId="senior-1" onUploaded={onUploaded} />);

    await user.press(screen.getByLabelText('Envoyer à mon proche'));

    expect(mockUpload).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it('rejette une date de souvenir invalide', async () => {
    const user = userEvent.setup();
    await render(<FamilyPhotoComposer seniorId="senior-1" onUploaded={onUploaded} />);

    await user.press(screen.getByLabelText('Choisir une photo dans la galerie'));
    await user.type(screen.getByLabelText('Date du souvenir (facultative)'), '32/13/2024');
    await user.press(screen.getByLabelText('Envoyer à mon proche'));

    await waitFor(() => expect(
      screen.getByText('Saisissez une date valide au format JJ/MM/AAAA.'),
    ).toBeTruthy());
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it('affiche l’erreur d’envoi sans perdre la photo', async () => {
    mockUpload.mockRejectedValue(new Error('Envoi impossible.'));
    const user = userEvent.setup();
    await render(<FamilyPhotoComposer seniorId="senior-1" onUploaded={onUploaded} />);

    await user.press(screen.getByLabelText('Choisir une photo dans la galerie'));
    await user.press(screen.getByLabelText('Envoyer à mon proche'));

    await waitFor(() => expect(screen.getByText('Envoi impossible.')).toBeTruthy());
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it('explique un refus d’accès à la photothèque', async () => {
    mockRequestLibrary.mockResolvedValue({ granted: false });
    const user = userEvent.setup();
    await render(<FamilyPhotoComposer seniorId="senior-1" onUploaded={onUploaded} />);

    await user.press(screen.getByLabelText('Choisir une photo dans la galerie'));

    await waitFor(() => expect(
      screen.getByText('Autorisez l’accès aux photos pour choisir une image.'),
    ).toBeTruthy());
    expect(mockLaunchLibrary).not.toHaveBeenCalled();
  });
});
