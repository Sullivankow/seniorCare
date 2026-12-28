import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HealthPage } from "./OperationsPage";
import type { MonitoringEvent, SystemHealth } from "../types";

const baseHealth: SystemHealth = {
  checkedAt: "2026-12-28T10:00:00.000Z",
  status: "operational",
  backend: { status: "operational", version: "0.1.0", nodeVersion: "v22", uptimeSeconds: 3600, memoryRssBytes: 100_000_000, heapUsedBytes: 50_000_000 },
  mobile: { configuredVersion: "0.1.0", source: "mobile/app.json" },
  database: { status: "operational", responseTimeMs: 12, version: "16", sizeBytes: 1024 },
  push: {
    status: "operational", registeredDevices: 3, lastRegisteredAt: null, attempts: 10,
    delivered: 9, failed: 1, lastAttemptAt: null, lastSuccessAt: null, lastFailureAt: null, lastError: null,
  },
  storage: { driver: "local", databaseBytes: 1024, mediaObjects: 5, trackedMediaBytes: 2048, filesystem: null },
  logs: { source: "mémoire de cette instance", limit: 100, items: [] },
  errors: { last15Min: 0, last24h: 0, lastAt: null, lastMessage: null },
};

const recentEvents: MonitoringEvent[] = [
  {
    id: "event-1",
    createdAt: "2026-12-28T09:55:00.000Z",
    source: "backend",
    level: "error",
    kind: "http.500",
    message: "Échec de l’envoi push.",
    context: { route: "/api/checkins" },
  },
  {
    id: "event-2",
    createdAt: "2026-12-28T09:50:00.000Z",
    source: "mobile",
    level: "warning",
    kind: "sync.retry",
    message: "Nouvelle tentative de synchronisation.",
    context: null,
  },
];

describe("HealthPage — alertes techniques", () => {
  it("affiche les compteurs d’erreurs et les événements récents", () => {
    const health: SystemHealth = {
      ...baseHealth,
      errors: { last15Min: 2, last24h: 9, lastAt: "2026-12-28T09:55:00.000Z", lastMessage: "Échec de l’envoi push." },
    };
    render(<HealthPage health={health} events={recentEvents} onRefresh={() => undefined} />);

    expect(screen.getByText("Alertes techniques")).toBeInTheDocument();
    expect(screen.getByText("2 erreurs · 15 min — 9 · 24 h")).toBeInTheDocument();
    expect(screen.getByText("Échec de l’envoi push.")).toBeInTheDocument();
    expect(screen.getByText("Nouvelle tentative de synchronisation.")).toBeInTheDocument();
    expect(screen.getByText(/http\.500 · API/)).toBeInTheDocument();
  });

  it("rassure quand aucune erreur n’est enregistrée", () => {
    render(<HealthPage health={baseHealth} events={[]} onRefresh={() => undefined} />);

    expect(screen.getByText("0 erreur · 15 min — 0 · 24 h")).toBeInTheDocument();
    expect(screen.getByText("Aucune erreur technique enregistrée.")).toBeInTheDocument();
  });

  it("actualise les données sur demande", async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    render(<HealthPage health={baseHealth} events={[]} onRefresh={onRefresh} />);

    await user.click(screen.getByRole("button", { name: /actualiser/i }));

    expect(onRefresh).toHaveBeenCalledOnce();
  });
});
