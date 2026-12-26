// Le salon : le rideau s'ouvre sur la scène. Le code de la salle, les joueurs en direct, les réglages, le départ.

import { listeJoueurs, changerReglage, jeDiffuse, MINIMUM, MAXIMUM, MANCHES_MAXIMUM } from "./salle.js";
import { chargerThemes, nouvelleManche } from "./manche.js";
import { essayerSono } from "./son.js";
import { absentDepuis } from "./presence.js";
import { moi } from "./joueur.js";
import { typo, creer, confirmer } from "./affichage.js";
import { ouvrirScene } from "./scene.js";
import { nouvelleEquipe } from "./equipe.js";

// Les réglages à deux positions : [ce qui est écrit sur la touche, l'explication].
const REGLAGES = {
  mode: {
    titre: "Mode",
    choix: {
      "faux-theme": ["Faux thème", "L’imposteur reçoit un thème proche et ne sait pas que c’est lui."],
      "annonce": ["Imposteur annoncé", "L’imposteur sait que c’est lui et ne reçoit qu’un indice."],
    },
  },
  diffusion: {
    titre: "Diffusion",
    choix: {
      "hote": ["Téléphone de l’hôte", "Un seul téléphone joue la musique, sur une enceinte si possible."],
      "chacun": ["Chacun son téléphone", "Tous les téléphones jouent la musique, pour jouer à distance."],
    },
  },
};

const touches = Object.entries(REGLAGES).map(([nom, { titre, choix }]) => `
  <fieldset class="reglage">
    <legend>${titre}</legend>
    <div class="choix">
      ${Object.entries(choix).map(([valeur, [texte]]) => `
        <label><input type="radio" name="${nom}" value="${valeur}"><span>${texte}</span></label>`).join("")}
    </div>
    <p class="aide" id="aide-${nom}"></p>
  </fieldset>`).join("");

const structure = `
  <section class="cote-salle">
    <h1 class="cache">Salon</h1>
    <canvas class="scene" id="code-salle" role="img"></canvas>
    <div class="invitation">
      <p class="aide">Tes amis ouvrent<br><strong id="adresse"></strong></p>
      <button class="touche" id="inviter" type="button">Inviter</button>
    </div>
    <header class="entete">
      <h2 id="compte"></h2>
      <button class="discret" id="quitter" type="button">Quitter</button>
    </header>
    <ul class="equipe" id="joueurs"></ul>
  </section>

  <section class="cote-reglages">
    <h2>Réglages</h2>
    <div id="a-regler">
      ${touches}
      <fieldset class="reglage">
        <legend>Manches</legend>
        <div class="compteur">
          <button id="moins" type="button" aria-label="Une manche de moins">−</button>
          <output id="manches"></output>
          <button id="plus" type="button" aria-label="Une manche de plus">+</button>
        </div>
      </fieldset>
      <p class="aide" id="themes"></p>
    </div>
    <dl id="a-lire"></dl>
    <fieldset class="reglage" id="sono">
      <legend>Le son</legend>
      <button class="touche" id="essayer" type="button"></button>
      <p class="aide" id="aide-son"></p>
    </fieldset>
  </section>

  <footer class="lancement">
    <p id="consigne" aria-live="polite"></p>
    <button class="touche principale" id="lancer" type="button">Lancer la partie</button>
  </footer>`;

let page;
let salle;
let changerScene; // donne à la scène la nouvelle liste de musiciens
let manches; // nombre de manches affiché, pour les boutons − et +
let changerEquipe; // met à jour la liste des joueurs
let sonoEssayee = false; // sur ce téléphone, depuis l'ouverture de la page

function installer(racine, actions) {
  page = Object.fromEntries([...racine.querySelectorAll("[id]")].map((element) => [element.id, element]));
  changerEquipe = nouvelleEquipe(page.joueurs);

  page["code-salle"].setAttribute("aria-label", `Code de la salle : ${[...moi.salle].join(" ")}`);
  changerScene = ouvrirScene(page["code-salle"], moi.salle);
  const [site, ...suite] = adresseCourte().split("/");
  page.adresse.append(`${site}/`, creer("wbr"), suite.join("/")); // peut passer à la ligne après la barre

  confirmer(page.quitter, "Quitter la salle ?", actions.quitter);
  page.inviter.addEventListener("click", inviter);
  page.lancer.addEventListener("click", () => nouvelleManche(moi.salle, salle));
  page.essayer.addEventListener("click", () => {
    essayerSono();
    sonoEssayee = true;
    afficherSono();
  });
  chargerThemes().then(({ paires, erreurs }) => {
    page.themes.textContent = typo(erreurs.length === 0
      ? `${paires.length} paires de thèmes dans themes.txt.`
      : `${paires.length} paires de thèmes. Lignes mal écrites dans themes.txt, ignorées : ${erreurs.join(", ")}.`);
  });

  for (const touche of racine.querySelectorAll("input[type=radio]")) {
    touche.addEventListener("change", () => changerReglage(moi.salle, touche.name, touche.value));
  }
  const compter = (pas) => () => {
    const nombre = Math.min(MANCHES_MAXIMUM, Math.max(1, manches + pas));
    if (nombre !== manches) changerReglage(moi.salle, "manches", nombre);
  };
  page.moins.addEventListener("click", compter(-1));
  page.plus.addEventListener("click", compter(+1));
}

const lien = () => `${location.origin}${location.pathname}#${moi.salle}`;
const adresseCourte = () => (location.host + location.pathname).replace(/(index\.html)?$/, "").replace(/\/$/, "");

// Ouvre le menu de partage du téléphone. S'il n'y en a pas, copie le lien.
async function inviter() {
  try {
    await navigator.share({ title: "Imposteur musical", text: `Rejoins ma salle, code ${moi.salle}`, url: lien() });
    return;
  } catch (erreur) {
    if (erreur.name === "AbortError") return; // menu refermé sans rien envoyer
  }
  try {
    await navigator.clipboard.writeText(lien());
    page.inviter.textContent = typo("Lien copié !");
    setTimeout(() => { page.inviter.textContent = "Inviter"; }, 3000);
  } catch {
    prompt("Copie ce lien et envoie-le :", lien());
  }
}

function afficher(nouvelle) {
  salle = nouvelle;
  const joueurs = listeJoueurs(salle);
  const jeCommande = salle.hote === moi.id;
  changerScene(joueurs);

  page.compte.textContent = joueurs.length === 1 ? "1 joueur" : `${joueurs.length} joueurs`;
  if (joueurs.length >= MAXIMUM) page.compte.textContent += ", complet";
  afficherJoueurs(joueurs, jeCommande);
  afficherReglages(salle.reglages, jeCommande);
  afficherSono();
  afficherDepart(joueurs, jeCommande);
}

// ---------- La liste des joueurs ----------

function afficherJoueurs(joueurs, jeCommande) {
  changerEquipe(joueurs, jeCommande, (joueur) => {
    const absent = !joueur.estMoi && absentDepuis(joueur.id, 3);
    const notes = [joueur.estMoi && "toi", joueur.estHote && "hôte", absent && "absent"];
    return { note: notes.filter(Boolean).join(", "), allume: joueur.present };
  });

  // Des places vides, pour montrer combien il manque de joueurs.
  page.joueurs.querySelectorAll(".libre").forEach((place) => place.remove());
  for (let i = joueurs.length; i < MINIMUM; i++) {
    page.joueurs.append(creer("li", { class: "place libre" }, "Place libre"));
  }
}

// ---------- Les réglages ----------

// L'hôte voit des touches, les autres lisent ce qu'il a choisi.
function afficherReglages(reglages, jeCommande) {
  manches = reglages.manches;
  page["a-regler"].hidden = !jeCommande;
  page["a-lire"].hidden = jeCommande;

  for (const [nom, { choix }] of Object.entries(REGLAGES)) {
    page["a-regler"].querySelector(`input[name="${nom}"][value="${reglages[nom]}"]`).checked = true;
    page[`aide-${nom}`].textContent = choix[reglages[nom]][1];
  }
  page.manches.textContent = manches;
  page.moins.disabled = manches <= 1;
  page.plus.disabled = manches >= MANCHES_MAXIMUM;

  page["a-lire"].replaceChildren(
    ...Object.entries(REGLAGES).flatMap(([nom, { titre, choix }]) => {
      const [texte, explication] = choix[reglages[nom]];
      return [creer("dt", {}, titre), creer("dd", {}, texte, creer("p", { class: "aide" }, explication))];
    }),
    creer("dt", {}, "Manches"), creer("dd", {}, String(manches)),
  );
}

// Seulement sur le ou les téléphones qui joueront la musique. Un essai avant de commencer évite les surprises.
function afficherSono() {
  page.sono.hidden = !jeDiffuse(salle);
  page.essayer.textContent = sonoEssayee ? "Refaire l’essai" : "Activer le son";
  page["aide-son"].textContent = typo(sonoEssayee
    ? "Tu as entendu quatre petites notes ? Sinon, monte le volume et vérifie que ton téléphone n’est pas en silencieux."
    : salle.reglages.diffusion === "hote"
      ? "C’est ton téléphone qui jouera la musique. Fais un essai, sur l’enceinte si tu en as une."
      : "Chaque téléphone jouera la musique, le tien aussi. Fais un essai.");
}

// ---------- Le départ ----------

function afficherDepart(joueurs, jeCommande) {
  const connectes = joueurs.filter((joueur) => joueur.present).length;
  const manquants = MINIMUM - joueurs.length;
  const absents = joueurs.filter((joueur) => absentDepuis(joueur.id, 3)).map((joueur) => joueur.pseudo).join(", ");
  const hote = joueurs.find((joueur) => joueur.estHote);

  let consigne;
  if (manquants > 0) {
    consigne = manquants === 1 ? "Il manque 1 joueur pour commencer." : `Il manque ${manquants} joueurs pour commencer.`;
  } else if (!hote || absentDepuis(hote.id, 3)) {
    consigne = "En attente de l’hôte…";
  } else if (!jeCommande) {
    consigne = `${hote.pseudo} lancera la partie quand tout le monde sera là.`;
  } else if (connectes < MINIMUM) {
    consigne = absents
      ? `Il faut ${MINIMUM} joueurs connectés. Téléphone coupé : ${absents}.`
      : "Un téléphone se connecte…";
  } else if (absents) {
    consigne = `Téléphone coupé : ${absents}. Tu peux lancer quand même, les places sont gardées.`;
  } else {
    consigne = "Tout le monde est connecté.";
  }

  if (page.consigne.textContent !== typo(consigne)) page.consigne.textContent = typo(consigne);
  page.lancer.hidden = !jeCommande || manquants > 0;
  page.lancer.disabled = connectes < MINIMUM;
}

export const salon = { nom: "salon", structure, installer, afficher };
