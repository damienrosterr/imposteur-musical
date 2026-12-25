// Qui est connecté en ce moment. À ne pas confondre avec qui est dans la salle :
// un téléphone verrouillé perd sa présence, mais le joueur garde sa place et son score.

import { suivreConnexion, effacerSiDeconnecte, ecrire, HEURE_DU_SERVEUR } from "./base.js";
import { nouveauNumero } from "./joueur.js";

// Signale aux autres que ce téléphone est là. Renvoie une fonction pour arrêter.
export function signalerPresence(code, id) {
  let place = null;

  const arreterSuivi = suivreConnexion(async (relie) => {
    if (!relie) return;
    // Une place neuve à chaque connexion : quand une liaison se coupe mal, le serveur met jusqu'à
    // une minute à l'effacer, et il effacerait alors un joueur déjà revenu.
    const ancienne = place;
    const nouvelle = `salles/${code}/presence/${id}/${nouveauNumero()}`;
    place = nouvelle;
    if (ancienne) ecrire(ancienne, null);
    await effacerSiDeconnecte(nouvelle);
    if (place === nouvelle) await ecrire(nouvelle, HEURE_DU_SERVEUR);
  });

  return () => {
    arreterSuivi();
    if (place) ecrire(place, null);
    place = null;
  };
}

// Depuis quand chaque joueur est absent, vu de ce téléphone.
const departs = new Map();

export function noterAbsences(joueurs) {
  const maintenant = Date.now();
  for (const { id, present } of joueurs) {
    if (present) departs.delete(id);
    else if (!departs.has(id)) departs.set(id, maintenant);
  }
  for (const id of departs.keys()) {
    if (!joueurs.some((joueur) => joueur.id === id)) departs.delete(id);
  }
}

// Vrai si ce joueur est absent depuis au moins ce nombre de secondes.
// On laisse toujours un délai : recharger la page fait disparaître un joueur une seconde ou deux.
export function absentDepuis(id, secondes) {
  return departs.has(id) && Date.now() - departs.get(id) >= secondes * 1000;
}
