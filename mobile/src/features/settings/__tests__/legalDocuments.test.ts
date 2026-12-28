import { LEGAL_IDENTITY } from '../legalIdentity';
import { legalSections, privacySections, salesSections, termsSections } from '../legalDocuments';

/**
 * Verrouille la structure du pack légal : textes réels (plus de stubs),
 * rubriques obligatoires présentes, coordonnées issues de legalIdentity.
 * Les valeurs « À compléter » restantes relèvent de `npm run legal:check`
 * (grille de publication), pas de cette suite.
 */
describe('pack légal', () => {
  const packs = { termsSections, salesSections, legalSections, privacySections };

  it('ne contient aucune section substantielle vide ou stub', () => {
    for (const sections of Object.values(packs)) {
      expect(sections.length).toBeGreaterThan(3);
      for (const section of sections) {
        expect(section.title.length).toBeGreaterThan(2);
        expect(section.body.length).toBeGreaterThan(50);
        expect(section.title).not.toMatch(/À rédiger|À renseigner|À compléter/);
        expect(section.body).not.toMatch(/^À renseigner\.?$/);
      }
    }
  });

  it('couvre les rubriques exigées avant publication', () => {
    const titles = (sections: readonly { title: string }[]) => sections.map((s) => s.title);
    expect(titles(termsSections)).toEqual(
      expect.arrayContaining([
        'Données de santé : consentement explicite',
        'Limites du service',
        'Suspension et fermeture',
        'Droit applicable et litiges',
      ]),
    );
    expect(titles(salesSections)).toEqual(
      expect.arrayContaining(['Vendeur', 'Offres et prix', 'Rétractation et remboursements', 'Médiation et litiges']),
    );
    expect(titles(legalSections)).toEqual(expect.arrayContaining(['Éditeur', 'Hébergement']));
    expect(titles(privacySections)).toEqual(
      expect.arrayContaining([
        'Responsable du traitement',
        'Durées de conservation',
        'Vos droits',
        'Exercer vos droits',
        'Réclamation auprès de la CNIL',
      ]),
    );
  });

  it('désigne l’hébergeur de production dans les mentions et la confidentialité', () => {
    const hosting = legalSections.find((s) => s.title === 'Hébergement')?.body ?? '';
    expect(hosting).toMatch(/OVH SAS/);
    const recipients = privacySections.find((s) => s.title === 'Destinataires et sous-traitants')?.body ?? '';
    expect(recipients).toMatch(/OVH/);
  });

  it('ne fait provenir les « À compléter » que de l’identité centralisée', () => {
    const identityValues = Object.values(LEGAL_IDENTITY);
    for (const sections of Object.values(packs)) {
      for (const section of sections) {
        let scrubbed = section.body;
        for (const value of identityValues) {
          scrubbed = scrubbed.split(value).join('');
        }
        expect(scrubbed).not.toMatch(/À compléter|À renseigner|À rédiger/);
      }
    }
  });
});
