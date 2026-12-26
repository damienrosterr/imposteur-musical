// Le concert : les chansons passent l'une après l'autre sur la scène, 15 secondes chacune.
// L'hôte mène la danse. Son téléphone charge l'extrait, donne le départ à tous les autres et joue la musique.
// Avec le réglage « Chacun son téléphone », ils la jouent tous en même temps.

import { listeJoueurs, jeDiffuse, nomHote, MINIMUM } from "./salle.js";
import { empechement, imposteurParti, nouvelleManche, revenirAuSalon } from "./manche.js";
import { DUREE, FONDU, morceauEnCours, secondesPassees, donnerDepart, passerA } from "./ecoute.js";
import { sonoAllumee, allumerSono, suivreSono, charger, oublierSauf, jouerSon, couperSon } from "./son.js";
import { fiche, ecrireFiche, imageDe } from "./platine.js";
import { garderAllume } from "./veille.js";
import { moi } from "./joueur.js";
import { typo, adresseSure, confirmer } from "./affichage.js";
import { monterScene } from "./vedette.js";

const structure = `
  <header class="entete">
    <h1 id="numero"></h1>
    <button class="discret" id="quitter" type="button">Quitter</button>
  </header>

  <div class="plateau">
    <canvas id="arriere" aria-hidden="true"></canvas>
    <img id="pochette" alt="">
    <canvas id="avant" role="timer"></canvas>
  </div>

  <div class="cartel" id="cartel">
    <h2 id="qui"></h2>
    <div class="fiche">${fiche}</div>
    <p class="aide">Extrait fourni par iTunes.</p>
  </div>

  <footer class="lancement" id="pied">
    <p id="consigne" aria-live="polite"></p>
    <div class="commandes" id="commandes">
      <button class="touche principale" id="activer" type="button">Activer le son</button>
      <button class="touche" id="reecouter" type="button"></button>
      <button class="touche" id="suite" type="button"></button>
    </div>
  </footer>`;

let racine;
let page;
let salle;
let morceau; // le morceau à l'affiche, voir ecoute.js
let arrivee; // l'heure à laquelle il est arrivé sur ce téléphone
let pose; // le rang de celui qui est derrière le rideau
let decouvert; // le rang du dernier que le rideau a montré
let sonne; // ce que la sono de ce téléphone est en train de faire, voir faireSonner
let panne; // vrai si elle n'arrive pas à charger l'extrait

function installer(zone, actions) {
  racine = zone;
  page = Object.fromEntries([...racine.querySelectorAll("[id]")].map((element) => [element.id, element]));
  morceau = pose = decouvert = sonne = null;
  panne = false;

  confirmer(page.quitter, "Quitter la salle ?", actions.quitter);
  page.activer.addEventListener("click", allumerSono);
  page.reecouter.addEventListener("click", () => {
    if (panne) reprendreLeSon();
    else donnerDepart(moi.salle, salle, morceau);
  });
  page.suite.addEventListener("click", () => {
    if (Date.now() - arrivee > 800) suite().agir(); // un double appui ne saute pas un morceau
  });

  monterScene(page, moment, changerDeDisque);
  suivreSono(reprendreLeSon);
  garderAllume(true);
}

function ranger() {
  sonne = null;
  couperSon();
  suivreSono(() => {});
  garderAllume(false);
}

function afficher(nouvelle) {
  salle = nouvelle;
  const ancien = morceau?.rang;
  morceau = morceauEnCours(salle);
  if (morceau.rang !== ancien) arrivee = Date.now();
  page.numero.textContent = `Morceau ${morceau.numero} sur ${morceau.total}`;
  montrerCommandes();
  faireSonner();
}

// ---------- Le son ----------

// Met la sono de ce téléphone au même point que la salle. Sur celui de l'hôte, c'est aussi ce qui donne le départ :
// la musique ne commence que lorsqu'il a fini de charger l'extrait.
async function faireSonner() {
  if (!jeDiffuse(salle) || !sonoAllumee()) {
    sonne = null;
    return couperSon();
  }
  const aLancer = !morceau.depart && salle.hote === moi.id;
  const but = [morceau.rang, morceau.depart, aLancer].join(); // si c'est déjà ce qu'elle fait, on la laisse tranquille
  if (but === sonne) return;
  sonne = but;
  panne = false;
  couperSon();

  const [adresse, prochaine] = [morceau, morceau.suivant].map((m) => adresseSure(m?.chanson.extrait));
  oublierSauf([adresse, prochaine]);
  let bobine;
  try {
    bobine = await charger(adresse);
  } catch {
    panne = sonne === but;
    return montrerCommandes();
  }
  if (sonne !== but) return; // on est passé à autre chose pendant le chargement

  const passees = secondesPassees(morceau);
  if (aLancer) donnerDepart(moi.salle, salle, morceau);
  else if (morceau.depart && passees < DUREE) jouerSon(bobine, passees, DUREE, FONDU);
  preparer(morceau.suivant, prochaine);
}

// Charge d'avance le morceau suivant, pour enchaîner sans attendre.
function preparer(suivant, adresse) {
  if (!suivant) return;
  charger(adresse).catch(() => {}); // on réessaiera le moment venu
  new Image().src = imageDe(suivant.chanson, 600);
}

// La sono vient de s'allumer, de se couper, ou l'on veut réessayer : on repart du point où en est la salle.
function reprendreLeSon() {
  sonne = null;
  faireSonner();
  montrerCommandes();
}

// ---------- Ce que montre la scène ----------

// Appelée à chaque image, une dizaine de fois par seconde.
function moment() {
  const secondes = secondesPassees(morceau);
  if (secondes > -0.5) decouvert = morceau.rang; // le rideau commence à s'ouvrir juste avant la première note
  const ouvert = decouvert === morceau.rang;
  const reste = ouvert ? Math.max(0, Math.min(DUREE, Math.ceil(DUREE - secondes))) : null;
  page.cartel.classList.toggle("voile", !ouvert || pose !== morceau.rang);
  const etape = [ouvert, reste === 0].join();
  if (page.pied.dataset.etape !== etape) montrerCommandes(etape);
  if (page.avant.dataset.reste !== String(reste)) {
    page.avant.dataset.reste = reste;
    page.avant.setAttribute("aria-label", reste === null ? "En attente" : `Encore ${reste} seconde${reste > 1 ? "s" : ""}`);
  }
  return { cle: morceau.rang, couleur: morceau.joueur.couleur, ouvert, joue: secondes >= 0 && secondes < DUREE, reste };
}

// Le rideau est fermé : on change la pochette et le nom derrière lui.
function changerDeDisque() {
  const { joueur, chanson, rang } = morceau;
  pose = rang;
  page.pochette.hidden = true; // sinon l'ancienne reste en vue tant que la nouvelle n'est pas arrivée
  page.pochette.onload = () => { page.pochette.hidden = false; };
  ecrireFiche(racine, chanson, 600);
  page.qui.textContent = joueur.estMoi ? "Tu as choisi" : `${joueur.pseudo} a choisi`;
}

// ---------- Les touches et la consigne ----------

function montrerCommandes(etape = page.pied.dataset.etape) {
  page.pied.dataset.etape = etape;
  const jeCommande = salle.hote === moi.id;
  const souci = empechement(salle);
  const muet = !souci && jeDiffuse(salle) && !sonoAllumee();
  const fini = secondesPassees(morceau) >= DUREE;

  const phrase = typo(souci || consigne(jeCommande, muet, fini));
  if (page.consigne.textContent !== phrase) page.consigne.textContent = phrase;
  page.consigne.hidden = phrase === "";
  page.commandes.hidden = !jeCommande && !muet;
  page.activer.hidden = !muet;
  page.reecouter.hidden = !jeCommande || muet || souci !== "";
  page.reecouter.disabled = !morceau.depart && !panne;
  page.reecouter.textContent = panne ? "Réessayer" : "Réécouter";
  page.suite.hidden = !jeCommande;
  page.suite.textContent = suite().texte;
  page.suite.classList.toggle("principale", !muet); // un seul bouton rouge par écran
  page.suite.disabled = !souci && !muet && !panne && !morceau.suivant && !fini; // on écoute le dernier jusqu'au bout
  page.pied.hidden = !jeCommande && !muet && page.consigne.hidden;
}

function consigne(jeCommande, muet, fini) {
  if (muet) return "Le son de ton téléphone est coupé.";
  if (panne) return `Cet extrait ne se charge pas.${jeCommande ? " Réessaie, ou passe à la suite." : ""}`;
  if (decouvert !== morceau.rang) return "On change de disque…";
  if (!fini) return jeDiffuse(salle) ? "" : `C’est ${nomHote(salle)} qui passe la musique.`;
  if (!morceau.suivant) return "C’était le dernier ! Débattez, puis votez à main levée.";
  return jeCommande ? "" : `${nomHote(salle)} va lancer la suite.`;
}

// La touche rouge de l'hôte : ce qui est écrit dessus, et ce qu'elle fait.
function suite() {
  const salon = { texte: "Revenir au salon", agir: () => revenirAuSalon(moi.salle) };
  const relance = { texte: "Manche suivante", agir: () => nouvelleManche(moi.salle, salle) };
  if (listeJoueurs(salle).length < MINIMUM) return salon;
  if (imposteurParti(salle)) return relance;
  if (morceau.suivant) return { texte: "Suivant", agir: () => passerA(moi.salle, salle, morceau.suivant) };
  return salle.manche.numero < salle.reglages.manches ? relance : salon; // provisoire : ici viendra le vote (étape 6)
}

export const concert = { nom: "concert", structure, installer, afficher, ranger };
