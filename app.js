// Le chef d'orchestre : il suit la salle en direct et choisit l'écran à montrer.

import { adresseValide, suivreConnexion, ecouter } from "./base.js";
import { moi, retenir, nouveauNumero, verifierIdentite } from "./joueur.js";
import { signalerPresence, noterAbsences, absentDepuis } from "./presence.js";
import { listeJoueurs, nettoyerCode, quitterSalle, devenirHote, jeDiffuse } from "./salle.js";
import { allumerSono } from "./son.js";
import { typo, creer } from "./affichage.js";
import { accueil } from "./accueil.js";
import { salon } from "./salon.js";
import { loge } from "./loge.js";
import { concert } from "./concert.js";
import { debat } from "./debat.js";
import { verdict } from "./verdict.js";
import { podium } from "./podium.js";

const VERSION = "Étape 6, version 4";

const racine = document.getElementById("ecran");
const bandeau = creer("div", { id: "bandeau", role: "status", hidden: "" });
racine.before(bandeau);

let ecranActuel = null;
let salle = null; // la dernière version reçue de la salle
let sArreter = () => {}; // coupe l'écoute et la présence de la salle en cours

// ---------- Les écrans ----------

// L'écran d'attente, le temps de retrouver sa salle après un rechargement.
const retour = {
  nom: "retour",
  structure: `<p class="intro" id="ou"></p><button class="touche tardif" id="abandonner" type="button">Retourner à l’accueil</button>`,
  installer(zone) {
    zone.querySelector("#ou").textContent = `Retour dans la salle ${moi.salle}…`;
    zone.querySelector("#abandonner").addEventListener("click", () => sortir());
  },
  afficher() {},
};

function montrer(ecran, donnees) {
  if (ecran !== ecranActuel) {
    fermer();
    ecranActuel = ecran;
    racine.className = ecran.nom;
    racine.innerHTML = ecran.structure;
    ecran.installer(racine, { entrer, quitter, version: VERSION });
    scrollTo(0, 0);
  }
  ecran.afficher(donnees);
}

// Un écran peut avoir quelque chose à arrêter quand on le quitte, comme la musique.
function fermer() {
  ecranActuel?.ranger?.();
  ecranActuel = null;
}

function ecranDeLaSalle({ etat, manche }) {
  if (etat === "podium") return podium;
  if (etat !== "manche" || !manche) return salon;
  if (manche.vote) return manche.vote.clos ? verdict : debat;
  return manche.ecoute ? concert : loge;
}

// Un navigateur ne joue de la musique qu'après un appui du doigt. Pendant une manche, sur un téléphone qui diffuse,
// n'importe quelle touche suffit donc à allumer la sono.
racine.addEventListener("click", () => {
  if (salle?.manche && jeDiffuse(salle)) allumerSono();
}, true);

// ---------- Entrer et sortir ----------

function entrer(code) {
  retenir({ salle: code });
  history.replaceState(null, "", `#${code}`); // l'adresse de la page sert aussi de lien d'invitation
  const finPresence = signalerPresence(code, moi.id);
  const finEcoute = ecouter(
    `salles/${code}`,
    (contenu) => { if (moi.salle === code) recevoir(contenu); },
    (erreur) => sortir(`La base refuse l’accès (${erreur.message}).`),
  );
  sArreter = () => {
    finEcoute();
    finPresence();
    clearTimeout(prochainRegard);
    salle = null;
    dire("");
  };
}

function sortir(message = "", code = moi.salle) {
  sArreter();
  sArreter = () => {};
  retenir({ salle: null });
  history.replaceState(null, "", location.pathname);
  document.title = "Imposteur musical";
  fermer(); // même si l'accueil est déjà affiché, on le redessine : son formulaire était bloqué
  montrer(accueil, { message, code });
}

// Le joueur a repris sa place sur un autre écran : ici, on redevient quelqu'un d'autre.
function ceder() {
  retenir({ id: nouveauNumero() });
  sortir("Ta place est maintenant ouverte sur un autre écran.");
}

function quitter() {
  const [code, etat] = [moi.salle, salle];
  sortir("", "");
  quitterSalle(code, etat);
}

// ---------- Suivre la salle ----------

let prochainRegard;

function recevoir(contenu) {
  const moiDedans = contenu?.joueurs?.[moi.id];
  if (!moiDedans) {
    return sortir(contenu?.joueurs
      ? `Tu as été retiré de la salle ${moi.salle}. Si c’est une erreur, tu peux y entrer à nouveau.`
      : `La salle ${moi.salle} est fermée.`);
  }
  if (moiDedans.onglet !== moi.onglet) return ceder();
  const ancienHote = salle?.hote;
  salle = contenu;
  document.title = `${moiDedans.pseudo}, salle ${moi.salle}`;
  if (ancienHote && ancienHote !== salle.hote) annoncerHote();
  rafraichir();
}

function rafraichir() {
  if (!salle) return;
  const joueurs = listeJoueurs(salle);
  noterAbsences(joueurs);
  montrer(ecranDeLaSalle(salle), salle);
  montrerBandeau();

  // Une absence ne se voit qu'au bout de quelques secondes : on revient donc regarder un peu plus tard.
  clearTimeout(prochainRegard);
  if (joueurs.some((joueur) => !joueur.present)) prochainRegard = setTimeout(rafraichir, 1000);
}

// ---------- Le bandeau du haut : coupure, hôte disparu, annonce ----------

let relie = true; // on ne crie pas à la coupure pendant les premières secondes
let annonce = "";
let finAnnonce;

function dire(texte) {
  clearTimeout(finAnnonce);
  annonce = texte;
  if (texte) finAnnonce = setTimeout(() => dire(""), 6000);
  montrerBandeau();
}

function annoncerHote() {
  const hote = listeJoueurs(salle).find((joueur) => joueur.estHote);
  if (hote) dire(hote.estMoi ? "Tu es maintenant l’hôte : à toi de régler et de lancer." : `${hote.pseudo} est maintenant l’hôte.`);
}

function montrerBandeau() {
  const hoteParti = salle && relie && salle.hote !== moi.id && hoteAbsent();
  let texte = annonce;
  if (!relie) texte = "Pas de connexion. On se rebranche…";
  else if (hoteParti) texte = salle.joueurs[salle.hote] ? `${salle.joueurs[salle.hote].pseudo}, l’hôte, n’est plus connecté.` : "L’hôte est parti.";

  const contenu = typo(texte) + (hoteParti ? "+" : "");
  if (bandeau.dataset.contenu === contenu) return; // rien de neuf : on ne touche pas au bouton
  bandeau.dataset.contenu = contenu;
  bandeau.hidden = !texte;
  bandeau.classList.toggle("coupure", !relie);
  bandeau.replaceChildren(creer("p", {}, typo(texte)));
  if (hoteParti) {
    const prendre = creer("button", { class: "touche", type: "button" }, "Devenir l’hôte");
    prendre.addEventListener("click", () => {
      if (salle.manche) allumerSono(); // la musique sortira désormais d'ici
      devenirHote(moi.salle, salle.hote);
    });
    bandeau.append(prendre);
  }
}

// L'hôte a disparu depuis 10 secondes, ou ne fait plus partie de la salle.
function hoteAbsent() {
  return !salle.joueurs[salle.hote] || absentDepuis(salle.hote, 10);
}

// ---------- Démarrage ----------

let minuteurCoupure;
function suivreReseau() {
  suivreConnexion((ok) => {
    clearTimeout(minuteurCoupure);
    if (ok) {
      relie = true;
      montrerBandeau();
    } else {
      minuteurCoupure = setTimeout(() => {
        relie = false;
        montrerBandeau();
      }, 3000);
    }
  });
}

if (!adresseValide) throw new Error("l'adresse de la base, dans config-firebase.js, n'a pas la bonne forme");

await verifierIdentite();
suivreReseau();

// Un lien d'invitation vers une autre salle l'emporte sur la salle où l'on était.
const codeDuLien = nettoyerCode(location.hash);
if (moi.salle && (codeDuLien === "" || codeDuLien === moi.salle)) {
  montrer(retour);
  entrer(moi.salle);
} else {
  retenir({ salle: null });
  montrer(accueil, { code: codeDuLien });
}
addEventListener("hashchange", () => location.reload());
