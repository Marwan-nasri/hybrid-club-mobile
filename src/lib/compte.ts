import { effacerProfil } from './profilOnboarding';
import { delierCompte } from './purchases';
import { oublierSeancesLocales, synchroniser } from './seanceLive';
import { supabase } from './supabase';

/**
 * Les deux sorties de compte : se déconnecter, et supprimer définitivement.
 *
 * Elles partagent la même purge locale, et c'est la raison d'être de ce
 * module : une clé oubliée d'un côté et pas de l'autre, c'est l'état d'une
 * séance qui ressurgit sous le compte suivant sur l'appareil.
 */

/**
 * Efface tout ce que ce compte laisse sur l'appareil, puis ferme la session.
 *
 * On n'attrape pas l'échec de la purge : sortir sans avoir purgé est
 * exactement la fuite qu'on évite. `delierCompte` est la seule exception —
 * il demande le réseau, et rester coincé dans l'app serait pire que la
 * fenêtre de fuite, que `lierCompte` referme à la prochaine création de
 * compte.
 *
 * @param scope `'local'` après une suppression : l'utilisateur n'existe plus
 *   côté serveur, un signOut global partirait en 403.
 */
async function purgerEtFermer(scope: 'global' | 'local'): Promise<void> {
  await oublierSeancesLocales();
  await effacerProfil();

  try {
    await delierCompte();
  } catch {
    // best-effort
  }

  await supabase.auth.signOut({ scope });
}

/**
 * Déconnexion.
 *
 * La synchronisation d'abord, tant qu'on est encore sous la bonne session :
 * sinon la purge qui suit perdrait une séance jouée hors ligne.
 * `synchroniser` ne rejette jamais et ne fait rien s'il n'y a rien à pousser.
 */
export async function deconnecter(): Promise<void> {
  await synchroniser();
  await purgerEtFermer('global');
}

/**
 * Suppression définitive du compte — guideline App Store 5.1.1(v).
 *
 * Pas de `synchroniser()` ici, contrairement à la déconnexion : pousser des
 * séances vers une base qu'on s'apprête à vider n'a aucun sens, et l'appel
 * échouerait de toute façon une fois l'utilisateur supprimé.
 *
 * L'ordre n'est pas négociable : la suppression serveur d'abord, tant que la
 * session est valide. Si elle échoue, cette fonction lève et **rien** n'est
 * purgé — l'utilisateur reste connecté avec ses données intactes et peut
 * réessayer.
 *
 * La fonction `supprimer-compte` ne lit jamais le corps de la requête : elle
 * supprime le compte que désigne le JWT envoyé par le client Supabase. Il n'y
 * a donc rien à lui passer ici.
 *
 * @throws si l'appel échoue (réseau, session expirée, erreur serveur).
 */
export async function supprimerCompte(): Promise<void> {
  const { error } = await supabase.functions.invoke('supprimer-compte', { method: 'POST' });
  if (error) throw error;

  await purgerEtFermer('local');
}
