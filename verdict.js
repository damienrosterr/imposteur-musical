// Le verdict, en trois temps, au même moment sur tous les téléphones : on compte les voix, le projecteur s'arrête
// sur l'accusé, puis sur l'imposteur. S'il est démasqué, il tente de deviner le vrai thème. Ensuite, les points.

import { heureServeur } from "./base.js";
import { nomHote, MINIMUM } from "./salle.js";
import { nouvelleManche, finirPartie } from "./manche.js";
import { repondre } from "./vote.js";
import { bilan } from "./points.js";
import { absentDepuis } from "./presence.js";
import { moi } from "./joueur.js";
import { typo, creer, enumerer, confirmer } from "./affichage.js";
import { monterProjecteur } from "./projecteur.js";
import { ecrireClassement } from "./tableau.js";

// En secondes, depuis la fin du vote.
const ACCUSATION = 3.5; // le projecteur s'arrête sur l'accusé
const VERITE = 7; // puis sur l'imposteur

const structure = `
  <header class="entete">
    <h1>Verdict</h1>
    <button class="discret" id="quitter" type="button">Quitter</button>
  </header>

  <canvas class="scene" id="scene" aria-hidden="true"></canvas>

  <section class="annonce" aria-live="polite">
    <h2 id="titre"></h2>
    <p id="detail"></p>
  </section>

  <fieldset class="devinette" id="devinette">
    <legend class="cache">Quel était le vrai thème\u00a0?</legend>
    <div class="choix" id="propositions"></div>
  </fieldset>

  <div class="dialogue" id="themes">
    <p><span class="etiquette">Le vrai thème</span><span class="theme" id="vrai"></span></p>
    <p><span class="etiquette" id="chez"></span><span class="theme" id="faux"></span></p>
    <p id="reponse"></p>
  </div>

  <section class="points" id="points">
    <h2>Classement</h2>
    <ol class="classement" id="classement"></ol>
  </section>

  <footer class="lancement" id="pied">
    <p id="consigne" aria-live="polite"></p>
    <button class="touche principale" id="valider" type="button">C’est mon dernier mot</button>
    <button class="touche" id="passer" type="button">Passer son tour</button>
    <div class="commandes" id="commandes">
      <button class="touche" id="encore" type="button">Encore une manche</button>
      <button class="touche" id="terminer" type="button">Terminer</button>
      <button class="touche principale" id="suite" type="button"></button>
    </div>
  </footer>`;

let page;
let salle;
let resultat; // voir « bilan », dans points.js
let temps; // où en est la révélation : 0 on compte, 1 l'accusé, 2 l'imposteur
let choix; // la proposition que l'imposteur a touchée, ou null

function installer(racine, actions) {
  page = Object.fromEntries([...racine.querySelectorAll("[id]")].map((element) => [element.id, element]));
  choix = null;
  temps = -1;

  confirmer(page.quitter, "Quitter la salle ?", actions.quitter);
  page.valider.addEventListener("click", () => {
    page.valider.disabled = true; // la première réponse compte : inutile d'appuyer deux fois
    repondre(moi.salle, salle, choix);
  });
  confirmer(page.passer, "Passer son tour ?", () => repondre(moi.salle, salle, -1));
  page.suite.addEventListener("click", () => (derniere() ? finir() : relancer()));
  page.encore.addEventListener("click", relancer);
  confirmer(page.terminer, "Finir la partie ?", finir);

  monterProjecteur(page.scene, () => {
    if (tempsActuel() !== temps) montrer();
    const { votants, accuses, coupable } = resultat;
    const cible = temps === 2 ? coupable.id : accuses.length === 1 ? accuses[0].id : null;
    return {
      musiciens: votants.map((votant) => ({ ...votant, recus: temps > 0 ? votant.recus : 0 })),
      cible: temps > 0 ? cible : null, cherche: temps === 0, lampes: votants.length,
    };
  });
}

const relancer = () => nouvelleManche(moi.salle, salle);
const finir = () => finirPartie(moi.salle, salle);

// Vrai si toutes les manches prévues ont été jouées, ou s'il ne reste plus assez de monde pour continuer.
const derniere = () => salle.manche.numero >= salle.reglages.manches || tropPeu();
const tropPeu = () => Object.values(salle.joueurs).filter((joueur) => joueur.pseudo).length < MINIMUM;

function afficher(nouvelle) {
  salle = nouvelle;
  resultat = bilan(salle);
  montrer();
}

function tempsActuel() {
  const secondes = (heureServeur() - salle.manche.vote.clos.heure) / 1000;
  return secondes < ACCUSATION ? 0 : secondes < VERITE ? 1 : 2;
}

// ---------- Ce qu'on montre, selon le moment ----------

function montrer() {
  temps = tempsActuel();
  const { coupable, attente } = resultat;
  const cEstMoi = coupable.id === moi.id;
  const devoile = temps === 2;
  const fini = devoile && !attente;

  const [titre, detail] = temps === 0 ? ["Le vote est clos", "On compte les voix…"] : temps === 1 ? accusation() : verite(cEstMoi);
  page.titre.textContent = typo(titre);
  page.detail.textContent = typo(detail);

  page.devinette.hidden = !devoile || !attente || !cEstMoi;
  if (!page.devinette.hidden) montrerPropositions();
  page.themes.hidden = !fini;
  page.points.hidden = !fini;
  if (fini) montrerPoints(cEstMoi);
  montrerCommandes(devoile, cEstMoi);
}

const compter = (nombre) => (nombre > 1 ? `${nombre} voix` : "une seule voix");

function accusation() {
  const { accuses } = resultat;
  const [{ id, pseudo, recus }] = accuses;
  if (accuses.length > 1) return ["Égalité !", `${enumerer(accuses)} ont autant de voix : personne n’est démasqué.`];
  return [id === moi.id ? "On t’accuse !" : `On accuse ${pseudo} !`, `Avec ${compter(recus)} sur ${resultat.votants.length}. Et l’imposteur est…`];
}

function verite(cEstMoi) {
  const { coupable: { pseudo }, demasque, attente } = resultat;
  const qui = cEstMoi ? "L’imposteur, c’était toi" : `L’imposteur, c’était ${pseudo}`;
  if (!demasque) return cEstMoi ? ["Bien joué !", `${qui}, et le vote est passé à côté.`] : ["Raté !", `${qui}.`];
  if (!attente) return ["Dans le mille !", `${qui}.`];
  return ["Dans le mille !", cEstMoi
    ? `${qui}. Pour 2 points, quel était le vrai thème ?`
    : `${qui}. Il lui reste une chance : retrouver votre thème parmi quatre.`];
}

// ---------- L'imposteur démasqué devine ----------

function montrerPropositions() {
  if (page.propositions.children.length === 0) {
    page.propositions.append(...Object.values(salle.manche.vote.clos.propositions).map((theme, i) => {
      const bouton = creer("input", { type: "radio", name: "proposition", value: i });
      bouton.addEventListener("change", () => {
        choix = i;
        montrer();
      });
      return creer("label", {}, bouton, creer("span", {}, typo(theme)));
    }));
  }
}

// ---------- Les thèmes et les points ----------

function montrerPoints(cEstMoi) {
  const { votants, coupable, demasque, devine, points } = resultat;
  const { mode, vrai, faux, indice, vote } = salle.manche;
  const nom = coupable.pseudo;
  page.vrai.textContent = typo(vrai);
  page.chez.textContent = (mode === "annonce" ? "L’indice de " : "Le thème de ") + nom;
  page.faux.textContent = typo(mode === "annonce" ? indice : faux);

  const proposition = Object.values(vote.clos.propositions)[vote.reponse];
  page.reponse.hidden = !demasque;
  page.reponse.textContent = typo(devine ? `${cEstMoi ? "Tu as" : `${nom} a`} retrouvé le vrai thème : 2 points !`
    : proposition ? `${cEstMoi ? "Tu as" : `${nom} a`} répondu « ${proposition} ». Perdu !`
    : `${nom} n’a pas donné de réponse.`);

  const pseudos = new Map(votants.map(({ id, pseudo }) => [id, pseudo]));
  const bulletins = new Map(votants.map(({ id, voix }) => [id, voix]));
  ecrireClassement(page.classement, salle, ({ id }) => {
    const vise = bulletins.get(id) === moi.id ? "t’a accusé" : `a accusé ${pseudos.get(bulletins.get(id))}`;
    return { note: id === coupable.id ? `imposteur, ${vise}` : vise, gain: points[id] };
  });
}

// ---------- Les touches et la consigne ----------

function montrerCommandes(devoile, cEstMoi) {
  const { coupable, attente } = resultat;
  const jeCommande = salle.hote === moi.id;
  const muet = !salle.joueurs[coupable.id]?.pseudo || absentDepuis(coupable.id, 3); // il ne répondra peut-être jamais
  const fini = devoile && !attente;

  page.valider.hidden = !devoile || !attente || !cEstMoi || choix === null;
  page.passer.hidden = !devoile || !attente || !jeCommande || !muet || cEstMoi;
  page.commandes.hidden = !fini || !jeCommande;
  page.suite.textContent = derniere() ? "Voir le podium" : "Nouvelle manche";
  page.encore.hidden = !derniere() || tropPeu();
  page.terminer.hidden = derniere();

  let phrase = "";
  if (devoile && attente && !cEstMoi) phrase = muet ? `${coupable.pseudo} n’est plus là.` : `${coupable.pseudo} réfléchit…`;
  if (fini && !jeCommande) phrase = `${nomHote(salle)} va lancer la suite.`;
  if (fini && jeCommande && tropPeu()) phrase = `Il faut au moins ${MINIMUM} joueurs pour continuer.`;
  if (page.consigne.textContent !== typo(phrase)) page.consigne.textContent = typo(phrase);
  page.consigne.hidden = phrase === "";
  page.pied.hidden = [...page.pied.children].every((element) => element.hidden);
}

export const verdict = { nom: "verdict", structure, installer, afficher };
