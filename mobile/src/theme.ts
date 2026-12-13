/**
 * Design tokens de l'application : une seule source de vérité pour couleurs, tailles et espacements.
 * Direction « épuré, moderne, intuitif » pensée pour les seniors : fond crème doux,
 * cartes blanches aux coins généreux, texte large, fort contraste, grandes zones tactiles.
 * Le rouge est réservé à l'urgence (SOS) : il ne signale jamais un simple état d'attente.
 */
export type ThemeMode = "light" | "dark";

export interface AppColors {
  bg: string;
  surface: string;
  ink: string;
  inkSoft: string;
  line: string;
  primary: string;
  primarySoft: string;
  ok: string;
  okSoft: string;
  /** Vert profond du check-in « Je vais bien » (fond de la carte principale). */
  checkIn: string;
  checkInDeep: string;
  warn: string;
  warnSoft: string;
  danger: string;
  dangerSoft: string;
  white: string;
  /** Accents pastel différenciés pour les icônes d'actions (fond doux + teinte lisible). */
  accentTeal: string;
  accentTealSoft: string;
  accentAmber: string;
  accentAmberSoft: string;
  accentRose: string;
  accentRoseSoft: string;
  accentGreen: string;
  accentGreenSoft: string;
}

const lightColors: AppColors = {
  bg: "#F7F5F1",
  surface: "#FFFFFF",
  ink: "#1E2A28",
  inkSoft: "#5A6B67",
  line: "#E6E1D8",
  primary: "#14666B", // sarcelle profond
  primarySoft: "#E7F0F0",
  ok: "#1C7A4D",
  okSoft: "#E9F4EC",
  checkIn: "#1C7A4D",
  checkInDeep: "#155E3B",
  warn: "#7A4A00",
  warnSoft: "#FBF1DE",
  danger: "#B3261E",
  dangerSoft: "#FBEDEC",
  white: "#FFFFFF",
  accentTeal: "#14666B",
  accentTealSoft: "#E7F0F0",
  accentAmber: "#7A4A00",
  accentAmberSoft: "#FBF1DE",
  accentRose: "#9C5233",
  accentRoseSoft: "#F9ECE7",
  accentGreen: "#1C7A4D",
  accentGreenSoft: "#E9F4EC",
};

const darkColors: AppColors = {
  bg: "#141918",
  surface: "#1F2624",
  ink: "#EFF3F0",
  inkSoft: "#B9C4BE",
  line: "#333D39",
  primary: "#7FC8BC",
  primarySoft: "#243A38",
  ok: "#7CC79A",
  okSoft: "#22382B",
  checkIn: "#1E6B45",
  checkInDeep: "#175434",
  warn: "#F0C078",
  warnSoft: "#3D2F1B",
  danger: "#F28A82",
  dangerSoft: "#402625",
  white: "#FFFFFF",
  accentTeal: "#7FC8BC",
  accentTealSoft: "#243A38",
  accentAmber: "#F0C078",
  accentAmberSoft: "#3D2F1B",
  accentRose: "#E0A583",
  accentRoseSoft: "#3A2B24",
  accentGreen: "#7CC79A",
  accentGreenSoft: "#22382B",
};

export const getColors = (mode: ThemeMode): AppColors =>
  mode === "dark" ? darkColors : lightColors;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, page: 22 };

/**
 * Rayons harmonisés : cartes 24, boutons et icônes 17–18, petites surfaces 14.
 * Ne pas mettre de borderRadius en dur dans les écrans, utiliser ces tokens.
 */
export const radius = {
  sm: 14,
  md: 20,
  lg: 28,
  card: 24,
  button: 18,
  icon: 17,
  pill: 999,
};

/** Ombres douces teintées encre, jamais de noir pur. */
export const shadow = {
  card: {
    shadowColor: "#1E2A28",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  raised: {
    shadowColor: "#1E2A28",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 5,
  },
};

/** Échelle typographique calme : un seul titre fort par écran, le reste respire. */
export const font = {
  body: 18,
  small: 15.5,
  title: 24,
  huge: 31,
  action: 25,
};
