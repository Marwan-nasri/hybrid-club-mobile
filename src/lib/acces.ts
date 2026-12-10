import { isAuthRetryableFetchError } from '@supabase/supabase-js';

import { estComplet, lireProfil } from './profilOnboarding';
import { estAbonne, lierCompte } from './purchases';
import { supabase } from './supabase';

import type { Href } from 'expo-router';

/**
 * Qui a le droit d'entrer dans les onglets.
 *
 * Règle d'accès : session Supabase + entitlement `premium`. Tout le reste
 * (accroche, connexion, paywall) est le chemin pour y arriver.
 *
 * Le hors-ligne est le cas qui structure ce fichier. Une séance se joue en
 * sous-sol sans réseau : un abonné ne doit jamais rester bloqué dehors parce
 * que Supabase ou RevenueCat n'ont pas répondu. Dans le doute, on laisse
 * passer — un non-abonné hors ligne qui entre une fois coûte moins cher qu'un
 * abonné enfermé devant son paywall.
 */

export const PAYWALL_COMPTE = {
  pathname: '/paywall',
  params: { mode: 'compte' },
} as const satisfies Href;

/**
 * Hors ligne avec un jeton d'accès expiré, `getSession` tente un
 * rafraîchissement, échoue, et renvoie `session: null` avec une erreur
 * « retryable » — sans effacer la session stockée. Ce n'est pas une
 * déconnexion : la session reviendra avec le réseau.
 */
async function lireSession() {
  const { data, error } = await supabase.auth.getSession();
  return {
    session: data.session,
    horsLigne: data.session === null && error !== null && isAuthRetryableFetchError(error),
  };
}

/** `false` seulement s'il n'existe vraiment aucune session sur l'appareil. */
export async function sessionOuverte(): Promise<boolean> {
  const { session, horsLigne } = await lireSession();
  return session !== null || horsLigne;
}

/**
 * Où envoyer l'utilisateur au lancement. `null` = rester où le routeur l'a
 * posé (les onglets, ou la cible d'un deep link).
 */
export async function destinationAuLancement(): Promise<Href | null> {
  const { session, horsLigne } = await lireSession();
  if (horsLigne) return null;
  if (!session) return '/accroche';

  // Insertion du programme interrompue (app tuée pendant le chargement) :
  // l'écran de création de compte sait la reprendre.
  if (estComplet(await lireProfil())) return '/creer-compte';

  // `logIn` avant la lecture : sans lui, l'entitlement lu serait celui de
  // l'identité RevenueCat de l'appareil (anonyme après une réinstallation),
  // pas celui du compte.
  try {
    await lierCompte(session.user.id);
    return (await estAbonne()) ? null : PAYWALL_COMPTE;
  } catch {
    return null;
  }
}

/** Rattache RevenueCat au compte connecté, avant un achat ou une restauration. */
export async function lierCompteCourant(): Promise<void> {
  const { session } = await lireSession();
  if (!session) throw new Error('Ta session a expiré. Reconnecte-toi pour continuer.');
  await lierCompte(session.user.id);
}
