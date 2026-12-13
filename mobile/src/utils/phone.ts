/** Convertit un numéro affiché (espaces, parenthèses, tirets) en URI tel exploitable. */
export function toTelUrl(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const dialable = phone.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return /\d/.test(dialable) ? `tel:${dialable}` : null;
}
