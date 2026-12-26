// La boîte à dessin : tout ce qui s'affiche en pixels passe par ici.
// Un « pixel » du jeu fait 2 points d'écran : les dessins sont petits, puis agrandis sans flou.

import { CORPS, TETES, INSTRUMENTS, MUSICIENS } from "./sprites.js";

export const LARGEUR = 24; // d'un musicien
export const HAUTEUR = 32;
export const ECHELLE = 2;

// Les couleurs du music-hall, du plus sombre au plus clair.
export const NUIT = ["#0d2630", "#143b45", "#1f5a62", "#3d8a8a"];
export const VELOURS = ["#3d1029", "#651939", "#96284a", "#c43f56", "#e8696a"];
export const OR = ["#5c3020", "#a8641f", "#f2b134", "#ffe597"];
export const BOIS = ["#2f1b2b", "#4c2a34", "#774038", "#a86246", "#d18e5c"];
export const ENCRE = "#1a1230";

export function rect(c, couleur, x, y, l, h) {
  c.fillStyle = couleur;
  c.fillRect(Math.round(x), Math.round(y), l, h);
}

// Mélange deux couleurs. part = 0 : la première, part = 1 : la seconde.
function melanger(a, b, part) {
  const canal = (couleur, i) => parseInt(couleur.slice(i, i + 2), 16);
  return "#" + [1, 3, 5].map((i) => Math.round(canal(a, i) + (canal(b, i) - canal(a, i)) * part).toString(16).padStart(2, "0")).join("");
}

// La trame du pixel art : pour passer d'une couleur à l'autre, on alterne les points au lieu de les fondre.
const TRAME = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const grain = (x, y) => (TRAME[(x & 3) + 4 * (y & 3)] + 0.5) / 16;

// Remplit une zone en dégradé tramé. « ton(x, y) » va de 0 (première couleur) à couleurs.length - 1 (dernière).
export function tramer(c, x0, y0, l, h, couleurs, ton) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + l; x++) {
      const t = Math.max(0, Math.min(couleurs.length - 1.001, ton(x, y)));
      rect(c, couleurs[Math.floor(t) + (t % 1 > grain(x, y) ? 1 : 0)], x, y, 1, 1);
    }
  }
}

// ---------- Les musiciens ----------

const eclairer = (couleur, part = 0.42) => melanger(couleur, "#fff3cf", part);
const ombrer = (couleur, part = 0.42) => melanger(couleur, "#1d1440", part);

// La couleur de chaque lettre utilisée dans sprites.js.
function palette({ peau, cheveux, tenue, accessoire, pantalon }) {
  return {
    o: ENCRE, s: peau, S: eclairer(peau, 0.38), d: ombrer(peau, 0.3), b: melanger(peau, "#ff5a5a", 0.35),
    e: ENCRE, w: "#ffffff", m: melanger(peau, "#7a1f3a", 0.6),
    h: cheveux, H: eclairer(cheveux, 0.35), g: ombrer(cheveux, 0.45),
    c: tenue, C: eclairer(tenue), q: ombrer(tenue), p: pantalon, P: ombrer(pantalon, 0.45), k: "#2c2140",
    a: accessoire, A: eclairer(accessoire), z: ombrer(accessoire),
    n: "#59607d", N: "#c3cbdc", j: OR[2], J: OR[3], y: OR[1], v: "#fbf6e6", x: "#2a2140",
  };
}

// Superpose le corps, la tête et l'instrument dans une grille de lettres.
function assembler(numero) {
  const grille = Array.from({ length: HAUTEUR }, () => Array(LARGEUR).fill("."));
  const poser = (x0, y0, lignes) => lignes.forEach((ligne, y) => [...ligne].forEach((lettre, x) => {
    if (lettre !== "." && grille[y0 + y]?.[x0 + x]) grille[y0 + y][x0 + x] = lettre;
  }));
  const entier = (moitie) => moitie.map((ligne) => ligne + [...ligne].reverse().join(""));
  poser(0, CORPS.y, entier(CORPS.moitie));
  poser(0, TETES[numero].y, entier(TETES[numero].moitie));
  poser(INSTRUMENTS[numero].x, INSTRUMENTS[numero].y, INSTRUMENTS[numero].dessin);
  return grille;
}

const dejaDessines = new Map();

// L'image d'un musicien. pose : 0 debout, 1 un pixel plus bas (il bat la mesure). eteint : hors de la lumière.
export function musicien(numero, pose = 0, eteint = false) {
  const cle = [numero, pose, eteint].join();
  if (!dejaDessines.has(cle)) dejaDessines.set(cle, dessinerMusicien(numero, pose, eteint));
  return dejaDessines.get(cle);
}

function dessinerMusicien(numero, pose, eteint) {
  const toile = nouvelleToile(LARGEUR, HAUTEUR);
  const c = toile.getContext("2d");
  const grille = assembler(numero);
  const couleurs = palette(MUSICIENS[numero]);
  const vide = (x, y) => (grille[y]?.[x] ?? ".") === ".";
  for (let y = 0; y < HAUTEUR; y++) {
    for (let x = 0; x < LARGEUR; x++) {
      if (vide(x, y)) continue;
      let couleur = couleurs[grille[y][x]];
      if (grille[y][x] === "o" && y < 24) { // les projecteurs : un liseré chaud à gauche, froid à droite
        if (vide(x - 1, y)) couleur = "#c2553f";
        else if (vide(x + 1, y)) couleur = "#2c8f9e";
      }
      if (eteint) couleur = melanger(couleur, "#14303b", 0.72);
      rect(c, couleur, x, y + (y < 26 ? pose : 0), 1, 1);
    }
  }
  return toile;
}

// La tête d'un musicien, pour les listes de joueurs.
export function portrait() {
  const toile = nouvelleToile(LARGEUR, 20);
  toile.className = "portrait";
  toile.setAttribute("aria-hidden", "true");
  return toile;
}

export function peindrePortrait(toile, numero, eteint) {
  const c = toile.getContext("2d");
  rect(c, eteint ? NUIT[0] : melanger(MUSICIENS[numero].tenue, NUIT[1], 0.6), 0, 0, LARGEUR, 20);
  c.drawImage(musicien(numero, 0, eteint), 0, 0);
}

// ---------- Les ampoules ----------

// Chaque lettre ou chiffre tient sur 7 lignes de 5 ampoules. Deux chiffres hexadécimaux par ligne.
const LETTRES = {
  A: "0E11111F111111", B: "1E11111E11111E", C: "0E11101010110E", D: "1E11111111111E", E: "1F10101E10101F",
  F: "1F10101E101010", G: "0E11101711110F", H: "1111111F111111", I: "0E04040404040E", J: "0702020202120C",
  K: "11121418141211", L: "1010101010101F", M: "111B1515111111", N: "11111915131111", O: "0E11111111110E",
  P: "1E11111E101010", Q: "0E11111115120D", R: "1E11111E141211", S: "0F10100E01011E", T: "1F040404040404",
  U: "1111111111110E", V: "11111111110A04", W: "1111111515150A", X: "11110A040A1111", Y: "11110A04040404",
  Z: "1F01020408101F",
  0: "0E11131519110E", 1: "040C040404040E", 2: "0E11010204081F", 3: "0E11010601110E", 4: "02060A121F0202",
  5: "1F101E0101110E", 6: "0608101E11110E", 7: "1F010204080808", 8: "0E11110E11110E", 9: "0E11110F01020C",
};

const JAUNE = "#ffd05c";

export function ampoule(c, x, y, taille, allumee, teinte = JAUNE) {
  const bord = allumee ? teinte : "#4c3344";
  if (taille > 3) {
    rect(c, allumee ? melanger(teinte, "#7a3a1c", 0.45) : "#3a2438", x, y, taille, taille);
    rect(c, bord, x + 1, y, taille - 2, taille);
    rect(c, bord, x, y + 1, taille, taille - 2);
    rect(c, allumee ? "#fffbe6" : "#6a4d58", x + 1, y + 1, taille - 3, taille - 3);
  } else {
    rect(c, bord, x, y, taille, taille);
    rect(c, allumee ? "#fffbe6" : "#5d4250", x, y, taille - 1, taille - 1);
  }
}

// Écrit un mot en ampoules. pas : distance entre deux ampoules.
// teinteDe(rang) donne la couleur d'une lettre. Avec « grille », on voit aussi les ampoules éteintes.
export function ecrireEnAmpoules(c, mot, x, y, pas, { teinteDe = () => JAUNE, grille = false } = {}) {
  [...mot].forEach((lettre, rang) => {
    for (let ligne = 0; ligne < 7; ligne++) {
      const points = parseInt((LETTRES[lettre] ?? "00000000000000").slice(ligne * 2, ligne * 2 + 2), 16);
      for (let colonne = 0; colonne < 5; colonne++) {
        const allumee = (points & (16 >> colonne)) !== 0;
        if (allumee || grille) ampoule(c, x + (rang * 6 + colonne) * pas, y + ligne * pas, pas - 1, allumee, teinteDe(rang));
      }
    }
  });
}

export const largeurDuMot = (mot, pas) => (mot.length * 6 - 1) * pas - 1;

// Un cadre doré garni d'ampoules, dont une sur trois s'éteint à tour de rôle.
export function cadreAmpoules(c, x, y, l, h, tic) {
  rect(c, ENCRE, x - 1, y - 1, l + 2, h + 2);
  rect(c, OR[1], x, y, l, h);
  rect(c, OR[2], x, y, l, h - 1);
  rect(c, OR[3], x + 1, y, l - 2, 1);
  rect(c, OR[0], x + 6, y + 6, l - 12, h - 12);
  const enLargeur = Math.round((l - 6) / 7);
  const enHauteur = Math.round((h - 6) / 7);
  const tour = [];
  for (let i = 0; i < enLargeur; i++) tour.push([i / enLargeur, 0]);
  for (let i = 0; i < enHauteur; i++) tour.push([1, i / enHauteur]);
  for (let i = enLargeur; i > 0; i--) tour.push([i / enLargeur, 1]);
  for (let i = enHauteur; i > 0; i--) tour.push([0, i / enHauteur]);
  tour.forEach(([u, v], i) => ampoule(c, x + 1 + Math.round(u * (l - 6)), y + 1 + Math.round(v * (h - 6)), 4, (i + tic) % 3 !== 0));
}

// ---------- L'animation ----------

export function nouvelleToile(l, h) {
  const toile = document.createElement("canvas");
  toile.width = l;
  toile.height = h;
  return toile;
}

const SANS_MOUVEMENT = matchMedia("(prefers-reduced-motion: reduce)");
const CADENCE = 90; // millisecondes entre deux images : le rythme des vieux jeux

// Anime une toile tant qu'elle est à l'écran. « dessiner(c, largeur, hauteur, tic) » refait toute l'image.
// Renvoie une fonction qui la redessine tout de suite, à appeler quand quelque chose a changé.
// « essentiel » : l'animation sert au jeu, on la garde même si le téléphone demande moins de mouvement.
export function animer(toile, hauteurVoulue, dessiner, { essentiel = false } = {}) {
  let tic = 0;
  const image = () => {
    const l = Math.round(toile.clientWidth / ECHELLE);
    const h = hauteurVoulue();
    if (l === 0) return;
    if (toile.width !== l || toile.height !== h) {
      toile.width = l;
      toile.height = h;
      toile.style.height = `${h * ECHELLE}px`;
    }
    const c = toile.getContext("2d");
    c.clearRect(0, 0, l, h);
    dessiner(c, l, h, tic);
  };
  const minuteur = setInterval(() => {
    if (!toile.isConnected) return clearInterval(minuteur); // l'écran a changé
    if (document.hidden || (SANS_MOUVEMENT.matches && !essentiel)) return;
    tic++;
    image();
  }, CADENCE);
  new ResizeObserver(() => requestAnimationFrame(image)).observe(toile);
  return image;
}
