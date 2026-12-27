import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // localhost par défaut : exposer volontairement avec `npm run dev -- --host` pour un test LAN.
  server: { host: "localhost" },
});
