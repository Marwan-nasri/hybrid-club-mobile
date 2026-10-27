import type { BodyZone, GoalType } from './programGenerator';

/**
 * Les objectifs tels qu'on les montre. Distincts de `LIBELLE_OBJECTIF`
 * (programGenerator.ts), qui nomme la valeur interne et alimente
 * `programs.nom` en base : aucun nom de compétition en façade.
 */
export const OBJECTIF: Record<GoalType, string> = {
  hyrox: 'Hybride',
  marathon_muscu: 'Marathon & muscu',
  recomposition: 'Recomposition',
  performance: 'Performance',
};

/**
 * Le nom du bloc à l'écran. Dérivé de l'objectif et de la durée, jamais lu
 * dans `programs.nom` : les lignes déjà insérées portent « Bloc Hyrox — 12
 * semaines » et aucune migration ne les réécrira.
 */
export const nomBloc = (objectif: GoalType, dureeSemaines: number): string =>
  `Bloc ${OBJECTIF[objectif]} — ${dureeSemaines} semaines`;

/**
 * Les zones déclarées en limitation, telles qu'on les adresse à l'utilisateur :
 * « adapté à ton épaule », « tient compte de ton genou ».
 *
 * Partagé par le reveal (A6) et le paywall (A7), qui doivent nommer les mêmes
 * zones de la même façon. Le moteur a sa propre copie (`LIBELLE_ZONE` dans
 * programGenerator.ts) pour les notes de bloc : elle lui est interne et n'est
 * pas exportée — à fusionner si une troisième apparaît.
 */
export const ZONE: Record<BodyZone, string> = {
  epaule: 'ton épaule',
  coude: 'ton coude',
  poignet: 'ton poignet',
  dos_bas: 'ton bas du dos',
  hanche: 'ta hanche',
  genou: 'ton genou',
  cheville: 'ta cheville',
};

/** « ton épaule, ton genou et ta cheville ». Chaîne vide si la liste est vide. */
export function listeZones(zones: BodyZone[]): string {
  const noms = zones.map((z) => ZONE[z]);
  return noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`;
}
