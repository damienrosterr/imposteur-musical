// La partie lancée. Écran provisoire, à remplacer à l'étape 3 par les thèmes et les rôles.
// Il sert à vérifier que tous les téléphones changent d'écran en même temps.

import { listeJoueurs, revenirAuSalon } from "./salle.js";
import { moi } from "./joueur.js";
import { typo, ruban, confirmer } from "./affichage.js";

const structure = `
  <header class="entete">
    <h1 class="ruban titre">C’est parti&nbsp;!</h1>
    <button class="discret" id="quitter" type="button">Quitter</button>
  </header>
  <p class="intro">Tous les téléphones de la salle viennent de changer d’écran en même temps.
    La suite, avec les thèmes secrets, arrive à l’étape 3.</p>
  <p class="equipe" id="equipe"></p>
  <p class="aide" id="consigne"></p>
  <button class="touche principale" id="retour" type="button">Revenir au salon</button>`;

let page;

function installer(racine, actions) {
  page = Object.fromEntries([...racine.querySelectorAll("[id]")].map((element) => [element.id, element]));
  confirmer(page.quitter, "Quitter la salle ?", actions.quitter);
  page.retour.addEventListener("click", () => revenirAuSalon(moi.salle));
}

function afficher(salle) {
  const joueurs = listeJoueurs(salle);
  const hote = joueurs.find((joueur) => joueur.estHote);
  page.equipe.replaceChildren(...joueurs.map(ruban));
  page.retour.hidden = !hote?.estMoi;
  page.consigne.hidden = Boolean(hote?.estMoi);
  page.consigne.textContent = typo(`${hote?.pseudo ?? "L’hôte"} peut ramener tout le monde au salon.`);
}

export const partie = { nom: "partie", structure, installer, afficher };
