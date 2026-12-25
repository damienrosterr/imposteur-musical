// L'accueil : la façade du music-hall. On écrit son pseudo, puis on rejoint une salle ou on en crée une.

import {
  creerSalle, rejoindreSalle, reprendrePlace, nettoyerCode, nettoyerPseudo, LONGUEUR_PSEUDO, MAXIMUM,
} from "./salle.js";
import { moi, retenir } from "./joueur.js";
import { typo } from "./affichage.js";
import { ouvrirFacade } from "./scene.js";
import { ecrireEnAmpoules, largeurDuMot, rect, animer, ENCRE, OR, NUIT } from "./pixels.js";

// Pourquoi on ne peut pas entrer : [le champ concerné, ce qu'on écrit dessous].
const RAISONS = {
  introuvable: (code) => ["code", `Aucune salle ouverte avec le code ${code}. Vérifie les lettres.`],
  commencee: () => ["code", "La partie a déjà commencé dans cette salle. Demande à l’hôte de revenir au salon."],
  pleine: () => ["code", `Cette salle est pleine : ${MAXIMUM} joueurs maximum.`],
  pris: (code, pseudo) => ["pseudo", `« ${pseudo} » est déjà dans la salle. Si ce n’est pas toi, choisis un autre pseudo.`],
};

const structure = `
  <div class="presentation">
    <h1 class="cache">Imposteur musical</h1>
    <canvas class="scene" id="facade" aria-hidden="true"></canvas>
    <p class="intro">Un thème secret. Une chanson chacun. Un imposteur parmi vous.</p>
    <p class="alerte" id="nouvelle" role="alert"></p>
  </div>

  <form novalidate>
    <fieldset class="nu">
      <div class="champ">
        <label for="pseudo">Ton pseudo</label>
        <input id="pseudo" type="text" maxlength="${LONGUEUR_PSEUDO}" autocomplete="off" autocapitalize="words"
               spellcheck="false" enterkeyhint="next" aria-describedby="alerte-pseudo">
        <p class="alerte" id="alerte-pseudo" role="alert"></p>
        <button class="touche" id="reprendre" type="button" hidden>C’est moi, je reprends ma place</button>
      </div>

      <div class="champ">
        <label for="code">Code, pour rejoindre une salle</label>
        <div class="panneau-code">
          <canvas id="ampoules" aria-hidden="true"></canvas>
          <input id="code" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off"
                 spellcheck="false" enterkeyhint="go" aria-describedby="alerte-code">
        </div>
        <p class="alerte" id="alerte-code" role="alert"></p>
      </div>

      <div class="deux-choix">
        <button class="touche principale" id="rejoindre" type="submit">Rejoindre</button>
        <button class="touche" id="creer" type="button">Créer une salle</button>
      </div>
    </fieldset>
  </form>
  <p class="version" id="version"></p>`;

let page; // les éléments de l'écran, retrouvés une fois pour toutes
let entrer; // fournie par app.js : fait entrer dans une salle
let allumerCode; // redessine les ampoules du code

function installer(racine, actions) {
  const trouver = (id) => racine.querySelector(`#${id}`);
  entrer = actions.entrer;
  page = {
    pseudo: trouver("pseudo"), code: trouver("code"), reprendre: trouver("reprendre"),
    rejoindre: trouver("rejoindre"), creer: trouver("creer"), nouvelle: trouver("nouvelle"),
    alertes: { pseudo: trouver("alerte-pseudo"), code: trouver("alerte-code") },
    tout: racine.querySelector("fieldset"),
  };
  trouver("version").textContent = actions.version;
  ouvrirFacade(trouver("facade"));
  allumerCode = animer(trouver("ampoules"), () => 37, dessinerCode);

  page.pseudo.addEventListener("input", effacerAlertes);
  page.pseudo.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || nettoyerCode(page.code.value).length === 4) return;
    e.preventDefault(); // « Suivant » sur le clavier du téléphone : on passe au code
    page.code.focus();
  });

  page.code.addEventListener("input", (e) => {
    effacerAlertes();
    allumerCode();
    // On enlève les caractères en trop, sauf pendant que le clavier du téléphone compose un mot.
    if (!e.isComposing && page.code.value.length > nettoyerCode(page.code.value).length) {
      page.code.value = nettoyerCode(page.code.value);
    }
  });
  page.code.addEventListener("paste", (e) => { // un code ou un lien collé remplace ce qui était déjà écrit
    e.preventDefault();
    page.code.value = nettoyerCode(e.clipboardData.getData("text"));
    effacerAlertes();
    allumerCode();
  });
  page.code.addEventListener("focus", () => {
    page.code.setSelectionRange(page.code.value.length, page.code.value.length);
  });

  racine.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    rejoindre();
  });
  page.creer.addEventListener("click", creer);
}

// Quatre panneaux d'ampoules : chaque lettre tapée s'allume, comme sur l'enseigne de la salle.
// Le vrai champ, transparent, est posé par-dessus.
function dessinerCode(c, l, h, tic) {
  const code = nettoyerCode(page.code.value);
  const largeur = Math.floor((l - 9) / 4);
  for (let i = 0; i < 4; i++) {
    const x = i * (largeur + 3);
    const attendue = document.activeElement === page.code && i === Math.min(code.length, 3);
    rect(c, attendue ? OR[2] : NUIT[2], x, 0, largeur, h);
    rect(c, ENCRE, x + 1, 1, largeur - 2, h - 2);
    const curseur = attendue && !code[i] && tic % 10 < 5;
    ecrireEnAmpoules(c, code[i] ?? (curseur ? "I" : " "), x + Math.round((largeur - largeurDuMot("X", 4)) / 2), 5, 4, { grille: true });
  }
}

// Écrit ce qui ne va pas sous le champ concerné.
function prevenir(champ, texte) {
  page.alertes[champ].textContent = typo(texte);
  page[champ].setAttribute("aria-invalid", "true");
  page[champ].focus();
}

function effacerAlertes() {
  for (const champ of ["pseudo", "code"]) {
    page.alertes[champ].textContent = "";
    page[champ].removeAttribute("aria-invalid");
  }
  page.reprendre.hidden = true;
}

// Bloque le formulaire pendant l'échange avec la base, pour qu'un double appui ne crée pas deux joueurs.
async function pendant(bouton, travail) {
  const texte = bouton.textContent;
  page.nouvelle.textContent = "";
  page.tout.disabled = true;
  bouton.textContent = "Connexion…";
  const lent = setTimeout(() => {
    page.nouvelle.textContent = "C’est plus long que prévu. Vérifie ta connexion Internet.";
  }, 8000);
  try {
    const code = await travail();
    if (code) return entrer(code); // le formulaire reste bloqué jusqu'à l'arrivée du salon
  } catch (erreur) {
    page.nouvelle.textContent = typo(`Ça n’a pas marché (${erreur.message}). Réessaie.`);
  } finally {
    clearTimeout(lent);
  }
  page.tout.disabled = false;
  bouton.textContent = texte;
}

function lirePseudo() {
  const pseudo = nettoyerPseudo(page.pseudo.value);
  if (pseudo) retenir({ pseudo });
  else prevenir("pseudo", "Écris d’abord ton pseudo ici.");
  return pseudo;
}

function creer() {
  effacerAlertes();
  const pseudo = lirePseudo();
  if (pseudo) pendant(page.creer, () => creerSalle(pseudo));
}

async function rejoindre() {
  effacerAlertes();
  const pseudo = lirePseudo();
  if (!pseudo) return;
  const code = nettoyerCode(page.code.value);
  if (code.length < 4) return prevenir("code", "Le code de la salle a 4 lettres.");

  let reponse;
  await pendant(page.rejoindre, async () => {
    reponse = await rejoindreSalle(code, pseudo);
    return reponse.refus ? null : code;
  });
  if (!reponse?.refus) return;

  const { refus, homonyme } = reponse;
  prevenir(...RAISONS[refus](code, homonyme?.pseudo ?? pseudo));
  if (!homonyme) return;
  page.reprendre.hidden = false;
  page.reprendre.onclick = () => pendant(page.reprendre, async () => {
    await reprendrePlace(code, homonyme);
    return code;
  });
}

// « code » préremplit le champ (lien d'invitation), « message » dit pourquoi on est revenu ici.
function afficher({ code = "", message = "" }) {
  page.pseudo.value = moi.pseudo;
  page.code.value = code;
  page.nouvelle.textContent = typo(message);
  allumerCode();
}

export const accueil = { nom: "accueil", structure, installer, afficher };
