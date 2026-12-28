import { describe, expect, it } from "vitest";
import { formatBytes, formatDateTime, openTickets, POLL_INTERVAL_MS, POLL_INTERVAL_SECONDS, pushStatusLabel } from "./format";

describe("formatDateTime", () => {
  it("rend une date lisible en français", () => {
    expect(formatDateTime("2026-12-28T10:05:00.000Z")).toMatch(/28\/12\/2026/);
  });

  it("ne plante jamais sur une valeur absente ou invalide", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime(undefined)).toBe("—");
    expect(formatDateTime("pas-une-date")).toBe("—");
    expect(formatDateTime(null, "Aucun")).toBe("Aucun");
  });
});

describe("openTickets", () => {
  it("ne garde que les tickets non résolus", () => {
    const tickets = [
      { id: "1", status: "Ouvert" },
      { id: "2", status: "Résolu" },
      { id: "3", status: "En cours" },
    ];

    expect(openTickets(tickets).map((ticket) => ticket.id)).toEqual(["1", "3"]);
  });
});

describe("pushStatusLabel", () => {
  it("formule chaque état de sonde", () => {
    expect(pushStatusLabel("ok")).toBe("En ligne");
    expect(pushStatusLabel("unknown")).toBe("Pas encore testé");
    expect(pushStatusLabel("down")).toBe("Hors ligne");
  });
});

describe("formatBytes", () => {
  it("rend les octets en unités françaises", () => {
    expect(formatBytes(512)).toBe("512 o");
    expect(formatBytes(1536)).toBe("1,5 ko");
    expect(formatBytes(850 * 1024 * 1024)).toBe("850 Mo");
    expect(formatBytes(1024 * 1024 * 1024)).toBe("1 Go");
  });

  it("ne plante jamais sur une valeur absente ou invalide", () => {
    expect(formatBytes(null)).toBe("—");
    expect(formatBytes(undefined)).toBe("—");
    expect(formatBytes(Number.NaN)).toBe("—");
    expect(formatBytes(-12)).toBe("—");
  });
});

describe("polling", () => {
  it("rafraîchit les écrans temps réel toutes les 30 secondes", () => {
    expect(POLL_INTERVAL_MS).toBe(30_000);
    expect(POLL_INTERVAL_SECONDS).toBe(30);
  });
});
