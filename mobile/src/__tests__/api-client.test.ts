import {
  ApiError,
  downloadPrivateFile,
  request,
  setAuthToken,
  setUnauthorizedHandler,
} from '../api/client';

const fetchMock = jest.fn();
const testGlobal = globalThis as typeof globalThis & { __DEV__: boolean };
const originalDev = testGlobal.__DEV__;

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)),
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
  };
}

describe('Client API — message d’erreur réseau', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = fetchMock;
    setAuthToken(null);
    setUnauthorizedHandler(null);
    testGlobal.__DEV__ = true;
  });

  afterAll(() => {
    testGlobal.__DEV__ = originalDev;
  });

  it('aide au diagnostic local en développement', async () => {
    fetchMock.mockRejectedValue(new Error('Network request failed'));

    const failure = await request('POST', '/checkins', {}).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    const message = (failure as ApiError).message;
    expect(message).toContain('même Wi-Fi');
    expect(message).toContain('Network request failed');
    expect((failure as ApiError).status).toBe(0);
  });

  it('affiche un message grand public en production', async () => {
    testGlobal.__DEV__ = false;
    fetchMock.mockRejectedValue(new Error('Network request failed'));

    const failure = await request('POST', '/checkins', {}).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    const message = (failure as ApiError).message;
    expect(message).toBe('Connexion impossible. Vérifiez votre connexion internet puis réessayez.');
    expect(message).not.toContain('Wi-Fi');
  });

  it('utilise le message grand public pour les téléchargements en production', async () => {
    testGlobal.__DEV__ = false;
    fetchMock.mockRejectedValue(new Error('Network request failed'));

    const failure = await downloadPrivateFile('/photos/1').catch((error: unknown) => error);

    expect((failure as ApiError).message).toBe(
      'Connexion impossible. Vérifiez votre connexion internet puis réessayez.',
    );
  });

  it('rejoue une seule fois les lectures en échec réseau', async () => {
    fetchMock.mockRejectedValue(new Error('Network request failed'));

    await request('GET', '/checkins/me/last').catch(() => undefined);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('ne rejoue pas les écritures', async () => {
    fetchMock.mockRejectedValue(new Error('Network request failed'));

    await request('POST', '/checkins', {}).catch(() => undefined);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('envoie le jeton et signale les sessions invalides', async () => {
    const onUnauthorized = jest.fn();
    setAuthToken('token-abc');
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(jsonResponse({ message: 'Session révoquée.', code: 'SESSION_INVALID' }, 401));

    const failure = await request('GET', '/users/me').catch((error: unknown) => error);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/users/me'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer token-abc' }),
      }),
    );
    expect((failure as ApiError).message).toBe('Session révoquée.');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('remonte les erreurs HTTP du serveur sans les masquer', async () => {
    testGlobal.__DEV__ = false;
    fetchMock.mockResolvedValue(jsonResponse({ message: 'Code expiré.' }, 400));

    const failure = await request('POST', '/links', {}).catch((error: unknown) => error);

    expect((failure as ApiError).message).toBe('Code expiré.');
    expect((failure as ApiError).status).toBe(400);
  });
});
