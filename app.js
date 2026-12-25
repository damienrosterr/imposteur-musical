// Étape 1 : la balance. On vérifie que la page, la base et le direct entre écrans fonctionnent.
// Ce fichier sera remplacé par l'accueil du jeu à l'étape 2.

import {
  adresseRemplie, adresseValide, suivreConnexion, ecouter, ecrire, effacerSiDeconnecte, HEURE_DU_SERVEUR,
} from "./base.js";

const VERSION = "Étape 1, version 1";
const SALLE = "salles/TEST";

const afficheur = document.getElementById("afficheur");
const bouton = document.getElementById("signal");

// Règle une tranche de la console. États possibles : eteint, attente, ok, panne.
function regler(tranche, etat, texte) {
  const element = document.getElementById(tranche);
  element.dataset.etat = etat;
  element.querySelector(".etat").textContent = texte;
}

// Écrit une phrase sur l'afficheur, sans laisser un « : » ou un « ! » seul en début de ligne.
function dire(texte) {
  afficheur.textContent = texte.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

// Un numéro par onglet : il survit à un rechargement, mais deux onglets ont deux numéros.
function numeroOnglet() {
  let numero = sessionStorage.getItem("numero");
  if (!numero) {
    numero = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("numero", numero);
  }
  return numero;
}

// Fait réagir tout l'écran quand un signal passe.
let finDuFlash;
function flasher() {
  clearTimeout(finDuFlash);
  document.body.classList.remove("flash");
  void document.body.offsetWidth; // relance l'animation même si deux signaux se suivent
  document.body.classList.add("flash");
  finDuFlash = setTimeout(() => document.body.classList.remove("flash"), 900);
  navigator.vibrate?.(80);
}

function brancher() {
  const numero = numeroOnglet();
  const maPlace = `${SALLE}/ecrans/${numero}`;
  let relie = false;
  let refuse = false;
  let nombreEcrans = 0;

  function afficherEcrans() {
    if (refuse) return;
    if (!relie) return regler("direct", "attente", "En attente");
    regler("direct", nombreEcrans >= 2 ? "ok" : "attente", nombreEcrans >= 2 ? `${nombreEcrans} écrans` : "1 écran");
    dire(nombreEcrans >= 2
      ? "Tout est branché. Appuie sur le bouton : tous les écrans ouverts doivent réagir."
      : "La base répond. Ouvre maintenant cette page sur un deuxième écran, ton téléphone par exemple.");
  }

  function signalerRefus() {
    refuse = true;
    bouton.disabled = true;
    regler("base", "panne", "Refusée");
    regler("direct", "eteint", "Éteint");
    dire("La base répond mais refuse l’accès : ses règles ne sont pas encore publiées. Reprends l’action « Colle les règles » du guide, puis recharge la page.");
  }

  regler("base", "attente", "Connexion…");
  dire("Connexion à la base…");
  setTimeout(() => {
    if (relie || refuse) return;
    regler("base", "panne", "Muette");
    dire("La base ne répond pas. Vérifie le réseau, puis l’adresse écrite dans config-firebase.js.");
  }, 12000);

  suivreConnexion(async (connecte) => {
    if (refuse) return;
    if (!connecte) {
      if (relie) {
        regler("base", "panne", "Coupée");
        dire("Connexion perdue. La page se rebranche toute seule dès que le réseau revient.");
      }
      relie = false;
      bouton.disabled = true;
      afficherEcrans();
      return;
    }
    try {
      // On s'inscrit dans la liste des écrans, et on demande à en être retiré en partant.
      await effacerSiDeconnecte(maPlace);
      await ecrire(maPlace, HEURE_DU_SERVEUR);
      relie = true;
      bouton.disabled = false;
      regler("base", "ok", "Reliée");
      afficherEcrans();
    } catch {
      signalerRefus();
    }
  });

  ecouter(`${SALLE}/ecrans`, (ecrans) => {
    nombreEcrans = Object.keys(ecrans ?? {}).length;
    afficherEcrans();
  }, signalerRefus);

  let premiereLecture = true;
  ecouter(`${SALLE}/signal`, (signal) => {
    // La première lecture donne le dernier signal déjà envoyé : on l'ignore.
    if (premiereLecture) {
      premiereLecture = false;
      return;
    }
    if (!signal) return;
    flasher();
    dire(signal.de === numero ? "Signal envoyé à tous les écrans." : "Signal reçu d’un autre écran !");
  }, signalerRefus);

  bouton.addEventListener("click", () => {
    ecrire(`${SALLE}/signal`, { de: numero, envoi: Date.now() }).catch(signalerRefus);
  });
}

document.getElementById("version").textContent = VERSION;
regler("page", "ok", "En ligne");

if (!adresseRemplie) {
  regler("base", "eteint", "À brancher");
  dire("Ta page est en ligne. Il reste à créer la base : continue avec la partie Firebase du guide.");
} else if (!adresseValide) {
  regler("base", "panne", "À corriger");
  dire("L’adresse écrite dans config-firebase.js n’a pas la bonne forme. Elle commence par https:// et finit par firebasedatabase.app.");
} else {
  brancher();
}
