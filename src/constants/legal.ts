/**
 * Les deux liens que la review App Store exige sur l'écran d'achat.
 * Une seule source : le paywall les ouvre, rien ne les recopie.
 */

/** L'EULA standard d'Apple, valable tant qu'aucune CGU maison n'est déposée. */
export const URL_CGU = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/**
 * ⚠️ Provisoire. Bloquant pour la soumission : Apple refuse un écran d'achat
 * sans politique de confidentialité atteignable. Le lien échoue proprement
 * tant que la valeur n'est pas une vraie URL.
 */
export const URL_CONFIDENTIALITE = 'À_REMPLACER';
