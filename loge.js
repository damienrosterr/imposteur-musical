// La loge : chacun est seul devant son miroir embué, et le frotte pour lire son thème secret.
// La buée revient toute seule, pour que les voisins n'aient pas le temps de lire.
// En dessous, on choisit sa chanson (recherche.js) et on voit qui est prêt.

import {
  HAUTEUR, NUIT, OR, BOIS, ENCRE, rect, tramer, grain, musicien, cadreAmpoules, nouvelleToile, animer,
} from "./pixels.js";
import { listeJoueurs, nomHote, MINIMUM } from "./salle.js";
import { monTheme, noterTheme, empechement, nouvelleManche, revenirAuSalon } from "./manche.js";
import { chansonDe } from "./chansons.js";
import { lancerEcoute } from "./ecoute.js";
import { absentDepuis } from "./presence.js";
import { moi } from "./joueur.js";
import { typo, enumerer, confirmer } from "./affichage.js";
import { nouvelleEquipe } from "./equipe.js";
import { recherche } from "./recherche.js";
import { platine } from "./platine.js";

const structure = `
  <header class="entete">
    <h1 id="numero"></h1>
    <button class="discret" id="quitter" type="button">Quitter</button>
  </header>

  <div class="cote-miroir">
    <div class="loge">
      <canvas id="decor" aria-hidden="true"></canvas>
      <div class="glace">
        <div class="ecrit" id="ecrit">
          <p id="intitule"></p>
          <p id="theme"></p>
        </div>
        <canvas id="buee" aria-hidden="true"></canvas>
      </div>
    </div>
    <button class="touche" id="essuyer" type="button">Tout essuyer d’un coup</button>
    <div class="dialogue">
      <p>Frotte la buée avec ton doigt pour lire ton thème secret, puis choisis une chanson qui lui va.</p>
      <p id="soupcon"></p>
    </div>
  </div>

  <div class="cote-chanson">
    ${recherche.structure}
    <section class="prets">
      <h2 id="compte"></h2>
      <ul class="equipe" id="joueurs"></ul>
    </section>
    <footer class="lancement" id="pied">
      <p id="consigne" aria-live="polite"></p>
      <button class="touche principale" id="ecouter" type="button">Lancer l’écoute</button>
      <button class="touche principale" id="suivante" type="button">Manche suivante</button>
      <button class="touche" id="retour" type="button">Revenir au salon</button>
    </footer>
  </div>
  ${platine.structure}`;

let page;
let salle;
let essuyer; // essuie tout le miroir d'un coup
let embuer; // remet toute la buée
let changerEquipe; // met à jour la liste de ceux qui sont prêts
let derniereManche = 0; // heure à laquelle la manche affichée est arrivée

function installer(racine, actions) {
  page = Object.fromEntries([...racine.querySelectorAll("[id]")].map((element) => [element.id, element]));
  page.theme.dataset.manche = "";
  poserDecor(page.decor);
  ({ essuyer, embuer } = poserBuee(page.buee));
  changerEquipe = nouvelleEquipe(page.joueurs);
  recherche.installer(racine);

  confirmer(page.quitter, "Quitter la salle ?", actions.quitter);
  page.essuyer.addEventListener("click", () => essuyer());
  page.ecouter.addEventListener("click", () => lancerEcoute(moi.salle, salle));
  page.suivante.addEventListener("click", () => {
    if (Date.now() - derniereManche > 800) nouvelleManche(moi.salle, salle); // un double appui ne saute pas une manche
  });
  confirmer(page.retour, "Arrêter la manche ?", () => revenirAuSalon(moi.salle));
}

function afficher(nouvelle) {
  salle = nouvelle;
  const { manche, reglages } = salle;
  const jeCommande = salle.hote === moi.id;
  const { annonce, texte } = monTheme(salle);

  page.numero.textContent = `Manche ${manche.numero} sur ${Math.max(reglages.manches, manche.numero)}`;
  if (page.theme.dataset.manche !== texte + manche.numero) { // une nouvelle manche : miroir de nouveau embué
    page.theme.dataset.manche = texte + manche.numero;
    page.intitule.textContent = typo(annonce ? "Tu es l’imposteur ! Ton indice :" : "Ton thème secret :");
    page.theme.textContent = typo(texte[0].toUpperCase() + texte.slice(1));
    derniereManche = Date.now();
    embuer();
    scrollTo(0, 0); // on était en bas, à voir qui était prêt : retour au miroir
    noterTheme(manche.vrai);
  }
  page.soupcon.textContent = typo(manche.mode === "annonce"
    ? "L’un de vous est l’imposteur, et il le sait."
    : "L’un de vous a reçu un autre thème sans le savoir. C’est peut-être toi…");

  recherche.afficher(salle);
  afficherPrets(jeCommande);
}

// ---------- Qui est prêt, et la suite ----------

// Les autres voient seulement « Prêt », jamais la chanson.
function afficherPrets(jeCommande) {
  const joueurs = listeJoueurs(salle);
  const attendus = joueurs.filter((joueur) => !chansonDe(salle, joueur.id));
  page.compte.textContent = typo(`Prêts : ${joueurs.length - attendus.length} sur ${joueurs.length}`);
  changerEquipe(joueurs, jeCommande, (joueur) => {
    const pret = Boolean(chansonDe(salle, joueur.id));
    const absent = !joueur.estMoi && absentDepuis(joueur.id, 3);
    const attente = joueurs.length > 4 ? "…" : "Cherche…"; // sur deux colonnes, la place manque
    return { note: pret ? "Prêt" : absent ? "Absent" : attente, allume: pret };
  });

  const souci = empechement(salle);
  const assez = joueurs.length >= MINIMUM;
  page.consigne.textContent = typo(souci || consigne(joueurs, attendus, jeCommande));
  page.consigne.hidden = page.consigne.textContent === "";
  page.ecouter.hidden = !jeCommande || souci !== "" || attendus.length > 0;
  page.suivante.hidden = !jeCommande || souci === "" || !assez; // l'imposteur est parti : on rejoue une manche
  page.retour.hidden = !jeCommande;
  page.retour.classList.toggle("principale", !assez); // la seule chose qui reste à faire
  page.pied.hidden = !jeCommande && page.consigne.hidden;
}

function consigne(joueurs, attendus, jeCommande) {
  if (attendus.length === 0) {
    if (!jeCommande) return `Tout le monde est prêt ! ${nomHote(salle)} va lancer l’écoute.`;
    // On vient de choisir sa chanson tout bas, ou dans ses écouteurs.
    const rappel = salle.reglages.diffusion === "hote" ? " C’est ton téléphone qui joue : débranche tes écouteurs et monte le son." : "";
    return `Tout le monde est prêt !${rappel}`;
  }

  const coupes = attendus.filter((joueur) => !joueur.estMoi && absentDepuis(joueur.id, 3));
  if (jeCommande && coupes.length > 0) {
    return `Téléphone coupé : ${enumerer(coupes)}. Attends un peu, ou touche la croix pour continuer sans.`;
  }
  if (attendus.every((joueur) => joueur.estMoi)) return "On n’attend plus que toi.";
  return attendus.some((joueur) => joueur.estMoi) ? "" : `On attend ${enumerer(attendus)}.`;
}

// ---------- Le décor : papier peint, miroir à ampoules, table de maquillage ----------

const HAUTEUR_LOGE = 178;
const MIROIR = { marge: 8, haut: 4, hauteur: 128 };
const TABLE = 149;

function poserDecor(toile) {
  const numero = () => salle?.joueurs[moi.id]?.couleur ?? 0;
  let fond = null;
  animer(toile, () => HAUTEUR_LOGE, (c, l, h, tic) => {
    if (fond?.width !== l) {
      fond = nouvelleToile(l, h);
      peindreFond(fond.getContext("2d"), l, h);
    }
    c.drawImage(fond, 0, 0);
    cadreAmpoules(c, MIROIR.marge, MIROIR.haut, l - 2 * MIROIR.marge, MIROIR.hauteur, -1);
    bouquet(c, l - 31, TABLE - 19);
    // Mon musicien, au pied du miroir.
    c.drawImage(musicien(numero(), Math.floor(tic / 6) % 2), 14, h - HAUTEUR - 2);
  });
}

function peindreFond(c, l, h) {
  tramer(c, 0, 0, l, TABLE, NUIT, (x, y) => (Math.floor(x / 9) % 2 ? 1 : 0.72) + 0.5 * Math.max(0, 1 - Math.hypot((x - l / 2) / 110, (y - 66) / 80)));
  tramer(c, 0, TABLE, l, 6, BOIS, (x, y) => 3.4 - (y - TABLE) * 0.3);
  rect(c, BOIS[4], 0, TABLE, l, 1);
  rect(c, BOIS[0], 0, TABLE + 6, l, 1);
  tramer(c, 0, TABLE + 7, l, h - TABLE - 7, BOIS, (x, y) => 1.5 - (y - TABLE) / 40);
  for (const x of [Math.round(l * 0.42), Math.round(l * 0.72)]) { // deux tiroirs
    rect(c, BOIS[0], x - 22, TABLE + 11, 44, 13);
    rect(c, BOIS[1], x - 21, TABLE + 12, 42, 11);
    rect(c, BOIS[2], x - 21, TABLE + 12, 42, 1);
    rect(c, OR[2], x - 3, TABLE + 16, 6, 2);
    rect(c, OR[1], x - 3, TABLE + 18, 6, 1);
  }
  // Un tube de rouge à lèvres : celui qui a servi à écrire sur le miroir.
  rect(c, ENCRE, l - 53, TABLE - 9, 6, 10);
  rect(c, OR[2], l - 52, TABLE - 4, 4, 4);
  rect(c, OR[3], l - 52, TABLE - 4, 1, 4);
  rect(c, "#ff7d8f", l - 52, TABLE - 8, 4, 4);
  rect(c, "#ffc2c6", l - 52, TABLE - 8, 1, 3);
}

const BOUQUET = [
  "......ooo...ooo.....",
  ".....orrRo.orrRo....",
  "..ooooRrroorRrroooo.",
  ".orrRorrro.orrrorrRo",
  ".oRrroooogogoooRrrro",
  ".orrro.ogGoGgo.orrro",
  "..ooogoogGgGooogooo.",
  "....ogGgGgGgGgo.....",
  ".....oogGgGgoo......",
  "......obbBboo.......",
  "......obBBbbo.......",
  "......obBbbbo.......",
  ".....obBBbbbbo......",
  ".....obBbbbbbo......",
  ".....obBbbbbbo......",
  ".....obbbbbbdo......",
  "......obbbbdo.......",
  "......obbbbdo.......",
  "......odddddo.......",
  ".......ooooo........",
];
function bouquet(c, x0, y0) {
  const couleurs = { o: ENCRE, r: "#d8405c", R: "#ff9aa0", g: "#2f7a5a", G: "#63b87a", b: "#4d8fae", B: "#b9e2ea", d: "#2c5a78" };
  BOUQUET.forEach((ligne, y) => [...ligne].forEach((lettre, x) => { if (lettre !== ".") rect(c, couleurs[lettre], x0 + x, y0 + y, 1, 1); }));
}

// ---------- La buée ----------

const RAYON = 13; // la largeur du doigt, en pixels du jeu
const REPIT = 2600; // durée avant que la buée revienne, en millisecondes
const TONS = ["#7ea5a8", "#93b8b7", "#a9c9c4", "#c3dcd4"].map((couleur) => [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16)));
const PERLE = [226, 241, 232]; // le bord brillant de la zone essuyée

const MAIN = [
  "....oo......",
  "...ovvo.....",
  "...ovvo.....",
  "...ovvooo...",
  "...ovvovvoo.",
  "...ovvovvovo",
  ".ooovvvvvvvo",
  "ovvovvvvvvvo",
  "ovvvvvvvvvvo",
  ".ovvvvvvvvvo",
  "..ovvvvvvvo.",
  "..ovvvvvvvo.",
  "...ovvvvvo..",
  "...ooooooo..",
];

function poserBuee(toile) {
  let claire = null; // pour chaque point : l'heure à laquelle la buée le recouvrira
  let texture;
  let gouttes = [];
  let dernier = null; // dernière position du doigt
  let touche = false; // tant qu'on n'a jamais frotté, une main montre le geste

  const image = animer(toile, () => MIROIR.hauteur - 12, (c, l, h, tic) => {
    preparer(l, h);
    const maintenant = Date.now();
    const points = c.createImageData(l, h);
    const net = (x, y) => y >= 0 && claire[y * l + x] > maintenant;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < l; x++) {
        if (net(x, y)) continue;
        points.data.set(net(x, y - 1) ? PERLE : TONS[texture[y * l + x]], (y * l + x) * 4);
        points.data[(y * l + x) * 4 + 3] = 255;
      }
    }
    c.putImageData(points, 0, 0);
    couler(l, h, maintenant);
    if (!touche) montrerLeGeste(c, l, h, tic);
  }, { essentiel: true });

  function preparer(l, h) {
    if (claire?.length === l * h) return;
    claire = new Float64Array(l * h);
    texture = Uint8Array.from({ length: l * h }, (_, i) => {
      const [x, y] = [i % l, Math.floor(i / l)];
      const reflet = (x + y * 0.7) % 74 < 11 || Math.abs(((x + y * 0.7) % 74) - 17) < 2 ? 0.9 : 0;
      const voile = 1.1 + 0.45 * Math.sin(x / 17 + y / 29) + 0.35 * Math.sin(y / 11 - x / 41) + reflet;
      return Math.min(3, Math.floor(voile) + (voile % 1 > grain(x, y) ? 1 : 0));
    });
  }

  function effacer(cx, cy) {
    const [l, h] = [toile.width, toile.height];
    const fin = Date.now() + REPIT;
    for (let y = Math.max(0, Math.floor(cy - RAYON)); y <= Math.min(h - 1, cy + RAYON); y++) {
      for (let x = Math.max(0, Math.floor(cx - RAYON)); x <= Math.min(l - 1, cx + RAYON); x++) {
        // La buée revient point par point, dans l'ordre de la trame.
        if (Math.hypot(x - cx, y - cy) <= RAYON) claire[y * l + x] = fin + grain(x, y) * 900;
      }
    }
  }

  // Quelques gouttes dégoulinent sous la trace du doigt.
  function couler(l, h, maintenant) {
    gouttes = gouttes.filter((goutte) => goutte.fin > maintenant && goutte.y < h - 1);
    for (const goutte of gouttes) {
      goutte.y += 1;
      if (goutte.y >= 0) claire[goutte.y * l + goutte.x] = maintenant + REPIT / 2;
    }
  }

  function montrerLeGeste(c, l, h, tic) {
    const x = Math.round(l / 2 - 6 + 30 * Math.sin(tic / 5));
    const y = Math.round(h / 2 - 4 + 5 * Math.sin(tic / 2.5));
    MAIN.forEach((ligne, dy) => [...ligne].forEach((lettre, dx) => { if (lettre !== ".") rect(c, lettre === "o" ? ENCRE : "#fbf6e6", x + dx, y + dy, 1, 1); }));
  }

  function position(e) {
    const cadre = toile.getBoundingClientRect();
    return [((e.clientX - cadre.left) / cadre.width) * toile.width, ((e.clientY - cadre.top) / cadre.height) * toile.height];
  }

  function frotter(e) {
    const [x, y] = position(e);
    const [x0, y0] = dernier ?? [x, y];
    const pas = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 4)); // un geste rapide ne laisse pas de trous
    for (let i = 1; i <= pas; i++) effacer(x0 + ((x - x0) * i) / pas, y0 + ((y - y0) * i) / pas);
    dernier = [x, y];
    image();
  }

  toile.addEventListener("pointerdown", (e) => {
    toile.setPointerCapture(e.pointerId);
    touche = true;
    dernier = null;
    frotter(e);
  });
  toile.addEventListener("pointermove", (e) => {
    if (dernier) frotter(e);
  });
  const lacher = () => {
    if (!dernier) return;
    const [x, y] = dernier.map(Math.round);
    gouttes.push(...[-7, 3].map((d) => ({ x: Math.max(0, Math.min(toile.width - 1, x + d)), y: y + RAYON - 3, fin: Date.now() + 1300 + d * 40 })));
    dernier = null;
  };
  toile.addEventListener("pointerup", lacher);
  toile.addEventListener("pointercancel", lacher);

  return {
    essuyer() {
      touche = true;
      const colonnes = Math.ceil(toile.width / 12);
      for (let i = 0; i <= colonnes; i++) {
        setTimeout(() => {
          for (let y = 0; y < toile.height; y += 12) effacer(i * 12, y);
          image();
        }, i * 18);
      }
    },
    embuer() {
      claire?.fill(0);
      gouttes = [];
      image();
    },
  };
}

export const loge = { nom: "loge", structure, installer, afficher };
