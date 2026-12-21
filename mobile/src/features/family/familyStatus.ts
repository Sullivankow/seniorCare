import { SeniorSummary } from '../../types';
import { timeAgo } from '../../utils/time';

/** Niveaux d'alerte gradués, du serein à l'urgent. Le rouge reste réservé au SOS. */
export type FamilyLevel = 'calm' | 'info' | 'watch' | 'concern' | 'urgent';

export interface SeniorStatus {
  level: FamilyLevel;
  /** Phrase humaine courte : « Maman va bien », « Pas encore de nouvelles »… */
  title: string;
  detail: string;
  /** Priorité de tri : plus petit = plus urgent. */
  rank: number;
}

export function firstName(fullName: string): string {
  const normalizedName = fullName.trim();
  if (!normalizedName) return 'Proche';

  return normalizedName.split(/\s+/, 1)[0] ?? 'Proche';
}

function urgentStatus(name: string, alert: NonNullable<SeniorSummary['activeAlert']>): SeniorStatus {
  const alertMessage = alert.message ? ` · ${alert.message}` : '';
  return {
    level: 'urgent',
    title: `Urgence pour ${name}`,
    detail: `SOS déclenché ${timeAgo(alert.createdAt)}${alertMessage}`,
    rank: 0,
  };
}

function concernStatus(name: string, createdAt: string, note?: string | null): SeniorStatus {
  const noteText = note ? ` · « ${note} »` : '';
  return {
    level: 'concern',
    title: `${name} n'est pas très en forme`,
    detail: `Signalé ${timeAgo(createdAt)}${noteText}`,
    rank: 1,
  };
}

function noCheckInStatus(name: string, summary: SeniorSummary): SeniorStatus {
  const { lastCheckIn } = summary;
  const hours = lastCheckIn
    ? (Date.now() - new Date(lastCheckIn.createdAt).getTime()) / 3_600_000
    : Number.POSITIVE_INFINITY;
  const isLate = hours >= 24;
  let detail = 'Aucun signe reçu pour le moment';
  if (lastCheckIn) {
    detail = `Dernier signe ${timeAgo(lastCheckIn.createdAt)}, rien d'inquiétant pour l'instant`;
  }
  return {
    level: isLate ? 'concern' : 'watch',
    title: `Pas encore de nouvelles de ${name}`,
    detail,
    rank: isLate ? 2 : 3,
  };
}

function calmStatus(name: string, summary: SeniorSummary): SeniorStatus {
  const { lastCheckIn } = summary;
  let detail = 'Tout est calme';
  if (lastCheckIn) {
    const time = new Date(lastCheckIn.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const noteText = lastCheckIn.note ? ` · « ${lastCheckIn.note} »` : '';
    detail = `Confirmé à ${time}${noteText}`;
  }
  return {
    level: 'calm',
    title: `${name} va bien`,
    detail,
    rank: 4,
  };
}

export function seniorStatus(summary: SeniorSummary): SeniorStatus {
  const name = firstName(summary.senior.fullName);
  const { activeAlert, lastCheckIn, checkedInToday } = summary;
  if (activeAlert) {
    return urgentStatus(name, activeAlert);
  }
  if (lastCheckIn?.status === 'NOT_GREAT' && checkedInToday) {
    return concernStatus(name, lastCheckIn.createdAt, lastCheckIn.note);
  }
  if (!checkedInToday) {
    return noCheckInStatus(name, summary);
  }
  return calmStatus(name, summary);
}

/** Phrase de synthèse de l'écran Aujourd'hui, à la place des compteurs. */
export function synthesisSentence(summaries: SeniorSummary[]): string {
  if (summaries.length === 0) return 'Ajoutez un proche pour recevoir ses nouvelles ici.';
  const sorted = [...summaries].sort((a, b) => seniorStatus(a).rank - seniorStatus(b).rank);
  const urgent = sorted.filter((s) => seniorStatus(s).level === 'urgent');
  if (urgent.length > 0) {
    if (urgent.length === 1) {
      const name = firstName(urgent[0].senior.fullName);
      return `${name} a déclenché une urgence. Ouvrez le mode urgence pour agir.`;
    }
    return `${urgent.length} urgences en cours. Ouvrez le mode urgence pour agir.`;
  }
  const parts = sorted.slice(0, 3).map((s) => {
    const status = seniorStatus(s);
    if (status.level === 'calm') return `${firstName(s.senior.fullName)} va bien`;
    if (status.level === 'concern') return `${firstName(s.senior.fullName)} mérite un petit appel`;
    return `${firstName(s.senior.fullName)} n'a pas encore donné de nouvelles, rien d'inquiétant`;
  });
  return `${parts.join('. ')}.`;
}

/** Progression douce matin / midi / soir à partir des pointages du jour. */
export function dayProgress(summary: SeniorSummary): { label: string; done: boolean; time?: string }[] {
  const checkIns = summary.checkInsToday ?? (summary.checkedInToday && summary.lastCheckIn ? [summary.lastCheckIn] : []);
  const slots = [
    { label: 'Matin', from: 0, to: 12 },
    { label: 'Midi', from: 12, to: 18 },
    { label: 'Soir', from: 18, to: 24 },
  ];
  return slots.map((slot) => {
    const found = checkIns.find((c) => {
      const hour = new Date(c.createdAt).getHours();
      return hour >= slot.from && hour < slot.to;
    });
    return {
      label: slot.label,
      done: Boolean(found),
      time: found
        ? new Date(found.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        : undefined,
    };
  });
}
