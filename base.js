// La liaison avec la base de données, qui sert de mémoire commune à tous les téléphones.
// Les autres fichiers passent toujours par ici, jamais directement par Firebase.

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getDatabase, ref, onValue, set, update, runTransaction, onDisconnect, serverTimestamp, goOffline, goOnline,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import { ADRESSE_BASE } from "./config-firebase.js";

// On tolère un espace ou une barre « / » en trop autour de l'adresse collée.
const adresse = ADRESSE_BASE.trim().replace(/\/+$/, "");
const FORME_ATTENDUE = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)$/;

export const adresseValide = FORME_ATTENDUE.test(adresse);

const base = adresseValide ? getDatabase(initializeApp({ databaseURL: adresse })) : null;

// Appelle « suite » avec true quand ce téléphone est relié à la base, false quand il est coupé.
export function suivreConnexion(suite) {
  return onValue(ref(base, ".info/connected"), (photo) => suite(photo.val() === true));
}

// Écoute un endroit de la base : « suite » reçoit son contenu, puis chaque changement.
// « siRefuse » est appelée si les règles de la base interdisent la lecture.
export function ecouter(chemin, suite, siRefuse) {
  return onValue(ref(base, chemin), (photo) => suite(photo.val()), siRefuse);
}

// Lit un endroit de la base une seule fois.
export function lire(chemin) {
  return new Promise((suite, echec) => {
    onValue(ref(base, chemin), (photo) => suite(photo.val()), echec, { onlyOnce: true });
  });
}

// Écrit à un endroit de la base (null pour effacer).
export function ecrire(chemin, valeur) {
  return set(ref(base, chemin), valeur);
}

// Change plusieurs endroits d'un seul coup : tout passe, ou rien. Exemple :
// modifier("salles/KRVX", { hote: "j1", "joueurs/j2": null })
export function modifier(chemin, changements) {
  return update(ref(base, chemin), changements);
}

// Change une valeur en tenant compte des autres téléphones. « calcul » reçoit la valeur actuelle et
// renvoie la nouvelle, ou undefined pour renoncer. Si quelqu'un d'autre écrit au même moment, la base
// rappelle « calcul » avec la valeur à jour : deux joueurs ne peuvent pas se marcher dessus.
// Attention : au premier appel, la valeur peut être null simplement parce qu'elle n'est pas encore arrivée.
export async function transformer(chemin, calcul) {
  for (let essai = 1; ; essai++) {
    try {
      const { committed, snapshot } = await runTransaction(ref(base, chemin), calcul, { applyLocally: false });
      return { fait: committed, valeur: snapshot.val() };
    } catch (erreur) {
      // « disconnect » : le réseau a coupé en plein envoi. « set » : ce téléphone a écrit au même endroit.
      const aRetenter = ["disconnect", "set"].includes(erreur.message);
      if (!aRetenter || essai === 5) throw erreur;
    }
  }
}

// Le serveur effacera cet endroit tout seul si ce téléphone disparaît.
export function effacerSiDeconnecte(chemin) {
  return onDisconnect(ref(base, chemin)).remove();
}

// À écrire à la place d'une date : le serveur y met son heure, la même pour tout le monde.
export const HEURE_DU_SERVEUR = serverTimestamp();

// L'heure qu'il est pour le serveur. Celle du téléphone peut être fausse de plusieurs minutes : on corrige l'écart.
let ecart = 0;
if (base) onValue(ref(base, ".info/serverTimeOffset"), (photo) => { ecart = photo.val() ?? 0; });

export function heureServeur() {
  return Date.now() + ecart;
}

// Un téléphone qu'on déverrouille peut se croire encore relié alors que sa liaison est morte.
// Après 10 secondes hors de l'écran, on la relance au retour au lieu d'attendre qu'il s'en aperçoive.
let cachee = null;
function relancerSiBesoin() {
  if (base && cachee !== null && Date.now() - cachee > 10000) {
    goOffline(base);
    goOnline(base);
  }
  cachee = null;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cachee = Date.now();
  else relancerSiBesoin();
});
