import '@/global.css';

import { DarkTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { destinationAuLancement } from '@/lib/acces';
import { synchroniser } from '@/lib/seanceLive';
import { supabase } from '@/lib/supabase';

// Le splash natif (icône Hybrid Club sur fond `background`, cf. app.json)
// reste affiché jusqu'à la décision de la garde, puis s'efface en fondu.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 250 });

/**
 * Au-delà, on lève le splash et on laisse passer vers les onglets. Sans réseau,
 * le rafraîchissement du jeton Supabase et `logIn` RevenueCat peuvent chacun
 * attendre leurs propres délais : un abonné en sous-sol ne doit pas regarder
 * le splash pendant 30 s. Un utilisateur sans session n'est jamais concerné,
 * sa décision est locale et immédiate.
 */
const DELAI_DECISION_MS = 6000;

export default function RootLayout() {
  // Garde d'accès. La route `/` est l'onglet Aujourd'hui : sans elle, une
  // première ouverture tombait sur des onglets vides (rejet App Review 2.1).
  // Le splash natif reste affiché tant que la décision n'est pas prise — les
  // onglets montés dessous ne se voient jamais.
  useEffect(() => {
    const delai = new Promise<null>((r) => setTimeout(() => r(null), DELAI_DECISION_MS));
    Promise.race([destinationAuLancement().catch(() => null), delai]).then((cible) => {
      if (cible) router.replace(cible);
      // Laisser une frame à la navigation : sinon l'écran remplacé (les
      // onglets) apparaît un instant sous le fondu.
      requestAnimationFrame(() => void SplashScreen.hideAsync());
    });

    // Déconnexion et suppression de compte finissent toutes deux par un
    // `signOut` : c'est ici, et nulle part ailleurs, qu'on en tire la
    // navigation.
    const { data } = supabase.auth.onAuthStateChange((evenement) => {
      if (evenement !== 'SIGNED_OUT') return;
      // Vider la pile d'abord : depuis le paywall ouvert par le Profil, les
      // onglets sont dessous, et un balayage arrière y ramènerait déconnecté.
      if (router.canDismiss()) router.dismissAll();
      router.replace('/accroche');
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Les séances laissées par un lancement précédent, et celles qui attendent
  // pendant que l'app est en arrière-plan. `synchroniser` ne rejette jamais et
  // ne fait rien s'il n'y a rien à pousser.
  useEffect(() => {
    void synchroniser();
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') void synchroniser();
    });
    return () => abonnement.remove();
  }, []);

  // Dark-only : pas de useColorScheme, le CLAUDE.md exclut le light mode.
  return (
    <ThemeProvider value={DarkTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="workout/[id]" />
        <Stack.Screen name="programme/[id]" />
        <Stack.Screen name="progression/[id]" />
        <Stack.Screen name="(onboarding)/reveal" />
        {/* En mode compte, le paywall est un passage obligé : pas de modal
            qu'on balaie vers des onglets auxquels on n'a pas droit. */}
        <Stack.Screen
          name="paywall"
          options={({ route }) => {
            const compte = (route.params as { mode?: string } | undefined)?.mode === 'compte';
            return { presentation: compte ? 'card' : 'modal', gestureEnabled: !compte };
          }}
        />
        <Stack.Screen name="(auth)/creer-compte" options={{ gestureEnabled: false }} />
        <Stack.Screen name="(auth)/connexion" />
      </Stack>
    </ThemeProvider>
  );
}
