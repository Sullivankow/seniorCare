import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  readonly children: ReactNode;
  readonly label: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Isole un écran en panne au lieu de laisser la console entière en page blanche. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error: error instanceof Error ? error : new Error("Erreur d’affichage.") };
  }

  componentDidCatch(error: unknown): void {
    console.error(`[${this.props.label}]`, error);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <section className="panel py-12 text-center" role="alert">
          <p className="font-semibold">Cet écran n’a pas pu s’afficher.</p>
          <p className="mt-2 text-sm text-muted">{this.state.error.message}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button className="button-secondary" onClick={() => this.setState({ error: null })}>
              Réessayer
            </button>
            <button className="button-secondary" onClick={() => window.location.reload()}>
              Recharger la console
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
