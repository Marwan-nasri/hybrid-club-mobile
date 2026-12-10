import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { URL_CGU, URL_CONFIDENTIALITE } from '@/constants/legal';
import { lierCompteCourant } from '@/lib/acces';
import { deconnecter } from '@/lib/compte';
import { listeZones, nomBloc } from '@/lib/libelles';
import { estComplet, lireProfil } from '@/lib/profilOnboarding';
import { genererProgramme } from '@/lib/programme';
import { acheter, chargerOffres, restaurer, type Offres } from '@/lib/purchases';

import type { GeneratorProfile } from '@/lib/programGenerator';

type Offre = 'annuel' | 'mensuel';

/**
 * Deux entrées sur cet écran :
 * - le tunnel (quiz → reveal → ici → création de compte), sans session, avec
 *   le profil d'onboarding en mémoire ;
 * - `?mode=compte`, un utilisateur déjà connecté sans abonnement actif, que la
 *   garde de `_layout.tsx` ou l'onglet Profil envoient ici. Pas de profil
 *   d'onboarding (il est effacé une fois le programme inséré), et pas de
 *   sortie vers les onglets autre que l'achat ou la restauration.
 */

/**
 * Les trois arguments de la maquette A7, dont le dernier dépend du profil.
 * Tout ce qui est affiché ici doit être vrai du programme réellement généré :
 * le bloc n'est construit qu'une fois, il ne se réécrit pas ensuite.
 */
function points(profil: GeneratorProfile | null): string[] {
  const zones = profil ? listeZones(profil.limitations) : null;
  return [
    'Construit sur ton niveau, ton matériel et tes jours disponibles.',
    "Force et endurance planifiées ensemble — l'une ne mange plus l'autre.",
    zones
      ? `Le programme tient compte de ${zones}, sans réduire le volume total.`
      : 'Séances, séries et charges détaillées de la semaine 1 à la 12.',
  ];
}

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

function finEssai() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
}

function LienDiscret({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="px-2 py-3 active:opacity-60">
      <Text className="text-xs text-text-tertiary">{label}</Text>
    </Pressable>
  );
}

export default function PaywallScreen() {
  const compte = useLocalSearchParams<{ mode?: string }>().mode === 'compte';
  // Depuis le Profil, le paywall est empilé sur les onglets : on y redescend.
  // Depuis la garde de lancement il n'y a rien dessous, `dismissTo` remplace.
  const apres = () => (compte ? router.dismissTo('/(tabs)') : router.replace('/creer-compte'));
  const [profil, setProfil] = useState<GeneratorProfile | null>(null);
  const [offre, setOffre] = useState<Offre>('annuel');
  const [offres, setOffres] = useState<Offres>({ annuel: null, mensuel: null });
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const annuel = offre === 'annuel';
  const paquet = annuel ? offres.annuel : offres.mensuel;

  // Offering absent tant que le compte Apple n'est pas validé. On n'affiche
  // rien : les prix de la maquette servent de repli, ils seront remplacés par
  // ceux de l'App Store dès que les produits existeront.
  useEffect(() => {
    chargerOffres().then(setOffres).catch(() => {});
  }, []);

  // Même lecture que le reveal : le profil du quiz est la seule source, et le
  // moteur étant déterministe, le bloc affiché ici est celui qu'on a montré en
  // A6 puis celui qui sera inséré après la création de compte.
  //
  // Dans le tunnel, y arriver sans profil renvoie au quiz, comme en A6. Le
  // mode compte n'en a pas besoin : son texte ne dépend pas du profil.
  useEffect(() => {
    if (compte) return;
    lireProfil().then((p) => (estComplet(p) ? setProfil(p) : router.replace('/accroche')));
  }, [compte]);

  const valider = async () => {
    if (!paquet) {
      // TODO: supprimer avec l'arrivée des vrais produits. En attendant, cette
      // sortie garde le tunnel quiz → reveal → paywall → compte testable en
      // dev. `__DEV__` est faux en build de release : rien ne fuit en prod.
      if (__DEV__) {
        apres();
        return;
      }
      setErreur("Les offres ne sont pas disponibles pour le moment. Réessaie dans un instant.");
      return;
    }

    setEnCours(true);
    setErreur(null);
    try {
      // Compte connu : l'achat doit naître rattaché à lui, pas à l'identité
      // anonyme de l'appareil.
      if (compte) await lierCompteCourant();
      if (await acheter(paquet)) apres();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'achat n'a pas abouti.");
    } finally {
      setEnCours(false);
    }
  };

  const restaurerAchats = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      if (compte) await lierCompteCourant();
      if (await restaurer()) apres();
      else setErreur('Aucun abonnement actif sur ce compte Apple.');
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'La restauration a échoué.');
    } finally {
      setEnCours(false);
    }
  };

  // Les liens légaux ne doivent jamais faire tomber l'écran d'achat :
  // l'URL de confidentialité est encore un marqueur, openURL la rejette.
  const ouvrir = (url: string) =>
    Linking.openURL(url).catch(() =>
      setErreur("Impossible d'ouvrir ce lien pour le moment."),
    );

  // La garde de `_layout.tsx` renvoie sur l'accroche au `SIGNED_OUT`.
  const sortir = () =>
    deconnecter().catch(() => setErreur('La déconnexion a échoué. Réessaie.'));

  if (!compte && !profil) return <View className="flex-1 bg-background" />;

  const programme = profil ? genererProgramme(profil) : null;

  return (
    <View className="flex-1 bg-background">
      <SafeAreaView className="flex-1" edges={['top']}>
        {compte ? (
          <View className="h-14" />
        ) : (
          <View className="flex-row justify-end px-5">
            <Button label="✕" variant="ghost" onPress={() => router.back()} />
          </View>
        )}

        <ScrollView className="px-5" contentContainerClassName="pb-44">
          <Text className="text-3xl font-bold text-text-primary">
            {programme ? 'Ton bloc est construit.' : 'Débloque ton programme.'}
          </Text>
          {programme ? (
            <Text className="mt-3 text-xl text-text-secondary">
              {nomBloc(programme.program.objectif, programme.program.duree_semaines)} ·{' '}
              {programme.program.jours_par_semaine} séances par semaine.
            </Text>
          ) : null}

          <View className="mt-8 gap-5">
            {points(profil).map((a) => (
              <View key={a} className="flex-row">
                <View className="mr-4 mt-1 h-6 w-6 rounded-pill border border-accent" />
                <Text className="flex-1 text-base text-text-primary">{a}</Text>
              </View>
            ))}
          </View>

          <View className="mt-8 gap-3">
            <Card
              onPress={() => setOffre('annuel')}
              className={annuel ? '!border-accent' : ''}>
              <View className="flex-row items-center">
                <View
                  className={`mr-3 h-6 w-6 rounded-pill ${
                    annuel ? 'bg-accent' : 'border border-border'
                  }`}
                />
                <Text
                  className={`flex-1 text-2xl font-bold ${
                    annuel ? 'text-text-primary' : 'text-text-secondary'
                  }`}>
                  Annuel
                </Text>
                <View className="rounded-pill bg-accent px-3 py-1">
                  <Text className="text-sm font-bold text-background">-50%</Text>
                </View>
              </View>
              <View className="mt-4 flex-row items-baseline">
                <Text
                  className="text-3xl font-bold text-text-primary"
                  style={{ fontVariant: ['tabular-nums'] }}>
                  {offres.annuel?.product.priceString ?? '89,99 €'}
                </Text>
                <Text className="ml-2 text-base text-text-secondary">
                  / an — soit {offres.annuel?.product.pricePerMonthString ?? '7,50 €'}/mois
                </Text>
              </View>
              <Text className="mt-2 text-sm font-semibold text-accent">
                7 jours gratuits, puis prélèvement
              </Text>
            </Card>

            <Card
              onPress={() => setOffre('mensuel')}
              className={!annuel ? '!border-accent' : ''}>
              <View className="flex-row items-center">
                <View
                  className={`mr-3 h-6 w-6 rounded-pill ${
                    !annuel ? 'bg-accent' : 'border border-border'
                  }`}
                />
                <Text
                  className={`flex-1 text-2xl font-bold ${
                    !annuel ? 'text-text-primary' : 'text-text-secondary'
                  }`}>
                  Mensuel
                </Text>
                <Text
                  className="text-xl text-text-secondary"
                  style={{ fontVariant: ['tabular-nums'] }}>
                  {offres.mensuel?.product.priceString ?? '14,99 €'} / mois
                </Text>
              </View>
            </Card>
          </View>

          <Text className="mt-6 text-xs text-text-tertiary">
            {annuel
              ? `Essai gratuit jusqu'au ${finEssai()}. Sans annulation 24 h avant, l'abonnement annuel à ${offres.annuel?.product.priceString ?? '89,99 €'} se renouvelle automatiquement. Résiliable à tout moment depuis les réglages de ton compte Apple.`
              : `L'abonnement mensuel à ${offres.mensuel?.product.priceString ?? '14,99 €'} se renouvelle automatiquement chaque mois. Pas d'essai gratuit sur cette formule. Résiliable à tout moment depuis les réglages de ton compte Apple.`}
          </Text>
        </ScrollView>
      </SafeAreaView>

      <View className="absolute inset-x-0 bottom-0 bg-background px-5 pt-3">
        <SafeAreaView edges={['bottom']}>
          {/* Le design system n'a pas de couleur d'erreur : `text-warning` est
              réservé aux contre-indications. Même surface encadrée qu'en A8. */}
          {erreur ? (
            <View className="mb-3 rounded-card border border-border bg-surface p-4">
              <Text className="text-base text-text-primary">{erreur}</Text>
            </View>
          ) : null}
          <Button
            label={
              enCours
                ? 'Un instant…'
                : annuel
                  ? "Commencer l'essai de 7 jours"
                  : `S'abonner — ${offres.mensuel?.product.priceString ?? '14,99 €'}/mois`
            }
            disabled={enCours}
            onPress={valider}
          />
          <Text className="mt-3 text-center text-xs text-text-tertiary">
            {annuel ? "Aucun prélèvement aujourd'hui" : 'Prélèvement immédiat'}
          </Text>
          <View className="mt-1 flex-row flex-wrap justify-center">
            <LienDiscret label="Restaurer les achats" onPress={restaurerAchats} />
            <LienDiscret label="CGU" onPress={() => ouvrir(URL_CGU)} />
            <LienDiscret label="Confidentialité" onPress={() => ouvrir(URL_CONFIDENTIALITE)} />
            {compte ? <LienDiscret label="Se déconnecter" onPress={sortir} /> : null}
          </View>
        </SafeAreaView>
      </View>
    </View>
  );
}
