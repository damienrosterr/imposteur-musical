// Le débat : tous les choix de la manche, qu'on peut réécouter, et le vote secret.
// Sur chaque téléphone, le projecteur se braque sur celui qu'on s'apprête à accuser.

import { listeJoueurs, jeDiffuse, nomHote } from "./salle.js";
import { empechement, issue } from "./manche.js";
import { DUREE, FONDU, programmeDe } from "./ecoute.js";
import { voter, voixDe, cloreSiComplet } from "./vote.js";
import { sonoAllumee, suivreSono, charger, oublierSauf, jouerSon, couperSon } from "./son.js";
import { imageDe } from "./platine.js";
import { absentDepuis } from "./presence.js";
import { moi } from "./joueur.js";
import { typo, creer, enumerer, adresseSure, confirmer } from "./affichage.js";
import { portrait, peindrePortrait } from "./pixels.js";
import { nouvelleEquipe } from "./equipe.js";
import { monterProjecteur } from "./projecteur.js";

const structure = `
  <header class="entete">
    <h1>Débat</h1>
    <button class="discret" id="quitter" type="button">Quitter</button>
  </header>

  <canvas class="scene" id="scene" aria-hidden="true"></canvas>

  <section class="enquete">
    <h2>Qui est l’imposteur\u00a0?</h2>
    <p class="aide" id="aide"></p>
    <ul class="suspects" id="suspects"></ul>
    <p class="aide">Extraits fournis par iTunes.</p>
  </section>

  <section class="prets">
    <h2 id="compte"></h2>
    <ul class="equipe" id="joueurs"></ul>
  </section>

  <footer class="lancement" id="pied">
    <p id="consigne" aria-live="polite"></p>
    <button class="touche principale" id="accuser" type="button"></button>
    <button class="touche" id="changer" type="button">Changer d’avis</button>
    <button class="touche principale" id="suite" type="button"></button>
  </footer>`;

let page;
let salle;
let changerEquipe; // met à jour la liste de ceux qui ont voté
let accuse; // le numéro de celui que je m'apprête à accuser, ou null
let envoi; // vrai le temps que mon bulletin arrive à la base
let lecture; // le morceau qu'on réécoute sur ce téléphone : { id, etat }, ou null
let finLecture;

function installer(racine, actions) {
  page = Object.fromEntries([...racine.querySelectorAll("[id]")].map((element) => [element.id, element]));
  accuse = lecture = null;
  envoi = false;
  changerEquipe = nouvelleEquipe(page.joueurs);

  confirmer(page.quitter, "Quitter la salle ?", actions.quitter);
  page.accuser.addEventListener("click", () => envoyer(accuse));
  page.changer.addEventListener("click", () => envoyer(null));
  page.suite.addEventListener("click", () => issue(moi.salle, salle)?.agir());

  monterProjecteur(page.scene, () => {
    const joueurs = listeJoueurs(salle);
    return { musiciens: joueurs, cible: accuse, lampes: joueurs.filter(({ id }) => voixDe(salle, id)).length };
  });
  suivreSono(() => { if (!sonoAllumee()) taire(); }); // un appel, par exemple
}

function ranger() {
  taire();
  suivreSono(() => {});
}

function afficher(nouvelle) {
  salle = nouvelle;
  if (!salle.joueurs[accuse]?.pseudo) accuse = null; // il vient de partir
  montrerSuspects();
  montrerVotes();
  cloreSiComplet(moi.salle, salle);
}

// ---------- Les suspects ----------

// Un par joueur, dans l'ordre où l'on a entendu leurs chansons.
function montrerSuspects() {
  const jeRepasse = jeDiffuse(salle);
  const programme = programmeDe(salle);
  const contenu = [jeRepasse, ...programme.map(({ joueur }) => joueur.id)].join();
  if (page.suspects.dataset.contenu !== contenu) { // sinon rien n'a changé : on ne touche pas à la liste
    page.suspects.dataset.contenu = contenu;
    page.suspects.replaceChildren(...programme.map((morceau) => nouveauSuspect(morceau, jeRepasse)));
    if (!programme.some(({ joueur }) => joueur.id === lecture?.id) || !jeRepasse) taire();
  }
  montrerLecture();
}

function nouveauSuspect({ joueur, chanson }, jeRepasse) {
  const image = creer("img", { alt: "", src: imageDe(chanson, 200) });
  let disque = creer("div", { class: "pochette muette" }, image);
  if (jeRepasse) {
    disque = creer("button", { class: "pochette", type: "button" }, image, creer("i", { class: "icone" }));
    disque.addEventListener("click", () => reecouter(joueur.id, adresseSure(chanson.extrait)));
  }

  const tete = portrait();
  peindrePortrait(tete, joueur.couleur, false);
  const textes = creer("span", { class: "textes" },
    creer("span", { class: "nom" }, joueur.pseudo + (joueur.estMoi ? " (toi)" : "")),
    creer("span", { class: "titre" }, chanson.titre), creer("span", { class: "artiste" }, chanson.artiste));
  const choix = creer(joueur.estMoi ? "div" : "label", { class: "designer" }, textes, tete);
  if (!joueur.estMoi) { // on ne vote pas pour soi
    const bouton = creer("input", { type: "radio", name: "accuse", value: joueur.id });
    bouton.addEventListener("change", () => {
      accuse = joueur.id;
      montrerVotes();
    });
    choix.prepend(bouton);
  }

  const lien = creer("a", { class: "apple", target: "_blank", rel: "noopener", href: adresseSure(chanson.lien) }, "Écouter sur Apple Music");
  lien.hidden = !adresseSure(chanson.lien);
  return creer("li", { class: "suspect", "data-id": joueur.id, "data-titre": chanson.titre }, disque, choix, lien);
}

// ---------- Réécouter ----------

// Sur le ou les téléphones qui diffusent. L'appui sur la pochette a déjà allumé la sono, voir app.js.
async function reecouter(id, adresse) {
  if (lecture?.id === id && lecture.etat !== "panne") return taire();
  taire();
  const ici = lecture = { id, etat: "charge" };
  montrerLecture();
  oublierSauf([adresse]);
  try {
    const bobine = await charger(adresse);
    if (lecture !== ici) return; // on est passé à autre chose pendant le chargement
    jouerSon(bobine, 0, DUREE, FONDU);
    ici.etat = "joue";
    finLecture = setTimeout(taire, DUREE * 1000);
  } catch {
    ici.etat = "panne";
  }
  if (lecture === ici) montrerLecture();
}

function taire() {
  clearTimeout(finLecture);
  if (lecture) couperSon();
  lecture = null;
  montrerLecture();
}

function montrerLecture() {
  for (const suspect of page.suspects.children) {
    const etat = suspect.dataset.id === lecture?.id ? lecture.etat : "arret";
    suspect.dataset.lecture = etat;
    suspect.querySelector("button.pochette")?.setAttribute("aria-label", `${etat === "joue" ? "Arrêter" : "Réécouter"} ${suspect.dataset.titre}`);
  }
  const panne = lecture?.etat === "panne";
  page.aide.classList.toggle("alerte", panne);
  page.aide.textContent = panne ? "Cet extrait ne se charge pas. Touche encore la pochette pour réessayer."
    : jeDiffuse(salle) ? "Touche une pochette pour réécouter le morceau."
    : `Pour réécouter un morceau, demande à ${nomHote(salle)}.`;
}

// ---------- Le vote ----------

async function envoyer(choix) {
  envoi = true;
  montrerVotes();
  try {
    await voter(moi.salle, salle, choix);
    accuse = null; // mon écran ne montre plus qui j'accuse : les voisins regardent
  } finally {
    envoi = false;
    if (page.accuser.isConnected) montrerVotes();
  }
}

function montrerVotes() {
  const joueurs = listeJoueurs(salle);
  const jeCommande = salle.hote === moi.id;
  const attendus = joueurs.filter(({ id }) => !voixDe(salle, id));
  const jaiVote = !attendus.some((joueur) => joueur.estMoi);
  const souci = empechement(salle);

  page.compte.textContent = typo(`Votes : ${joueurs.length - attendus.length} sur ${joueurs.length}`);
  changerEquipe(joueurs, jeCommande, (joueur) => {
    const aVote = !attendus.includes(joueur);
    const absent = !joueur.estMoi && absentDepuis(joueur.id, 3);
    return { note: aVote ? "A voté" : absent ? "Absent" : joueurs.length > 4 ? "…" : "Réfléchit…", allume: aVote };
  });

  for (const bouton of page.suspects.querySelectorAll("input")) {
    bouton.checked = bouton.value === accuse;
    bouton.disabled = jaiVote || envoi || souci !== "";
  }
  page.accuser.hidden = jaiVote || !accuse || souci !== "";
  page.accuser.disabled = envoi;
  if (accuse) page.accuser.textContent = `Accuser ${salle.joueurs[accuse].pseudo}`;
  page.changer.hidden = !jaiVote || souci !== "" || attendus.length === 0;
  page.changer.disabled = envoi;
  page.suite.hidden = !jeCommande || souci === "";
  page.suite.textContent = issue(moi.salle, salle)?.texte ?? "";

  const phrase = typo(souci || consigne(jaiVote, attendus, jeCommande));
  if (page.consigne.textContent !== phrase) page.consigne.textContent = phrase;
  page.consigne.hidden = phrase === "";
}

function consigne(jaiVote, attendus, jeCommande) {
  if (!jaiVote) {
    if (accuse) return "";
    const perdu = salle.manche.vote.bulletins?.[moi.id];
    return perdu ? "Le joueur que tu accusais est parti : vote à nouveau." : "Débattez ensemble, puis touche le joueur que tu accuses.";
  }
  if (attendus.length === 0) return "Tout le monde a voté !";
  const coupes = attendus.filter((joueur) => absentDepuis(joueur.id, 3));
  if (jeCommande && coupes.length > 0) {
    return `Téléphone coupé : ${enumerer(coupes)}. Attends un peu, ou touche la croix pour continuer sans.`;
  }
  return `Ton vote est dans l’urne. On attend ${enumerer(attendus)}.`;
}

export const debat = { nom: "debat", structure, installer, afficher, ranger };
