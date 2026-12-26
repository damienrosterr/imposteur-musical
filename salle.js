// Les règles de la salle : la créer, la rejoindre, la régler, la quitter.
// Ce fichier ne dessine rien. Il lit et écrit dans la base, à l'adresse salles/CODE :
//
//   creation    heure de création
//   etat        « salon », « manche » une fois la partie lancée, « podium » quand elle est finie
//   manche      le thème et les rôles de la manche en cours (voir manche.js)
//   themesJoues les thèmes déjà sortis dans cette salle
//   hote        numéro du joueur qui commande
//   reglages    mode, diffusion, manches
//   joueurs     numéro → pseudo, couleur, arrivee, score, onglet   (reste quand le téléphone se coupe)
//               le score ne compte la manche en cours qu'une fois passé à la suite (voir points.js)
//   presence    numéro → connexions ouvertes                       (disparaît quand il se coupe)

import { lire, ecrire, modifier, transformer, HEURE_DU_SERVEUR } from "./base.js";
import { moi, retenir } from "./joueur.js";

export const MINIMUM = 3;
export const MAXIMUM = 10;
export const LONGUEUR_PSEUDO = 14;
export const MANCHES_MAXIMUM = 15;

const REGLAGES_DE_DEPART = { mode: "faux-theme", diffusion: "hote", manches: 5 };
const UN_JOUR = 24 * 60 * 60 * 1000;

// ---------- Le code et le pseudo ----------

// Quatre consonnes différentes : ça se dicte bien et ça ne forme jamais un mot.
// Sans T ni E, le code TEST de la page de vérification ne peut pas sortir.
function tirerCode() {
  const reste = [..."BCFGHJKLMNPRSVWXZ"];
  const tirer = () => reste.splice(Math.floor(Math.random() * reste.length), 1)[0];
  return tirer() + tirer() + tirer() + tirer();
}

// « krvx », « K R V X » ou le lien d'invitation complet donnent tous KRVX.
export function nettoyerCode(texte) {
  return texte.split("#").pop().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
}

// Enlève les espaces en trop. Renvoie "" s'il ne reste rien de visible.
export function nettoyerPseudo(texte) {
  const propre = [...texte.replace(/\s+/g, " ").trim()].slice(0, LONGUEUR_PSEUDO).join("");
  return /[^\s\p{C}]/u.test(propre) ? propre : "";
}

// « Léa », « lea » et « LÉA » comptent pour le même pseudo.
function memePseudo(a, b) {
  return a.localeCompare(b, "fr", { sensitivity: "base" }) === 0;
}

// ---------- Les joueurs ----------

function nouveauJoueur(pseudo, couleur) {
  return { pseudo, couleur, arrivee: HEURE_DU_SERVEUR, score: 0, onglet: moi.onglet };
}

// Les joueurs dans l'ordre d'arrivée, prêts à être affichés.
export function listeJoueurs(salle) {
  return Object.entries(salle?.joueurs ?? {})
    .filter(([, joueur]) => joueur.pseudo)
    .map(([id, joueur]) => ({
      ...joueur,
      id,
      present: Boolean(salle.presence?.[id]),
      estHote: id === salle.hote,
      estMoi: id === moi.id,
    }))
    .sort((a, b) => a.arrivee - b.arrivee || (a.id < b.id ? -1 : 1));
}

// ---------- Entrer ----------

// Crée une salle et renvoie son code.
export async function creerSalle(pseudo) {
  for (let essai = 1; essai <= 10; essai++) {
    const code = tirerCode();
    const { fait } = await transformer(`salles/${code}`, (salle) => {
      if (salle?.joueurs?.[moi.id]) return salle; // déjà créée, juste avant une coupure du réseau
      const occupee = salle?.joueurs && Date.now() - salle.creation < UN_JOUR;
      if (occupee) return undefined;
      return {
        creation: HEURE_DU_SERVEUR,
        etat: "salon",
        hote: moi.id,
        reglages: REGLAGES_DE_DEPART,
        joueurs: { [moi.id]: nouveauJoueur(pseudo, 0) },
      };
    });
    if (fait) return code;
  }
  throw new Error("aucun code de salle libre");
}

// Rejoint une salle. Si c'est impossible, renvoie { refus } avec la raison :
// "introuvable", "commencee", "pleine" ou "pris". Dans ce dernier cas, « homonyme » est le joueur qui
// porte déjà ce pseudo : c'est peut-être la même personne qui revient, voir reprendrePlace.
export async function rejoindreSalle(code, pseudo) {
  const salle = await lire(`salles/${code}`);
  if (!salle?.joueurs) return { refus: "introuvable" };
  if (salle.joueurs[moi.id]) return {};

  const homonyme = listeJoueurs(salle).find((joueur) => memePseudo(joueur.pseudo, pseudo));
  if (homonyme) return { refus: "pris", homonyme };
  if (salle.etat !== "salon") return { refus: "commencee" };

  // On revérifie au moment d'écrire : quelqu'un a pu entrer entre-temps.
  let refus;
  const { valeur } = await transformer(`salles/${code}/joueurs`, (joueurs) => {
    refus = null;
    if (!joueurs) return null; // pas encore reçu, ou salle fermée à l'instant
    if (joueurs[moi.id]) return joueurs;
    const presents = Object.values(joueurs);
    if (presents.some((joueur) => memePseudo(joueur.pseudo ?? "", pseudo))) refus = "pris";
    else if (presents.length >= MAXIMUM) refus = "pleine";
    if (refus) return undefined;

    let couleur = 0;
    while (presents.some((joueur) => joueur.couleur === couleur)) couleur++;
    return { ...joueurs, [moi.id]: nouveauJoueur(pseudo, couleur) };
  });
  if (refus) return { refus };
  return valeur?.[moi.id] ? {} : { refus: "introuvable" };
}

// Reprend sa place depuis un autre onglet ou un autre téléphone, avec son score et son rôle.
// L'ancien onglet, s'il est encore ouvert, verra que « onglet » a changé et laissera la main.
export async function reprendrePlace(code, { id, pseudo }) {
  await ecrire(`salles/${code}/joueurs/${id}/onglet`, moi.onglet);
  retenir({ id, pseudo });
}

// ---------- Sortir ----------

// Ce qu'on efface quand un joueur s'en va. Sa chanson aussi : un autre peut alors la prendre.
const traces = (id) => ({ [`joueurs/${id}`]: null, [`presence/${id}`]: null, [`manche/chansons/${id}`]: null });

// Quitte la salle pour de bon. Si l'hôte part, le rôle passe au plus ancien joueur connecté.
export function quitterSalle(code, salle) {
  const restants = listeJoueurs(salle).filter((joueur) => !joueur.estMoi);
  if (restants.length === 0) return ecrire(`salles/${code}`, null);

  const changements = traces(moi.id);
  if (salle.hote === moi.id) {
    changements.hote = (restants.find((joueur) => joueur.present) ?? restants[0]).id;
  }
  return modifier(`salles/${code}`, changements);
}

// L'hôte retire un joueur.
export function retirerJoueur(code, id) {
  return modifier(`salles/${code}`, traces(id));
}

// ---------- L'hôte ----------

export function nomHote(salle) {
  return salle.joueurs[salle.hote]?.pseudo ?? "L’hôte";
}

// Vrai si la musique doit sortir de ce téléphone : c'est celui de l'hôte, ou chacun écoute sur le sien.
export function jeDiffuse({ hote, reglages }) {
  return hote === moi.id || reglages.diffusion === "chacun";
}

// Remplace un hôte disparu. Si deux joueurs appuient en même temps, un seul obtient le rôle.
export function devenirHote(code, ancienHote) {
  return transformer(`salles/${code}/hote`, (actuel) => (
    actuel === null || actuel === ancienHote ? moi.id : undefined
  ));
}

export function changerReglage(code, nom, valeur) {
  return ecrire(`salles/${code}/reglages/${nom}`, valeur);
}
