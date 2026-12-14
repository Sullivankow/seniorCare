import { demoData } from "../data/demo-data";
import type { DashboardData } from "../types";

const apiMode = import.meta.env.VITE_ADMIN_API_MODE === "api";
const baseUrl = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000/api"
).replace(/\/$/, "");
let accessToken: string | null = null;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) throw new Error(`Erreur API (${response.status})`);
  return response.json() as Promise<T>;
}

export const adminApi = {
  isApiMode: apiMode,
  async login(email: string, password: string): Promise<void> {
    if (!apiMode) return;
    const result = await request<{ accessToken: string }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    accessToken = result.accessToken;
  },
  async getDashboard(): Promise<DashboardData> {
    if (!apiMode) return structuredClone(demoData);
    return request<DashboardData>("/admin/dashboard");
  },
  async getHealth(): Promise<{
    backend: string;
    database: string;
    push: string;
  }> {
    if (!apiMode)
      return {
        backend: "En ligne",
        database: "Opérationnelle",
        push: "À surveiller",
      };
    return request("/admin/health");
  },
  logout(): void {
    accessToken = null;
  },
};
