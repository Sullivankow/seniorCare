import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginScreen } from "./LoginScreen";

describe("LoginScreen", () => {
  it("transmet l’e-mail et le mot de passe à la connexion", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<LoginScreen onSubmit={onSubmit} loading={false} error="" retryUntil={null} />);

    await user.type(screen.getByLabelText(/adresse e-mail/i), "admin@izivey.fr");
    await user.type(screen.getByLabelText(/mot de passe/i), "mot-de-passe-tres-long");
    await user.click(screen.getByRole("button", { name: /se connecter/i }));

    expect(onSubmit).toHaveBeenCalledOnce();
    const formData = onSubmit.mock.calls[0][0] as FormData;
    expect(formData.get("intent")).toBe("login");
    expect(formData.get("email")).toBe("admin@izivey.fr");
    expect(formData.get("password")).toBe("mot-de-passe-tres-long");
  });

  it("affiche l’erreur de connexion", () => {
    render(<LoginScreen onSubmit={vi.fn()} loading={false} error="Identifiants invalides." retryUntil={null} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Identifiants invalides.");
  });

  it("bloque le bouton pendant le compte à rebours", () => {
    render(
      <LoginScreen
        onSubmit={vi.fn()}
        loading={false}
        error=""
        retryUntil={Date.now() + 65_000}
      />,
    );

    const button = screen.getByRole("button", { name: /réessayez dans/i });
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent(/1 min \d{2} s/);
  });

  it("bascule vers la création de compte avec la clé bootstrap", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<LoginScreen onSubmit={onSubmit} loading={false} error="" retryUntil={null} />);

    await user.click(screen.getByRole("button", { name: /créer un compte administrateur/i }));

    await user.type(screen.getByLabelText(/nom complet/i), "Admin");
    await user.type(screen.getByLabelText(/adresse e-mail/i), "admin@izivey.fr");
    await user.type(screen.getByLabelText(/mot de passe/i), "mot-de-passe-tres-long");
    await user.type(screen.getByLabelText(/clé de création/i), "cle-bootstrap");
    await user.click(screen.getByRole("button", { name: /créer le compte/i }));

    expect(onSubmit).toHaveBeenCalledOnce();
    const formData = onSubmit.mock.calls[0][0] as FormData;
    expect(formData.get("intent")).toBe("register");
    expect(formData.get("registrationKey")).toBe("cle-bootstrap");
  });
});
