import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

// Sans l’option globals de Vitest, le nettoyage auto de Testing Library ne
// s’enregistre pas : démontage explicite après chaque test.
afterEach(() => {
  cleanup();
});
