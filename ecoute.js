// Les règles de l'écoute : l'ordre de passage, le départ d'un morceau, le suivant. Ce fichier ne dessine rien.
// Dans la base, salles/CODE/manche/ecoute existe dès que l'hôte a lancé l'écoute :
//
//   ordre    les numéros des joueurs, dans l'ordre de passage
//   rang     la place du morceau en cours dans cet ordre, à partir de 0
//   depart   l'heure du serveur à laquelle il a été lancé. Absente tant que l'extrait n'est pas chargé

import { transformer, heureServeur, HEURE_DU_SERVEUR } from "./base.js";
import { listeJoueurs } from "./salle.js";
import { chansonDe } from "./chansons.js";

export const DUREE = 15; // secondes d'écoute par morceau
export const FONDU = 2; // les dernières, pendant lesquelles le son baisse
const ELAN = 1; // secondes entre l'ordre de départ et la première note : le temps qu'il arrive à tous les téléphones

// ---------- Lancer, avancer ----------

// Tire l'ordre de passage au hasard. Sans effet si quelqu'un vient de reprendre sa chanson pour en changer.
export function lancerEcoute(code, salle) {
  const joueurs = listeJoueurs(salle).map((joueur) => joueur.id);
  return transformer(`salles/${code}/manche`, (manche) => {
    if (!manche) return null; // pas encore reçue, ou partie arrêtée à l'instant
    const change = manche.numero !== salle.manche.numero || joueurs.some((id) => !manche.chansons?.[id]);
    return change || manche.ecoute ? undefined : { ...manche, ecoute: { ordre: melanger(joueurs), rang: 0 } };
  });
}

export function melanger(liste) {
  const reste = [...liste];
  return liste.map(() => reste.splice(Math.floor(Math.random() * reste.length), 1)[0]);
}

// Donne le départ d'un morceau, ou le relance depuis le début.
export function donnerDepart(code, salle, { rang }) {
  return avancer(code, salle, { rang, depart: HEURE_DU_SERVEUR });
}

// Met un autre morceau à l'affiche. Le départ sera donné quand son extrait sera chargé.
export function passerA(code, salle, { rang }) {
  return avancer(code, salle, { rang, depart: null });
}

// N'agit que si rien n'a bougé depuis ce que montre ce téléphone : un double appui ne saute pas un morceau.
function avancer(code, { manche }, changements) {
  const { rang, depart } = manche.ecoute;
  return transformer(`salles/${code}/manche/ecoute`, (ecoute) => {
    if (!ecoute) return null;
    return ecoute.rang === rang && ecoute.depart === depart ? { ...ecoute, ...changements } : undefined;
  });
}

// ---------- Le morceau en cours ----------

// Tous les morceaux, dans l'ordre de passage : { rang, joueur, chanson }. Quand un joueur s'en va, le sien part avec lui.
export function programmeDe(salle) {
  const joueurs = listeJoueurs(salle);
  return Object.values(salle.manche.ecoute.ordre)
    .map((id, place) => ({ rang: place, joueur: joueurs.find((joueur) => joueur.id === id), chanson: chansonDe(salle, id) }))
    .filter(({ joueur, chanson }) => joueur && chanson);
}

// Le morceau à l'affiche : { rang, joueur, chanson, depart }, sa place { numero, total } et celui d'après, { suivant }.
// Si le joueur à l'affiche s'en va, on passe à la suivante.
export function morceauEnCours(salle) {
  const { rang, depart } = salle.manche.ecoute;
  const programme = programmeDe(salle);
  const trouve = programme.findIndex((morceau) => morceau.rang >= rang);
  const place = trouve === -1 ? programme.length - 1 : trouve;
  return {
    ...programme[place],
    depart: programme[place].rang === rang ? depart : undefined,
    numero: place + 1,
    total: programme.length,
    suivant: programme[place + 1],
  };
}

// Les secondes de musique déjà passées : moins de 0 avant la première note, DUREE ou plus une fois le morceau fini.
export function secondesPassees({ depart }) {
  return depart ? (heureServeur() - depart) / 1000 - ELAN : -Infinity;
}
