// Le classement : une ligne par joueur, avec son rang, la tête de son musicien et ses points.
// Il sert à la fin d'une manche, puis sur le podium.

import { classement } from "./points.js";
import { typo, creer } from "./affichage.js";
import { portrait, peindrePortrait } from "./pixels.js";

// « commenter(joueur) » donne ce qui est écrit sous le pseudo (note) et les points de la manche (gain), s'il y en a.
export function ecrireClassement(liste, salle, commenter = () => ({})) {
  liste.replaceChildren(...classement(salle).map((joueur) => {
    const { note = "", gain } = commenter(joueur);
    const tete = portrait();
    peindrePortrait(tete, joueur.couleur, false);
    return creer("li", { class: joueur.estMoi ? "classe moi" : "classe" },
      creer("span", { class: "rang" }, String(joueur.rang)),
      tete,
      creer("p", { class: "qui" }, creer("span", { class: "pseudo" }, joueur.pseudo), creer("span", { class: "note" }, typo(note))),
      creer("span", { class: "gain" }, gain ? `+${gain}` : ""),
      creer("span", { class: "total" }, String(joueur.total), creer("span", { class: "cache" }, joueur.total > 1 ? " points" : " point")),
    );
  }));
}
