// Les règles d'une manche : une paire de thèmes, un imposteur tiré au hasard.
// Dans la base, salles/CODE/manche contient :
//
//   numero      1, 2, 3…
//   mode        « faux-theme » ou « annonce », recopié des réglages au moment du tirage
//   vrai        le thème de tout le monde, sauf de l'imposteur
//   faux        le thème de l'imposteur, en mode « faux-theme »
//   indice      ce qu'il reçoit à la place, en mode « annonce »
//   imposteur   son numéro de joueur
//   chansons    les chansons validées, une par joueur (voir chansons.js)
//   ecoute      l'ordre de passage et le morceau en cours, une fois l'écoute lancée (voir ecoute.js)
//
// Et salles/CODE/themesJoues garde les thèmes déjà sortis dans cette salle.

import { modifier } from "./base.js";
import { listeJoueurs, nomHote, MINIMUM } from "./salle.js";
import { moi } from "./joueur.js";

const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

// ---------- La liste des thèmes ----------

let chargement;

// Lit themes.txt. Renvoie { paires, erreurs } : « erreurs » donne les numéros des lignes mal écrites, ignorées.
export function chargerThemes() {
  chargement ??= fetch("themes.txt").then((reponse) => reponse.text()).then(lireThemes);
  return chargement;
}

function lireThemes(texte) {
  const paires = [];
  const erreurs = [];
  texte.split(/\r?\n/).forEach((ligne, i) => {
    if (ligne.trim() === "" || ligne.trim().startsWith("#")) return;
    const [vrai, faux, indice, ...trop] = ligne.split("|").map((partie) => partie.trim());
    if (vrai && faux && indice && trop.length === 0) paires.push({ vrai, faux, indice });
    else erreurs.push(i + 1);
  });
  return { paires, erreurs };
}

// ---------- Ne pas rejouer un thème dans la même soirée ----------

// La salle retient ses thèmes. Chaque téléphone retient aussi les siens, au cas où l'on recrée une salle.
const CARNET = "imposteur-musical-themes";
const SOIREE = 18 * 60 * 60 * 1000;

function themesVusIci() {
  try {
    return JSON.parse(localStorage.getItem(CARNET) ?? "[]").filter(([, heure]) => Date.now() - heure < SOIREE);
  } catch {
    return [];
  }
}

export function noterTheme(vrai) {
  const vus = themesVusIci().filter(([theme]) => theme !== vrai);
  try {
    localStorage.setItem(CARNET, JSON.stringify([...vus, [vrai, Date.now()]]));
  } catch {
    // Mémoire du téléphone bloquée : la salle retient quand même ses propres thèmes.
  }
}

// ---------- Tirer une manche ----------

// Lance une nouvelle manche. Elle porte le numéro 1 si l'on vient du salon.
export async function nouvelleManche(code, salle) {
  const { paires } = await chargerThemes();
  if (paires.length === 0) throw new Error("aucun thème lisible dans themes.txt");
  const joues = Object.values(salle.themesJoues ?? {});
  const vus = [...themesVusIci().map(([theme]) => theme), ...joues]; // les plus récents à la fin
  const neuves = paires.filter(({ vrai }) => !vus.includes(vrai));
  // Tout a été joué : on recommence, en évitant seulement les thèmes les plus récents.
  const recents = vus.slice(vus.length - Math.floor(paires.length / 2));
  const { vrai, faux, indice } = auHasard(neuves.length ? neuves : paires.filter((paire) => !recents.includes(paire.vrai)));

  // Un joueur absent ne peut pas être l'imposteur : la manche n'aurait pas de sens.
  const joueurs = listeJoueurs(salle);
  const connectes = joueurs.filter((joueur) => joueur.present);
  return modifier(`salles/${code}`, {
    etat: "manche",
    manche: {
      numero: salle.etat === "manche" ? salle.manche.numero + 1 : 1,
      mode: salle.reglages.mode,
      vrai, faux, indice,
      imposteur: auHasard(connectes.length ? connectes : joueurs).id,
    },
    [`themesJoues/${joues.length}`]: vrai,
  });
}

export function revenirAuSalon(code) {
  return modifier(`salles/${code}`, { etat: "salon", manche: null });
}

// ---------- Ce que chacun voit ----------

// Ce qui est écrit pour moi. En mode « faux-theme », l'imposteur reçoit exactement la même chose que
// les autres, à part le thème : rien ne doit lui mettre la puce à l'oreille.
export function monTheme({ manche }) {
  if (manche.imposteur !== moi.id) return { annonce: false, texte: manche.vrai };
  if (manche.mode === "annonce") return { annonce: true, texte: manche.indice };
  return { annonce: false, texte: manche.faux };
}

// Vrai si l'imposteur a quitté la salle ou en a été retiré : la manche n'a plus de sens.
export function imposteurParti(salle) {
  return !salle.joueurs[salle.manche.imposteur];
}

// Ce qui empêche la manche d'aller au bout, en une phrase. "" si tout va bien.
export function empechement(salle) {
  const jeCommande = salle.hote === moi.id;
  if (listeJoueurs(salle).length < MINIMUM) {
    return `Il faut au moins ${MINIMUM} joueurs. ${jeCommande ? "Reviens au salon pour attendre du monde." : `${nomHote(salle)} va revenir au salon.`}`;
  }
  if (imposteurParti(salle)) {
    return `L’imposteur a quitté la salle : ${jeCommande ? "relance une manche." : `${nomHote(salle)} va relancer une manche.`}`;
  }
  return "";
}
