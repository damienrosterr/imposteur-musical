// La liaison avec la base de données, qui sert de mémoire commune à tous les téléphones.
// Les autres fichiers passent toujours par ici, jamais directement par Firebase.

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getDatabase, ref, onValue, set, onDisconnect, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import { ADRESSE_BASE } from "./config-firebase.js";

// On tolère un espace ou une barre « / » en trop autour de l'adresse collée.
const adresse = ADRESSE_BASE.trim().replace(/\/+$/, "");
const FORME_ATTENDUE = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)$/;

export const adresseRemplie = adresse !== "";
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

// Écrit à un endroit de la base (null pour effacer).
export function ecrire(chemin, valeur) {
  return set(ref(base, chemin), valeur);
}

// Le serveur effacera cet endroit tout seul si ce téléphone disparaît.
export function effacerSiDeconnecte(chemin) {
  return onDisconnect(ref(base, chemin)).remove();
}

// À écrire à la place d'une date : le serveur y met son heure, la même pour tout le monde.
export const HEURE_DU_SERVEUR = serverTimestamp();
