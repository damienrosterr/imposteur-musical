// Le numéro de la vedette, pendant l'écoute : le rideau s'ouvre sur une grande pochette, son disque qui tourne et
// le musicien de celui qui l'a choisie. Un panneau d'ampoules compte les secondes.
//
// Deux toiles superposées, avec la vraie pochette entre les deux : le fond derrière, le musicien et le rideau devant.

import {
  LARGEUR, HAUTEUR, ECHELLE, OR, ENCRE, rect, grain, musicien, cadreAmpoules, ecrireEnAmpoules, nouvelleToile, animer,
} from "./pixels.js";
import { RAMPE, fond, rideau, rampe, ombre } from "./scene.js";
import { DUREE, FONDU } from "./ecoute.js";

const BORD = 7; // l'épaisseur du cadre à ampoules
const COULISSE = 56; // la place du panneau et du musicien, à droite de la pochette
const CORAIL = "#ff7d8f";

// Où va chaque chose, selon la largeur de l'écran.
function plan(l) {
  const cote = Math.min(160, l - COULISSE - 13);
  return { cote, x: Math.round((l - cote - COULISSE) / 2) + 2, y: 4, rayon: Math.floor(cote / 2) - 5, hauteur: cote + 41 };
}

// « moment() » est appelée à chaque image. Elle renvoie { cle, couleur, ouvert, joue, reste } : le morceau à montrer, le
// numéro de son musicien, si le rideau est ouvert, si la musique joue, et les secondes à afficher (ou null).
// « changerDeDisque() » est appelée quand le rideau est fermé et qu'un autre morceau doit prendre la place.
export function monterScene({ arriere, pochette, avant }, moment, changerDeDisque) {
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let montree = null; // le morceau derrière le rideau
  let couleur = 0; // le numéro de son musicien
  let ouverture = 0; // du rideau : de 0 (fermé) à 1 (ouvert)
  let sortie = 0; // du disque, hors de sa pochette
  let entree = 0; // du musicien, depuis les coulisses

  const approcher = (valeur, but, pas) => (calme ? but : valeur < but ? Math.min(but, valeur + pas) : Math.max(but, valeur - pas));

  animer(avant, () => plan(Math.round(avant.clientWidth / ECHELLE)).hauteur, (c, l, h, tic) => {
    const etat = moment();
    ouverture = etat.ouvert && etat.cle === montree ? approcher(ouverture, 1, 0.12) : approcher(ouverture, 0, 0.25);
    if (ouverture === 0 && etat.cle !== montree) {
      montree = etat.cle;
      couleur = etat.couleur;
      sortie = entree = 0;
      changerDeDisque();
    }
    if (ouverture > 0.4) entree = approcher(entree, 1, 0.09);
    sortie = approcher(sortie, etat.joue ? 1 : 0, 0.1);

    const places = plan(l);
    if (ouverture === 0) disque(places.rayon, tic % TOURS); // on le dessine d'avance, tour par tour, tant que le rideau le cache
    placerPochette(places, avant.clientWidth / l);
    if (arriere.width !== l || arriere.height !== h) [arriere.width, arriere.height] = [l, h];
    arriere.style.height = avant.style.height;
    dessinerArriere(arriere.getContext("2d"), l, h, etat.joue && !calme ? tic : 0, places);
    dessinerAvant(c, l, h, tic, places, etat);
  }, { essentiel: true });

  // La vraie image, posée dans le cadre dessiné. « point » : la largeur d'un pixel du jeu, à peu près 2 points d'écran.
  function placerPochette({ x, y, cote }, point) {
    const interieur = cote - 2 * BORD;
    Object.assign(pochette.style, {
      left: `${(x + BORD) * point}px`, top: `${(y + BORD) * ECHELLE}px`,
      width: `${interieur * point}px`, height: `${interieur * ECHELLE}px`,
    });
  }

  function dessinerArriere(c, l, h, tic, { x, y, cote, rayon }) {
    c.drawImage(fond(l, h), 0, 0);
    for (const part of [0.22, 0.78]) rect(c, ENCRE, x + cote * part, 0, 2, y); // les cordes
    c.drawImage(disque(rayon, tic % TOURS), x + cote - 2 * rayon - 4 + Math.round(38 * sortie), y + 5);
    cadreAmpoules(c, x, y, cote, cote, Math.floor(tic / 4));
    rect(c, ENCRE, x + BORD, y + BORD, cote - 2 * BORD, cote - 2 * BORD);
  }

  function dessinerAvant(c, l, h, tic, { x, cote }, { joue, reste }) {
    if (ouverture > 0) {
      const but = x + cote + 16;
      const ici = Math.round(but + (1 - entree) * (l - but));
      const sol = h - RAMPE - HAUTEUR - 4;
      const enMarche = entree < 1;
      ombre(c, ici, sol);
      c.drawImage(musicien(couleur, joue && !enMarche && !calme ? Math.floor(tic / 4) % 2 : 0), ici, sol - (enMarche && tic % 4 < 2 ? 2 : 0));
      if (joue && !enMarche && !calme) notes(c, ici + LARGEUR / 2, sol, tic);
    }
    rideau(c, l, h, ouverture * 1.13); // un peu plus ouvert qu'au salon, pour ne pas mordre sur la pochette
    // Une ampoule de la rampe par seconde. Entre deux morceaux, elles clignotent en attendant.
    rampe(c, l, h, reste === null ? (i) => (i + (calme ? 0 : Math.floor(tic / 3))) % 5 !== 0 : (i) => i < reste, DUREE);
    panneau(c, x + cote + 2, 8, reste);
  }
}

// ---------- Le compte à rebours ----------

function panneau(c, x, y, reste) {
  const [l, h] = [53, 37];
  rect(c, ENCRE, x + 9, 0, 2, y);
  rect(c, ENCRE, x + l - 11, 0, 2, y);
  rect(c, ENCRE, x - 1, y - 1, l + 2, h + 2);
  rect(c, OR[1], x, y, l, h);
  rect(c, OR[2], x, y, l, h - 1);
  rect(c, OR[3], x + 1, y, l - 2, 1);
  rect(c, "#23122f", x + 2, y + 2, l - 4, h - 4);
  const teinte = reste !== null && reste <= FONDU ? CORAIL : undefined; // le son baisse : ça se voit aussi
  ecrireEnAmpoules(c, String(reste ?? "").padStart(2), x + 5, y + 5, 4, { grille: true, teinteDe: teinte && (() => teinte) });
}

// ---------- Le disque ----------

const TOURS = 10; // dessins pour un demi-tour : le reflet est le même des deux côtés
const disques = new Map();

function disque(rayon, tour) {
  const cle = `${rayon} ${tour}`;
  if (!disques.has(cle)) {
    const toile = nouvelleToile(2 * rayon, 2 * rayon);
    const c = toile.getContext("2d");
    for (let y = 0; y < 2 * rayon; y++) {
      for (let x = 0; x < 2 * rayon; x++) {
        const [dx, dy] = [x + 0.5 - rayon, y + 0.5 - rayon];
        const r = Math.hypot(dx, dy);
        if (r <= rayon) rect(c, sillon(r, rayon, Math.abs(Math.cos(Math.atan2(dy, dx) - (tour * Math.PI) / TOURS)), grain(x, y)), x, y, 1, 1);
      }
    }
    disques.set(cle, toile);
  }
  return disques.get(cle);
}

// La couleur d'un point du disque. « reflet » : 1 en plein dans la lumière, 0 de côté.
function sillon(r, rayon, reflet, trame) {
  if (r > rayon - 1.4) return ENCRE;
  if (r < rayon * 0.32) return r < 2 ? ENCRE : OR[2];
  const creux = Math.floor(r) % 5 === 0;
  if (reflet > 0.985 && !creux) return "#a9a3cf";
  if (reflet > 0.9 + trame * 0.07) return creux ? "#2d2547" : "#544a7c";
  return creux ? "#332a50" : "#1d1733";
}

// ---------- Les notes de musique ----------

const NOTE = ["...oo.", "...ooo", "...o.o", "...o..", ".ooo..", "oooo..", ".oo..."];

function notes(c, x, y, tic) {
  [OR[3], "#8fe0d0", CORAIL].forEach((teinte, i) => {
    const age = (tic + i * 7) % 21;
    const [nx, ny] = [x - 3 + Math.round(7 * Math.sin(age / 4 + i * 2)), y - 6 - age * 2];
    for (const [encre, d] of [[ENCRE, 1], [teinte, 0]]) {
      NOTE.forEach((ligne, dy) => [...ligne].forEach((point, dx) => { if (point === "o") rect(c, encre, nx + dx + d, ny + dy + d, 1, 1); }));
    }
  });
}
