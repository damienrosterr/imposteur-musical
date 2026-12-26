// La scène du vote : tous les musiciens en ligne et, quand la salle s'éteint, un projecteur braqué sur l'un d'eux.
// Elle sert au débat (celui qu'on accuse) puis au verdict (l'accusé, et l'imposteur).

import { LARGEUR, HAUTEUR, ENCRE, rect, musicien, ampoule, animer } from "./pixels.js";
import { RAMPE, fond, rideau, rampe, ombre, estrade } from "./scene.js";

const COULISSE = 18; // ce que le rideau ouvert cache de chaque côté

// « moment() » est appelée à chaque image. Elle renvoie :
//   musiciens   ceux à montrer : { id, couleur, recus }. « recus » : autant d'ampoules au-dessus de sa tête
//   cible       le numéro de celui qui est dans la lumière, ou null pour laisser la salle allumée
//   cherche     vrai pour que le projecteur passe de l'un à l'autre
//   lampes      combien d'ampoules de la rampe sont allumées, une par musicien
export function monterProjecteur(toile, moment) {
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let rayon = null; // où tombe le projecteur en ce moment : { x, y }

  animer(toile, () => (moment().musiciens.length > 5 ? 126 : 100), (c, l, h, tic) => {
    const { musiciens, cible, cherche, lampes } = moment();
    const places = placer(musiciens, l, h);
    const balade = calme ? l / 2 : l / 2 + Math.sin(tic / 5) * (l / 2 - COULISSE - LARGEUR / 2);
    const vise = cherche ? auPlusPres(places, balade) : places.find(({ id }) => id === cible);

    c.drawImage(fond(l, h), 0, 0);
    if (vise) {
      c.globalAlpha = 0.6;
      rect(c, "#0b0a20", 0, 0, l, h);
      c.globalAlpha = 1;
    }
    if (musiciens.length > 5) estrade(c, l, h);
    for (const { id, couleur, x, y } of places) { // le dernier rang d'abord
      const danse = !calme && !vise && (Math.floor(tic / 4) + couleur) % 2;
      ombre(c, x, y);
      c.drawImage(musicien(couleur, danse ? 1 : 0, Boolean(vise) && id !== vise.id), x, y);
    }

    if (vise) {
      const but = { x: cherche ? balade : vise.x + LARGEUR / 2, y: vise.y + HAUTEUR };
      rayon ??= { x: l / 2, y: but.y };
      const pas = calme || cherche ? 1 : 0.35;
      rayon = { x: rayon.x + (but.x - rayon.x) * pas, y: rayon.y + (but.y - rayon.y) * pas };
      faisceau(c, l, rayon);
    } else rayon = null;

    for (const { recus = 0, x, y } of places) voix(c, x + LARGEUR / 2, y - 2, recus);
    rideau(c, l, h, 1);
    rampe(c, l, h, (i) => i < lampes, Math.max(2, musiciens.length));
  }, { essentiel: true });
}

// Une ligne jusqu'à 5 musiciens, deux au-delà, comme au salon.
function placer(musiciens, l, h) {
  const devant = musiciens.length > 5 ? Math.ceil(musiciens.length / 2) : musiciens.length;
  const ligne = (liste, y) => {
    const pas = Math.min(33, (l - 2 * COULISSE) / Math.max(1, liste.length));
    return liste.map((un, i) => ({ ...un, y, x: Math.round(l / 2 + (i - (liste.length - 1) / 2) * pas - LARGEUR / 2) }));
  };
  const sol = h - RAMPE - HAUTEUR;
  return [...ligne(musiciens.slice(devant), sol - 27), ...ligne(musiciens.slice(0, devant), sol - (musiciens.length > 5 ? 2 : 5))];
}

const auPlusPres = (places, x) => places.reduce((a, b) => (
  Math.abs(b.x + LARGEUR / 2 - x) < Math.abs(a.x + LARGEUR / 2 - x) ? b : a
));

// Le rayon part du plafond et s'arrête aux pieds : ligne par ligne, pour garder des bords nets.
function faisceau(c, l, { x, y }) {
  c.save();
  c.globalCompositeOperation = "screen";
  c.globalAlpha = 0.3;
  for (let i = 0; i < y - 2; i++) {
    const u = i / y;
    const largeur = Math.round(8 + 28 * u);
    rect(c, "#ffe9b0", l / 2 + (x - l / 2) * u - largeur / 2, i, largeur, 1);
  }
  [[-2, 34], [-1, 38], [0, 40], [1, 38], [2, 34]].forEach(([dy, largeur]) => rect(c, "#ffe9b0", x - largeur / 2, y + dy, largeur, 1));
  c.restore();
}

// Une ampoule par vote reçu, par rangées de cinq.
function voix(c, x, y, nombre) {
  for (let i = 0; i < nombre; i++) {
    const rangee = Math.floor(i / 5);
    const surLaRangee = Math.min(5, nombre - rangee * 5);
    const ici = Math.round(x + (i % 5) * 5 - (surLaRangee * 5 - 1) / 2);
    rect(c, ENCRE, ici - 1, y - 5 - rangee * 5, 6, 6);
    ampoule(c, ici, y - 4 - rangee * 5, 4, true);
  }
}
