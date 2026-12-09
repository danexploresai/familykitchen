// Vite settings: build tool and dev server. The React plugin lets Vite understand .tsx files.
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Vitest runs the tests in Node. Our logic has no screen code, so no browser is needed.
  test: { environment: "node" },
});
