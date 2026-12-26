// La salle de music-hall : le rideau, l'enseigne en ampoules et les musiciens.
// Fermée sur l'accueil, avec le nom du jeu. Ouverte au salon, avec le code et un musicien par joueur.
// L'écoute, le vote et le podium reprennent les mêmes éléments : voir vedette.js, projecteur.js et podium.js.

import {
  LARGEUR, HAUTEUR, NUIT, VELOURS, OR, BOIS, ENCRE, rect, tramer, musicien, ampoule,
  ecrireEnAmpoules, largeurDuMot, cadreAmpoules, nouvelleToile, animer,
} from "./pixels.js";

export const RAMPE = 9; // hauteur du bord de scène, où brillent les petites ampoules
const PLANCHER = 24;
const EMBRASSE = 17; // ce qui reste visible du rideau une fois ouvert

// ---------- Les décors, dessinés une seule fois par taille ----------

const decors = new Map();
function decor(nom, l, h, dessiner) {
  const cle = [nom, l, h].join();
  if (!decors.has(cle)) {
    const toile = nouvelleToile(l, h);
    dessiner(toile.getContext("2d"));
    decors.set(cle, toile);
  }
  return decors.get(cle);
}

export const fond = (l, h) => decor("fond", l, h, (c) => {
  const sol = h - RAMPE - PLANCHER;
  const bord = h - RAMPE;
  tramer(c, 0, 0, l, sol, NUIT, (x, y) => 2.5 - Math.hypot((x - l / 2) / 58, (y - 52) / 34));
  tramer(c, 0, sol, l, PLANCHER, BOIS, (x, y) => 1.1 + (2.3 * (y - sol)) / PLANCHER - (Math.abs(x - l / 2) / l) * 2.2);
  for (let lame = -16; lame <= 16; lame++) {
    for (let y = sol; y < bord; y++) rect(c, BOIS[0], l / 2 + lame * (9 + (y - sol) * 0.42), y, 1, 1);
  }
  rect(c, BOIS[0], 0, bord, l, RAMPE);
  rect(c, BOIS[4], 0, bord, l, 1);
  rect(c, BOIS[1], 0, bord + 2, l, 5);
  projecteur(c, 14, l * 0.34, bord - 4);
  projecteur(c, l - 14, l * 0.66, bord - 4);
});

// Un rayon de lumière, ligne par ligne pour garder des bords nets.
function projecteur(c, depart, arrivee, hauteur) {
  c.save();
  c.globalCompositeOperation = "screen";
  c.globalAlpha = 0.13;
  for (let y = 0; y < hauteur; y++) {
    const u = y / hauteur;
    rect(c, "#ffe9b0", depart + (arrivee - depart) * u - (3 + 23 * u), y, Math.round(6 + 46 * u), 1);
  }
  c.restore();
}

const PLI = [1, 1.6, 2.4, 3.2, 3.9, 3.4, 2.8, 2.2, 1.7, 1.2, 0.7, 0.3];
const panDeRideau = (l, h) => decor("rideau", l, h, (c) => {
  tramer(c, 0, 0, l, h, VELOURS, (x, y) => {
    const pli = PLI[Math.floor(l - 1 - x + Math.sin(y / 23) * 1.2 + 24) % PLI.length];
    return pli * (0.62 + 0.38 * Math.min(1, y / 60)) - (y < 6 ? 0.8 : 0);
  });
  rect(c, OR[1], 0, h - 3, l, 3);
  rect(c, OR[2], 0, h - 3, l, 1);
  for (let x = 0; x < l; x += 2) rect(c, OR[2], x, h - 2, 1, 2);
});

export function rideau(c, l, h, ouverture) {
  const moitie = Math.ceil(l / 2);
  const pan = panDeRideau(moitie, h - RAMPE - PLANCHER + 8);
  const recul = Math.round((moitie - EMBRASSE) * ouverture);
  c.drawImage(pan, -recul, 0);
  c.save();
  c.translate(l + recul, 0);
  c.scale(-1, 1);
  c.drawImage(pan, 0, 0);
  c.restore();
}

// « allumee(i) » dit si l'ampoule i est allumée.
export function rampe(c, l, h, allumee, nombre = 10) {
  for (let i = 0; i < nombre; i++) {
    const x = Math.round(l / 2 - 71 + (i * 138.6) / (nombre - 1));
    rect(c, OR[0], x - 1, h - RAMPE + 1, 6, 6);
    ampoule(c, x, h - RAMPE + 2, 4, allumee(i));
  }
}

export function ombre(c, x, y) {
  c.globalAlpha = 0.45;
  rect(c, ENCRE, x + 4, y + HAUTEUR - 2, 16, 2);
  rect(c, ENCRE, x + 2, y + HAUTEUR - 1, 20, 1);
  c.globalAlpha = 1;
}

// La flèche au-dessus de sa propre tête.
function fleche(c, x, y) {
  [[8, 8], [9, 6], [10, 4]].forEach(([dx, l], i) => {
    rect(c, ENCRE, x + dx, y - 7 + i * 2, l, 2);
    if (l > 2) rect(c, OR[i ? 2 : 3], x + dx + 1, y - 7 + i * 2, l - 2, 2);
  });
}

// ---------- L'accueil : rideau fermé ----------

const TITRE = ["IMPOSTEUR", "MUSICAL"];

export function ouvrirFacade(toile) {
  // Une lettre du nom n'a pas la bonne couleur, jamais la même : c'est elle, l'imposteur.
  const intruse = Math.floor(Math.random() * TITRE.join("").length);
  const teinteDe = (depart) => (rang) => (rang + depart === intruse ? "#ff7d8f" : "#ffd05c");
  let passant = { numero: 0, depart: 8, sens: 1 }; // un musicien traverse la scène de temps en temps

  return animer(toile, () => 120, (c, l, h, tic) => {
    c.drawImage(fond(l, h), 0, 0);
    rideau(c, l, h, 0);
    rampe(c, l, h, (i) => (i + Math.floor(tic / 3)) % 5 !== 0);

    const pas = Math.min(3, Math.floor((l - 28) / 53));
    const gauche = (mot) => Math.round((l - largeurDuMot(mot, pas)) / 2);
    const largeur = largeurDuMot(TITRE[0], pas) + 24;
    const hauteur = 14 * pas + 31;
    cadreAmpoules(c, Math.round((l - largeur) / 2), 4, largeur, hauteur, Math.floor(tic / 4));
    rect(c, "#23122f", Math.round((l - largeur) / 2) + 7, 11, largeur - 14, hauteur - 14);
    ecrireEnAmpoules(c, TITRE[0], gauche(TITRE[0]), 16, pas, { teinteDe: teinteDe(0) });
    ecrireEnAmpoules(c, TITRE[1], gauche(TITRE[1]), 21 + 7 * pas, pas, { teinteDe: teinteDe(TITRE[0].length) });

    const avance = (tic - passant.depart) * 3 - LARGEUR;
    if (avance > l + 60) passant = { numero: (passant.numero + 3) % 10, depart: tic, sens: -passant.sens };
    const x = passant.sens > 0 ? avance : l - avance - LARGEUR;
    const saut = tic % 4 < 2 ? 2 : 0;
    ombre(c, x, h - RAMPE - HAUTEUR - 1);
    c.drawImage(musicien(passant.numero), x, h - RAMPE - HAUTEUR - 1 - saut);
  });
}

// ---------- Le salon : rideau ouvert ----------

// Renvoie une fonction « changer(joueurs) » à appeler à chaque nouvelle liste de joueurs.
export function ouvrirScene(toile, code) {
  let joueurs = [];
  let ouverture = 0;
  const places = new Map(); // numéro du joueur → où il se trouve en ce moment

  const image = animer(toile, () => (joueurs.length > 5 ? 140 : 124), (c, l, h, tic) => {
    ouverture = Math.min(1, ouverture + 0.12);
    c.drawImage(fond(l, h), 0, 0);

    const devant = joueurs.length > 5 ? Math.ceil(joueurs.length / 2) : joueurs.length;
    if (joueurs.length > 5) estrade(c, l, h);
    rang(c, l, h - RAMPE - HAUTEUR - 27, joueurs.slice(devant), tic);
    rang(c, l, h - RAMPE - HAUTEUR - (joueurs.length > 5 ? 2 : 5), joueurs.slice(0, devant), tic);

    rideau(c, l, h, ouverture);
    const connectes = joueurs.filter((joueur) => joueur.present).length;
    rampe(c, l, h, (i) => i < connectes);

    const mot = largeurDuMot(code, 5);
    const x = Math.round((l - mot) / 2);
    rect(c, ENCRE, l / 2 - 42, 0, 2, 5);
    rect(c, ENCRE, l / 2 + 40, 0, 2, 5);
    cadreAmpoules(c, x - 13, 4, mot + 26, 57, Math.floor(tic / 4));
    rect(c, "#23122f", x - 6, 11, mot + 12, 43);
    ecrireEnAmpoules(c, code, x, 15, 5);
  });

  function rang(c, l, y, liste, tic) {
    const pas = Math.min(33, (l - 2 * EMBRASSE - 2) / Math.max(1, liste.length));
    liste.forEach((joueur, i) => {
      const but = Math.round(l / 2 + (i - (liste.length - 1) / 2) * pas - LARGEUR / 2);
      // Un nouveau venu entre par les coulisses, en sautillant.
      const x = places.get(joueur.id) ?? (but < l / 2 ? -LARGEUR : l);
      const suivant = Math.abs(but - x) <= 4 ? but : x + Math.sign(but - x) * 4;
      places.set(joueur.id, suivant);
      const enMarche = suivant !== but;
      const pose = joueur.present && !enMarche && (Math.floor(tic / 4) + joueur.couleur) % 2 ? 1 : 0;
      const saut = enMarche && tic % 4 < 2 ? 2 : 0;
      ombre(c, suivant, y);
      c.drawImage(musicien(joueur.couleur, pose, !joueur.present), suivant, y - saut);
      if (joueur.estMoi) fleche(c, suivant, y - (tic % 8 < 4 ? 1 : 0));
    });
  }

  return (nouveaux) => {
    joueurs = nouveaux;
    for (const id of places.keys()) if (!joueurs.some((joueur) => joueur.id === id)) places.delete(id);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ouverture = 1;
      for (let i = 0; i < 60; i++) image(); // les nouveaux vont directement à leur place
    }
  };
}

// La marche où se tient le deuxième rang.
export function estrade(c, l, h) {
  const y = h - RAMPE - PLANCHER - 1;
  rect(c, BOIS[4], EMBRASSE, y, l - 2 * EMBRASSE, 1);
  rect(c, BOIS[2], EMBRASSE, y + 1, l - 2 * EMBRASSE, 5);
  rect(c, BOIS[0], EMBRASSE, y + 6, l - 2 * EMBRASSE, 1);
}
