// Le podium : la partie est finie. Les trois premiers rangs sur leurs marches, sous les confettis.

import { nomHote } from "./salle.js";
import { revenirAuSalon } from "./manche.js";
import { classement } from "./points.js";
import { moi } from "./joueur.js";
import { typo, enumerer, confirmer } from "./affichage.js";
import { LARGEUR, HAUTEUR, VELOURS, OR, ENCRE, rect, musicien, ecrireEnAmpoules, animer } from "./pixels.js";
import { RAMPE, fond, rideau, rampe } from "./scene.js";
import { ecrireClassement } from "./tableau.js";

const structure = `
  <header class="entete">
    <h1>Podium</h1>
    <button class="discret" id="quitter" type="button">Quitter</button>
  </header>

  <canvas class="scene" id="scene" aria-hidden="true"></canvas>

  <section class="annonce">
    <h2 id="titre"></h2>
    <p id="detail"></p>
  </section>

  <section class="points">
    <h2>Classement final</h2>
    <ol class="classement" id="classement"></ol>
  </section>

  <footer class="lancement">
    <p id="consigne"></p>
    <button class="touche principale" id="rejouer" type="button">Rejouer</button>
  </footer>`;

let page;
let joueurs; // du premier au dernier

function installer(racine, actions) {
  page = Object.fromEntries([...racine.querySelectorAll("[id]")].map((element) => [element.id, element]));
  confirmer(page.quitter, "Quitter la salle ?", actions.quitter);
  page.rejouer.addEventListener("click", () => revenirAuSalon(moi.salle));
  dessinerPodium(page.scene);
}

function afficher(salle) {
  joueurs = classement(salle);
  const gagnants = joueurs.filter(({ rang }) => rang === 1);
  const [{ pseudo, total, estMoi }] = gagnants;
  const points = `${total} point${total > 1 ? "s" : ""}`;
  const [titre, detail] = total === 0 ? ["Match nul !", "Personne n’a marqué de point."]
    : gagnants.length > 1 ? ["Égalité au sommet !", `${enumerer(gagnants)}, avec ${points} chacun.`]
    : [estMoi ? "Tu gagnes la partie !" : `${pseudo} gagne la partie !`, `Avec ${points}.`];
  page.titre.textContent = typo(titre);
  page.detail.textContent = typo(detail);
  ecrireClassement(page.classement, salle);

  const jeCommande = salle.hote === moi.id;
  page.rejouer.hidden = !jeCommande;
  page.consigne.textContent = jeCommande
    ? "Même salle, compteurs à zéro."
    : typo(`Reste ici : ${nomHote(salle)} peut relancer une partie.`);
}

// ---------- Le dessin ----------

const MARCHES = [0, 44, 34, 26]; // la hauteur de chaque rang
const CONFETTIS = ["#f2b134", "#ff7d8f", "#8fe0d0", "#a184ea", "#fbf6e6"];

function dessinerPodium(toile) {
  animer(toile, () => 116, (c, l, h, tic) => {
    c.drawImage(fond(l, h), 0, 0);
    const sol = h - RAMPE - 5;
    const montes = duCentreAuxBords(joueurs.filter(({ rang }) => rang <= 3));
    const pas = Math.min(36, Math.floor((l - 36) / montes.length));
    const gauche = Math.round((l - pas * montes.length) / 2);
    montes.forEach(({ rang }, i) => marche(c, gauche + i * pas, sol, pas, rang));
    montes.forEach(({ rang, couleur }, i) => {
      const pose = Math.floor(tic / (rang === 1 ? 3 : 6)) % 2;
      c.drawImage(musicien(couleur, pose), Math.round(gauche + (i + 0.5) * pas - LARGEUR / 2), sol - MARCHES[rang] - HAUTEUR + 1);
    });
    confettis(c, l, h, tic);
    rideau(c, l, h, 1);
    rampe(c, l, h, (i) => (i + Math.floor(tic / 3)) % 5 !== 0);
  });
}

// Le premier au milieu, le deuxième à sa gauche, le troisième à sa droite, et ainsi de suite.
function duCentreAuxBords(liste) {
  const rangee = [];
  liste.forEach((joueur, i) => (i % 2 ? rangee.unshift(joueur) : rangee.push(joueur)));
  return rangee;
}

function marche(c, x, sol, l, rang) {
  const h = MARCHES[rang];
  rect(c, ENCRE, x - 1, sol - h - 1, l + 2, h + 2);
  rect(c, VELOURS[rang === 1 ? 2 : 1], x, sol - h, l, h);
  rect(c, OR[3], x, sol - h, l, 1);
  rect(c, OR[2], x, sol - h + 1, l, 2);
  rect(c, OR[1], x, sol - h + 3, l, 1);
  ecrireEnAmpoules(c, String(rang), Math.round(x + l / 2 - 7), sol - h + 5, 3);
}

function confettis(c, l, h, tic) {
  for (let i = 0; i < 34; i++) {
    const y = (tic * (1 + (i % 3) * 0.5) + i * 37) % h;
    const x = (i * 61 + Math.sin(tic / 7 + i) * 5 + l) % l;
    rect(c, CONFETTIS[i % CONFETTIS.length], x, y, 2, (tic + i) % 6 < 3 ? 2 : 1);
  }
}

export const podium = { nom: "podium", structure, installer, afficher };
