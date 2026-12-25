// La platine, en bas de l'écran : on y pose une chanson du bac pour l'écouter tout bas, puis la valider.

import { pochette } from "./itunes.js";
import { jouer, arreter, suivreExtrait } from "./extrait.js";
import { typo, adresseSure } from "./affichage.js";
import { animer, ampoule } from "./pixels.js";

// Une chanson écrite dans un coin de la page. Les textes sont remplis par « ecrireFiche ».
export const fiche = `
  <p class="titre"></p>
  <p class="artiste"></p>
  <a class="apple" target="_blank" rel="noopener">Écouter sur Apple Music</a>`;

export function ecrireFiche(zone, chanson, cote) {
  zone.querySelector("img").src = imageDe(chanson, cote);
  zone.querySelector(".titre").textContent = chanson.titre;
  zone.querySelector(".artiste").textContent = chanson.artiste;
  const lien = zone.querySelector(".apple");
  lien.href = adresseSure(chanson.lien);
  lien.hidden = !adresseSure(chanson.lien);
}

export function imageDe(chanson, cote) {
  return adresseSure(pochette(chanson, cote));
}

const structure = `
  <section class="platine" id="platine" aria-label="Extrait" hidden>
    <canvas id="rampe" aria-hidden="true"></canvas>
    <div class="posee">
      <button class="pochette" id="lire" type="button"><img alt=""><i class="icone"></i></button>
      <div class="fiche">${fiche}</div>
    </div>
    <p class="alerte" id="refus" role="alert"></p>
    <button class="touche principale" id="valider" type="button">Valider cette chanson</button>
  </section>`;

let page;
let posee = null; // la chanson sur la platine
let etat = "arret"; // ce que fait l'extrait, voir extrait.js
let part = 0; // ce qui en est déjà joué, de 0 à 1
let allumerRampe;
let prevenir; // appelée quand la chanson posée ou son état change

// « suivre(numero, etat) » permet au bac à disques de marquer la chanson posée. « enregistrer(chanson) » la
// valide, et répond false si un autre joueur l'a déjà prise.
function installer(racine, { suivre, enregistrer }) {
  page = Object.fromEntries([...racine.querySelectorAll(".platine, .platine [id]")].map((element) => [element.id, element]));
  prevenir = suivre;
  posee = null;
  page.lire.addEventListener("click", () => poser(posee));
  page.valider.addEventListener("click", () => valider(enregistrer));

  // La rampe s'allume au fil de l'extrait.
  allumerRampe = animer(page.rampe, () => 8, (c, l) => {
    const nombre = Math.floor(l / 9);
    for (let i = 0; i < nombre; i++) ampoule(c, Math.round(((i + 0.5) * l) / nombre) - 2, 2, 4, i < Math.round(part * nombre));
  });
  const { platine: zone } = page;
  suivreExtrait((nouvelEtat, nouvellePart) => {
    if (!zone.isConnected) return arreter(); // on a quitté la loge pendant l'écoute
    [etat, part] = [nouvelEtat, nouvellePart];
    if (etat === "panne") page.refus.textContent = "Cet extrait ne se lance pas. Essaie une autre chanson.";
    montrer();
  });
}

// Pose une chanson et la joue. Si elle est déjà sur la platine, l'arrête ou la relance.
function poser(chanson) {
  page.refus.textContent = "";
  if (chanson.numero !== posee?.numero) {
    posee = chanson;
    part = 0;
    ecrireFiche(page.platine, chanson, 200);
    page.platine.hidden = false;
  } else if (etat === "joue" || etat === "charge") {
    return arreter();
  }
  jouer(adresseSure(chanson.extrait));
}

function retirer() {
  posee = null;
  page.platine.hidden = true;
  arreter();
  montrer();
}

function montrer() {
  page.lire.dataset.lecture = etat;
  page.lire.setAttribute("aria-label", etat === "joue" ? "Arrêter l’extrait" : "Écouter l’extrait");
  allumerRampe();
  prevenir(posee?.numero, etat);
}

async function valider(enregistrer) {
  const chanson = posee;
  page.valider.disabled = true;
  page.valider.textContent = "Un instant…";
  page.refus.textContent = "";
  let souci = "";
  try {
    if (!(await enregistrer(chanson))) souci = "Ce morceau est déjà pris. Choisis-en un autre.";
  } catch (erreur) {
    souci = `Ça n’a pas marché (${erreur.message}). Réessaie.`;
  }
  page.valider.disabled = false;
  page.valider.textContent = "Valider cette chanson";
  if (posee === chanson) page.refus.textContent = typo(souci);
}

export const platine = { structure, installer, poser, retirer, montrer, occupee: () => posee !== null };
