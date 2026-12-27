/**
 * Échappe les jokers LIKE (`%`, `_`) et l'antislash d'un terme saisi par
 * l'utilisateur. À utiliser avec `ESCAPE '\'` dans la requête, sinon un `%`
 * rend la recherche inopérante (tout matche) et coûteuse (full scan).
 */
export function escapeLikeWildcards(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}
