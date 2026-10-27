/**
 * Suppression de compte — exigée par la guideline App Store 5.1.1(v).
 *
 * Deno, pas React Native : ce fichier tourne sur l'infrastructure Supabase,
 * jamais dans l'app. Il n'est pas compilé par le `tsc` du projet (exclu via
 * tsconfig) et n'a aucune dépendance commune avec `src/`.
 *
 * Déploiement :
 *   npx supabase functions deploy supprimer-compte
 *
 * Les trois variables d'environnement lues ici sont injectées d'office dans
 * toute Edge Function : rien à déclarer en secret, et la clé service_role ne
 * quitte jamais cet environnement — ni le dépôt, ni le bundle de l'app.
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const URL = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

function json(corps: unknown, status: number): Response {
  return new Response(JSON.stringify(corps), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return json({ erreur: 'Méthode non autorisée.' }, 405);
  }

  const authorization = req.headers.get('Authorization');
  if (!authorization) {
    return json({ erreur: 'Authentification requise.' }, 401);
  }

  // Le compte supprimé est celui que désigne le JWT, et rien d'autre : le
  // corps de la requête n'est jamais lu. Accepter un identifiant en paramètre
  // serait exactement la faille à éviter — n'importe quel abonné supprimerait
  // n'importe quel autre compte.
  const appelant = createClient(URL, ANON, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });

  const jeton = authorization.replace(/^Bearer\s+/i, '');
  const { data, error } = await appelant.auth.getUser(jeton);
  if (error || !data.user) {
    return json({ erreur: 'Session invalide.' }, 401);
  }

  // Les huit tables utilisateur descendent de auth.users en cascade, soit
  // directement (profiles, programs, workout_logs, cardio_logs,
  // personal_records), soit en chaîne (sessions et session_blocks via
  // programs, set_logs via workout_logs). Supprimer la ligne auth suffit
  // donc à tout emporter. Si une table perd un jour sa cascade, c'est ici
  // qu'il faudra la vider explicitement, avant l'appel ci-dessous.
  const admin = createClient(URL, SERVICE_ROLE, { auth: { persistSession: false } });

  const { error: echec } = await admin.auth.admin.deleteUser(data.user.id);
  if (echec) {
    // Côté app, l'utilisateur reste connecté et ses données sont intactes :
    // il peut réessayer. La trace sert à savoir ce qui a bloqué.
    console.error('suppression de compte échouée', data.user.id, echec);
    return json({ erreur: 'La suppression a échoué.' }, 500);
  }

  return json({ supprime: true }, 200);
});
