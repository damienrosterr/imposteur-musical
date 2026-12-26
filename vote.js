// Les règles du vote : l'ouvrir, voter, le clore, laisser l'imposteur deviner. Ce fichier ne dessine rien.
// Dans la base, salles/CODE/manche/vote existe dès que l'hôte a ouvert le vote :
//
//   ouvert      l'heure du serveur à laquelle il a été ouvert
//   bulletins   numéro du joueur → numéro de celui qu'il accuse. Personne ne les voit avant la fin
//   clos        une fois que tout le monde a voté. Plus rien ne change ensuite, même si quelqu'un s'en va :
//                 heure         celle du serveur : la révélation avance ensemble sur tous les téléphones
//                 votants       numéro → pseudo, couleur, voix (celui qu'il a accusé), place (dans l'ordre d'arrivée)
//                 propositions  les thèmes parmi lesquels l'imposteur démasqué cherche le vrai
//   reponse     la place de celui qu'il a choisi, à partir de 0. -1 : on a passé son tour
//
// Les points se calculent à partir de tout cela, voir points.js.

import { transformer, HEURE_DU_SERVEUR } from "./base.js";
import { listeJoueurs } from "./salle.js";
import { chargerThemes, empechement } from "./manche.js";
import { simplifier } from "./chansons.js";
import { melanger } from "./ecoute.js";
import { moi } from "./joueur.js";

const PROPOSITIONS = 4;

// ---------- Ouvrir, voter ----------

export function ouvrirVote(code, { manche: { numero } }) {
  return transformer(`salles/${code}/manche`, (manche) => {
    if (!manche) return null; // pas encore reçue, ou partie arrêtée à l'instant
    return manche.numero !== numero || manche.vote ? undefined : { ...manche, vote: { ouvert: HEURE_DU_SERVEUR } };
  });
}

// N'agit que sur le vote que montre ce téléphone, et tant qu'il n'est pas clos.
function changerVote(code, { manche: { vote: { ouvert } } }, changer) {
  return transformer(`salles/${code}/manche/vote`, (vote) => {
    if (!vote) return null;
    return vote.ouvert !== ouvert || vote.clos ? undefined : changer(vote);
  });
}

// Met mon bulletin dans l'urne. « accuse » : le numéro d'un joueur, ou null pour reprendre mon bulletin.
export function voter(code, salle, accuse) {
  return changerVote(code, salle, (vote) => ({ ...vote, bulletins: { ...vote.bulletins, [moi.id]: accuse } }));
}

// Celui qu'un joueur accuse. undefined s'il n'a pas voté, ou si l'accusé est parti : il doit alors voter à nouveau.
export function voixDe(salle, id, bulletins = salle.manche.vote.bulletins) {
  const accuse = bulletins?.[id];
  return salle.joueurs[accuse]?.pseudo ? accuse : undefined;
}

// ---------- Clore ----------

let enCours = false;

// À appeler à chaque changement : clôt le vote dès que le dernier bulletin est arrivé. Tous les téléphones essaient,
// pour ne dépendre d'aucun, et le premier l'emporte.
export async function cloreSiComplet(code, salle) {
  const joueurs = listeJoueurs(salle);
  const complet = (bulletins) => joueurs.every(({ id }) => voixDe(salle, id, bulletins));
  if (enCours || empechement(salle) || !complet(salle.manche.vote.bulletins)) return;
  enCours = true;
  try {
    const propositions = await choisirPropositions(salle);
    await changerVote(code, salle, (vote) => {
      if (!complet(vote.bulletins)) return undefined; // quelqu'un vient de reprendre son bulletin
      const votants = joueurs.map(({ id, pseudo, couleur }, place) => [id, { pseudo, couleur, voix: vote.bulletins[id], place }]);
      return { ...vote, clos: { heure: HEURE_DU_SERVEUR, votants: Object.fromEntries(votants), propositions } };
    });
  } finally {
    enCours = false;
  }
}

// Le vrai thème, mélangé à d'autres qui lui ressemblent. Sinon, sa tournure le trahirait : l'imposteur, qui a reçu
// « Chanson qui donne envie de voyager », reconnaîtrait aussitôt « Chanson qui donne envie de tout plaquer ».
async function choisirPropositions({ manche: { vrai, faux }, themesJoues }) {
  const { paires } = await chargerThemes();
  const joues = Object.values(themesJoues ?? {});
  const autres = paires
    .filter((paire) => paire.vrai !== vrai)
    .flatMap((paire) => [paire.vrai, paire.faux].map((theme) => ({
      theme,
      note: Math.max(ressemblance(theme, vrai), ressemblance(theme, faux)) - (joues.includes(paire.vrai) ? 100 : 0), // déjà vu ce soir
    })))
    .filter(({ theme }) => theme !== vrai && theme !== faux)
    .sort((a, b) => b.note - a.note)
    .map(({ theme }) => theme);
  const leurres = melanger([...new Set(autres)].slice(0, 2 * PROPOSITIONS)).slice(0, PROPOSITIONS - 1);
  return melanger([vrai, ...leurres]);
}

// Compte surtout les mots identiques au début de la phrase, puis les mots en commun, sauf les tout petits.
function ressemblance(a, b) {
  const [motsA, motsB] = [a, b].map((theme) => simplifier(theme).split(" "));
  const different = motsA.findIndex((mot, i) => mot !== motsB[i]);
  const debut = different === -1 ? motsA.length : different;
  return 2 * debut + motsA.filter((mot) => mot.length > 3 && motsB.includes(mot)).length;
}

// ---------- Deviner ----------

// La réponse de l'imposteur démasqué. Une seule : la première compte.
export function repondre(code, { manche: { vote: { ouvert } } }, reponse) {
  return transformer(`salles/${code}/manche/vote`, (vote) => {
    if (!vote) return null;
    return vote.ouvert !== ouvert || !vote.clos || vote.reponse !== undefined ? undefined : { ...vote, reponse };
  });
}
