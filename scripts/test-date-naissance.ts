/**
 * Saisie de la date de naissance au quiz.
 *
 *   npm run test:date-naissance
 */

import assert from 'node:assert/strict';

import {
  age,
  dateIso,
  erreurNaissance,
  masqueDate,
  saisieDepuisIso,
} from '../src/lib/dateNaissance.ts';

// Frappe chiffre par chiffre : les barres arrivent seules.
assert.equal(masqueDate('1'), '1');
assert.equal(masqueDate('14'), '14');
assert.equal(masqueDate('140'), '14/0');
assert.equal(masqueDate('1403'), '14/03');
assert.equal(masqueDate('14031991'), '14/03/1991');
assert.equal(masqueDate('140319912'), '14/03/1991', '8 chiffres maximum');
// Retour arrière depuis « 14/03/1 » : TextInput rend « 14/03/ ».
assert.equal(masqueDate('14/03/'), '14/03');
assert.equal(masqueDate('14/0'), '14/0');
// Collage d'une date déjà formatée.
assert.equal(masqueDate('14/03/1991'), '14/03/1991');

assert.equal(dateIso('14/03/1991'), '1991-03-14');
assert.equal(dateIso('31/02/2000'), null, 'jour inexistant');
assert.equal(dateIso('29/02/2001'), null, 'pas bissextile');
assert.equal(dateIso('29/02/2000'), '2000-02-29');
assert.equal(dateIso('14/13/1991'), null);
assert.equal(saisieDepuisIso('1991-03-14'), '14/03/1991');

const auj = new Date(2026, 11, 16); // 16 décembre 2026, heure locale
assert.equal(age('1991-12-17', auj), 34, 'veille d’anniversaire');
assert.equal(age('1991-12-16', auj), 35);

assert.equal(erreurNaissance('', auj), null, 'champ optionnel');
assert.equal(erreurNaissance('14/03/1991', auj), null);
assert.match(erreurNaissance('14/03', auj) ?? '', /JJ\/MM\/AAAA/);
assert.match(erreurNaissance('31/02/2000', auj) ?? '', /n'existe pas/);
assert.match(erreurNaissance('17/12/2026', auj) ?? '', /futur/);
assert.match(erreurNaissance('17/12/2013', auj) ?? '', /13 ans/, '12 ans la veille');
assert.equal(erreurNaissance('16/12/2013', auj), null, '13 ans le jour même');
assert.equal(erreurNaissance('16/12/1926', auj), null, '100 ans pile');
assert.match(erreurNaissance('15/12/1925', auj) ?? '', /100 ans/);

console.log('date de naissance : OK');
