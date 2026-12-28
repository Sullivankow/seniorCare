import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPage } from "./SettingsPage";
import { adminApi } from "../services/admin-api";

vi.mock("../services/admin-api", () => ({
  adminApi: {
    getSettings: vi.fn(),
    saveSettings: vi.fn(),
    listSessions: vi.fn(),
    revokeSession: vi.fn(),
    signOut: vi.fn(),
    signOutAll: vi.fn(),
  },
}));

const settings = {
  notificationsEnabled: true,
  securityAlertsEnabled: true,
  maintenanceMode: false,
  appVersion: "1.0.0",
  maintenanceMessage: "",
  paidModeEnabled: false,
};

describe("SettingsPage monetization", () => {
  it("reflète l’interrupteur du mode payant renvoyé par l’API", async () => {
    vi.mocked(adminApi.getSettings).mockResolvedValueOnce({ ...settings, paidModeEnabled: true });
    vi.mocked(adminApi.listSessions).mockResolvedValueOnce([]);

    render(<SettingsPage onSignedOut={vi.fn()} />);

    expect(await screen.findByText("Formules appliquées")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Mode payant" })).toHaveProperty("checked", true);
  });

  it("enregistre le basculement vers le mode payant", async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.getSettings).mockResolvedValueOnce({ ...settings });
    vi.mocked(adminApi.listSessions).mockResolvedValueOnce([]);
    vi.mocked(adminApi.saveSettings).mockImplementationOnce(async (value) => value);

    render(<SettingsPage onSignedOut={vi.fn()} />);
    await user.click(await screen.findByRole("switch", { name: "Mode payant" }));
    await user.click(screen.getByRole("button", { name: /enregistrer/i }));

    expect(adminApi.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ paidModeEnabled: true }));
    expect(await screen.findByRole("status")).toHaveTextContent("Réglages enregistrés");
  });
});
