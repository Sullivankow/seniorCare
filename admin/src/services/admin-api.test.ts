import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminApiError, adminApi, setUnauthorizedHandler } from "./admin-api";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: () => Promise.resolve(body),
  };
}

describe("adminApi", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setUnauthorizedHandler(null);
    adminApi.logout();
    window.sessionStorage.clear();
  });

  it("connecte avec e-mail et mot de passe puis mémorise la session", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ accessToken: "token-abc", user: { fullName: "Admin" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await adminApi.login("admin@izivey.fr", "mot-de-passe-tres-long");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/admin/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "admin@izivey.fr", password: "mot-de-passe-tres-long" }),
      }),
    );
    expect(adminApi.getAdminName()).toBe("Admin");
  });

  it("envoie le jeton sur les appels authentifiés", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ accessToken: "token-abc", user: { fullName: "Admin" } }))
      .mockResolvedValueOnce(jsonResponse({ items: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await adminApi.login("admin@izivey.fr", "mot-de-passe-tres-long");
    await adminApi.getMonitoringEvents(25);

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:3000/api/admin/monitoring/events?limit=25",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer token-abc" }),
      }),
    );
  });

  it("déconnecte sur 401 pendant une session", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ accessToken: "token-abc", user: { fullName: "Admin" } }))
      .mockResolvedValueOnce(jsonResponse({ message: "Session expirée." }, 401));
    vi.stubGlobal("fetch", fetchMock);
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await adminApi.login("admin@izivey.fr", "mot-de-passe-tres-long");
    await expect(adminApi.getHealth()).rejects.toBeInstanceOf(AdminApiError);

    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("lit le délai Retry-After des erreurs limitées", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ message: "Trop de tentatives." }, 429, { "Retry-After": "120" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const failure = await adminApi.login("admin@izivey.fr", "x").catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(AdminApiError);
    expect((failure as AdminApiError).status).toBe(429);
    expect((failure as AdminApiError).retryAfterSeconds).toBe(120);
  });
});
