import { useState } from 'react';
import { Text, View } from 'react-native';

import { EcranQuestion } from '@/components/quiz/EcranQuestion';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { dateIso, erreurNaissance, masqueDate, saisieDepuisIso } from '@/lib/dateNaissance';
import { useEtapeQuiz, usePreremplir } from '@/lib/quiz';

const BORNES = { poids: [30, 250], taille: [120, 230] } as const;

const nombre = (saisie: string): number | null => {
  const n = Number(saisie.replace(',', '.'));
  return saisie.trim() === '' || Number.isNaN(n) ? null : n;
};

const dansBornes = (n: number | null, [bas, haut]: readonly [number, number]) =>
  n === null || (n >= bas && n <= haut);

export default function ToiScreen() {
  const { profil, position, total, suivant } = useEtapeQuiz();
  const [prenom, setPrenom] = useState('');
  const [poids, setPoids] = useState('');
  const [taille, setTaille] = useState('');
  const [naissance, setNaissance] = useState('');

  usePreremplir(profil, (p) => {
    setPrenom(p.prenom ?? '');
    setPoids(p.poids_kg != null ? String(p.poids_kg).replace('.', ',') : '');
    setTaille(p.taille_cm != null ? String(p.taille_cm) : '');
    setNaissance(p.date_naissance ? saisieDepuisIso(p.date_naissance) : '');
  });

  const poidsKg = nombre(poids);
  const tailleCm = nombre(taille);
  const dateSaisie = naissance.trim() !== '';
  const erreurDate = erreurNaissance(naissance, new Date());
  const mesuresInvalides =
    !dansBornes(poidsKg, BORNES.poids) || !dansBornes(tailleCm, BORNES.taille);

  const invalide = mesuresInvalides || erreurDate !== null;

  return (
    <EcranQuestion
      question="Pour finir, toi."
      aide="Tout est optionnel. Rien ici n'entre dans le calcul de ton programme — c'est pour te suivre dans le temps."
      position={position}
      total={total}>
      <View className="gap-4">
        <Input label="Prénom" value={prenom} onChangeText={setPrenom} placeholder="Thomas" />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Input
              label="Poids (kg)"
              value={poids}
              onChangeText={setPoids}
              keyboardType="decimal-pad"
              placeholder="78,4"
            />
          </View>
          <View className="flex-1">
            <Input
              label="Taille (cm)"
              value={taille}
              onChangeText={setTaille}
              keyboardType="number-pad"
              placeholder="181"
            />
          </View>
        </View>
        <Input
          label="Date de naissance"
          value={naissance}
          // Le pavé numérique n'a pas de « / » : on tape 14031991, les barres
          // sont posées à la frappe.
          onChangeText={(v) => setNaissance(masqueDate(v))}
          keyboardType="number-pad"
          placeholder="14/03/1991"
        />
      </View>

      {mesuresInvalides ? (
        <Text className="mt-3 text-sm text-text-secondary">
          Vérifie ce que tu as saisi : poids entre {BORNES.poids[0]} et {BORNES.poids[1]} kg,
          taille entre {BORNES.taille[0]} et {BORNES.taille[1]} cm.
        </Text>
      ) : null}
      {erreurDate ? (
        <Text className="mt-3 text-sm text-text-secondary">{erreurDate}</Text>
      ) : null}

      <View className="mt-8 gap-3">
        <Button
          label="Voir mon plan"
          disabled={invalide}
          onPress={() =>
            suivant({
              prenom: prenom.trim() || null,
              poids_kg: poidsKg,
              taille_cm: tailleCm,
              date_naissance: dateSaisie ? dateIso(naissance) : null,
            })
          }
        />
        <Button label="Passer" variant="secondary" onPress={() => suivant({})} />
      </View>
    </EcranQuestion>
  );
}
