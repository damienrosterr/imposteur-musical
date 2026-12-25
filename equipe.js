// La liste des joueurs : une ligne chacun, avec la tête de son musicien. Elle sert au salon, puis dans la loge.

import { retirerJoueur } from "./salle.js";
import { moi } from "./joueur.js";
import { creer, confirmer } from "./affichage.js";
import { portrait, peindrePortrait } from "./pixels.js";

// Prépare une liste et renvoie la fonction qui la met à jour. « montrer(joueur) » dit ce qui est écrit au bout
// de la ligne (note) et si le musicien est dans la lumière (allume). L'hôte a une croix pour retirer un joueur.
export function nouvelleEquipe(liste) {
  const lignes = new Map(); // numéro du joueur → sa ligne dans la liste

  return (joueurs, jeCommande, montrer) => {
    const dejaLa = lignes.size > 0;
    liste.classList.toggle("nombreuse", joueurs.length > 4); // au-delà de 4, on passe sur deux colonnes
    for (const [id, ligne] of lignes) {
      if (joueurs.some((joueur) => joueur.id === id)) continue;
      ligne.remove();
      lignes.delete(id);
    }

    joueurs.forEach((joueur, rang) => {
      let ligne = lignes.get(joueur.id);
      if (!ligne) {
        ligne = nouvelleLigne(joueur);
        ligne.classList.toggle("arrive", dejaLa);
        lignes.set(joueur.id, ligne);
      }
      if (liste.children[rang] !== ligne) liste.insertBefore(ligne, liste.children[rang] ?? null);

      const { note, allume } = montrer(joueur);
      ligne.dataset.etat = allume ? "ok" : "attente";
      peindrePortrait(ligne.querySelector(".portrait"), joueur.couleur, !allume);
      ligne.querySelector(".note").textContent = note; // la majuscule est mise par salon.css
      ligne.querySelector(".retirer").hidden = !jeCommande || joueur.estMoi;
    });
  };
}

function nouvelleLigne(joueur) {
  const retirer = creer("button", { class: "retirer", type: "button", "aria-label": `Retirer ${joueur.pseudo}` }, "×");
  confirmer(retirer, "Retirer ?", () => retirerJoueur(moi.salle, joueur.id));
  return creer("li", { class: joueur.pseudo.length > 10 ? "place long" : "place" }, portrait(),
    creer("span", { class: "pseudo" }, joueur.pseudo), creer("span", { class: "note" }), retirer);
}
