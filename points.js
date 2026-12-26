// Les règles des points : qui est démasqué, qui gagne quoi, le classement. Ce fichier ne dessine rien et n'écrit rien :
// il calcule tout à partir de la salle, donc tous les téléphones trouvent le même résultat.

import { listeJoueurs } from "./salle.js";

const DEMASQUER = 2; // pour chaque joueur qui a voté pour l'imposteur, quand il est démasqué
const DEVINER = 2; // pour l'imposteur démasqué qui retrouve le vrai thème
const ECHAPPER = 3; // pour l'imposteur que le vote n'a pas démasqué
const FLAIR = 1; // pour chaque joueur qui l'avait quand même trouvé

// Le résultat d'un vote terminé (voir vote.js) :
//
//   votants    tous ceux qui ont voté : { id, pseudo, couleur, voix, recus }. « voix » : celui qu'il a accusé
//   accuses    ceux qui ont reçu le plus de votes : un seul, ou plusieurs en cas d'égalité
//   coupable   l'imposteur, parmi les votants
//   demasque   vrai s'il a reçu strictement plus de votes que chacun des autres
//   attente    vrai tant qu'il doit encore tenter de deviner le vrai thème
//   devine     vrai s'il l'a trouvé
//   points     numéro du joueur → ce qu'il gagne dans cette manche
export function bilan({ manche }) {
  const { clos, reponse } = manche.vote;
  const bulletins = Object.entries(clos.votants).sort(([, a], [, b]) => a.place - b.place);
  const votants = bulletins.map(([id, votant]) => ({
    ...votant, id, recus: bulletins.filter(([, { voix }]) => voix === id).length,
  }));
  const maximum = Math.max(...votants.map(({ recus }) => recus));
  const accuses = votants.filter(({ recus }) => recus === maximum);
  const coupable = votants.find(({ id }) => id === manche.imposteur);
  const demasque = accuses.length === 1 && accuses[0] === coupable;
  const devine = demasque && Object.values(clos.propositions)[reponse] === manche.vrai;

  const points = {};
  for (const { id, voix } of votants) {
    if (id === manche.imposteur) points[id] = demasque ? (devine ? DEVINER : 0) : ECHAPPER;
    else points[id] = voix !== manche.imposteur ? 0 : demasque ? DEMASQUER : FLAIR;
  }
  return { votants, accuses, coupable, demasque, attente: demasque && reponse === undefined, devine, points };
}

// Les joueurs, du premier au dernier : { …joueur, total, rang }. À égalité de points, ils ont le même rang.
// Le total compte la manche en cours dès que son vote est terminé.
export function classement(salle) {
  const gagnes = salle.manche?.vote?.clos ? bilan(salle).points : {};
  const joueurs = listeJoueurs(salle).map((joueur) => ({ ...joueur, total: (joueur.score ?? 0) + (gagnes[joueur.id] ?? 0) }));
  return joueurs
    .map((joueur) => ({ ...joueur, rang: 1 + joueurs.filter(({ total }) => total > joueur.total).length }))
    .sort((a, b) => a.rang - b.rang);
}
