export interface HealthProfilePdfSection {
  title: string;
  fields: Array<{ label: string; value: string }>;
}

/** Escape all user-entered values before inserting them into the printable HTML. */
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}

export function createHealthProfilePdfHtml(
  seniorName: string,
  sections: HealthProfilePdfSection[],
  generatedAt: string,
) {
  const sectionMarkup = sections.map(({ title, fields }) => `
    <section>
      <h2>${escapeHtml(title)}</h2>
      <dl>${fields.map(({ label, value }) => `
        <div class="field"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value || 'Non renseigné').replace(/\n/g, '<br>')}</dd></div>
      `).join('')}</dl>
    </section>
  `).join('');

  return `<!doctype html>
  <html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Fiche santé - ${escapeHtml(seniorName)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #20313a; font-size: 11pt; line-height: 1.45; }
    header { border-bottom: 3px solid #197c76; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { color: #197c76; font-size: 10pt; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
    h1 { font-size: 23pt; margin: 5px 0; }
    .meta { color: #53666e; font-size: 9pt; }
    section { break-inside: avoid; margin: 0 0 16px; }
    h2 { color: #197c76; font-size: 13pt; margin: 0 0 7px; padding-bottom: 4px; border-bottom: 1px solid #d5e0e2; }
    dl { margin: 0; }
    .field { display: grid; grid-template-columns: 35% 1fr; gap: 12px; padding: 5px 0; border-bottom: 1px solid #edf1f2; }
    dt { color: #53666e; font-weight: 600; }
    dd { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    footer { border-top: 1px solid #d5e0e2; padding-top: 9px; color: #53666e; font-size: 8pt; }
  </style></head><body>
    <header><div class="brand">SeniorCare · Dossier familial</div><h1>Fiche santé de ${escapeHtml(seniorName)}</h1><div class="meta">Document généré le ${escapeHtml(generatedAt)}</div></header>
    ${sectionMarkup}
    <footer>Informations déclarées par la famille. Vérifiez leur exactitude et leur mise à jour auprès des professionnels concernés.</footer>
  </body></html>`;
}
