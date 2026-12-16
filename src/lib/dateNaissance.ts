/**
 * Date de naissance : saisie au clavier numérique, stockage ISO.
 *
 * Le pavé `number-pad` d'iOS n'a pas de touche « / » : l'utilisateur tape
 * `14031991` et `masqueDate` insère les barres. Logique pure, sans React ni
 * Supabase, pour être testée sous Node (`npm run test:date-naissance`).
 */

const AGE_MIN = 13;
const AGE_MAX = 100;

/** Garde les 8 premiers chiffres et pose les barres : « 1403199 » → « 14/03/199 ». */
export function masqueDate(saisie: string): string {
  const c = saisie.replace(/\D/g, '').slice(0, 8);
  // Jamais de barre en fin de texte : la touche retour efface donc toujours un
  // chiffre, et la barre qui le précédait disparaît avec lui.
  return [c.slice(0, 2), c.slice(2, 4), c.slice(4)].filter(Boolean).join('/');
}

/** « 14/03/1991 » → « 1991-03-14 », comme la colonne `profiles.date_naissance`. */
export function dateIso(saisie: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(saisie.trim());
  if (!m) return null;
  const [, jour, mois, annee] = m;
  // `new Date('2000-02-31')` ne rejette rien, il glisse au 2 mars : on vérifie
  // que le calendrier rend bien le jour et le mois saisis.
  const d = new Date(Date.UTC(Number(annee), Number(mois) - 1, Number(jour)));
  if (d.getUTCMonth() !== Number(mois) - 1 || d.getUTCDate() !== Number(jour)) return null;
  return `${annee}-${mois}-${jour}`;
}

/** « 1991-03-14 » → « 14/03/1991 », pour préremplir le champ. */
export function saisieDepuisIso(iso: string): string {
  const [a, m, j] = iso.split('-');
  return `${j}/${m}/${a}`;
}

/**
 * L'âge révolu. `date_naissance` est une colonne `date` : on la découpe plutôt
 * que de la passer à `new Date`, qui la lirait en UTC et pourrait retirer un
 * an la veille d'un anniversaire à l'ouest de Greenwich.
 */
export function age(dateNaissance: string, aujourdhui: Date): number {
  const [a, m, j] = dateNaissance.split('-').map(Number);
  let ans = aujourdhui.getFullYear() - a;
  const moisEcoule = aujourdhui.getMonth() + 1 - m;
  if (moisEcoule < 0 || (moisEcoule === 0 && aujourdhui.getDate() < j)) ans--;
  return ans;
}

/** Le message à afficher sous le champ, ou `null` si la saisie est vide ou valable. */
export function erreurNaissance(saisie: string, aujourdhui: Date): string | null {
  if (saisie.trim() === '') return null;
  if (saisie.length < 10) return 'Termine la date : jour, mois et année (JJ/MM/AAAA).';
  const iso = dateIso(saisie);
  if (iso === null) return "Cette date n'existe pas.";
  const ans = age(iso, aujourdhui);
  if (ans < 0) return 'Cette date est dans le futur.';
  if (ans < AGE_MIN) return `Hybrid Club est réservé aux ${AGE_MIN} ans et plus.`;
  if (ans > AGE_MAX) return "Vérifie l'année : plus de 100 ans, c'est sûrement une faute de frappe.";
  return null;
}
