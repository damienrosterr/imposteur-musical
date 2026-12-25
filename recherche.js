// Le choix de la chanson, dans la loge : chercher, fouiller dans le bac à disques, puis voir celle qu'on a validée.
// L'écoute et la validation se font sur la platine (platine.js).

import { chercherChansons, chercherArtistes, chansonsDe } from "./itunes.js";
import { validerChanson, rendreChanson, chansonDe, correspond, simplifier } from "./chansons.js";
import { platine, fiche, ecrireFiche, imageDe } from "./platine.js";
import { moi } from "./joueur.js";
import { typo, creer } from "./affichage.js";
import { animer, cadreAmpoules } from "./pixels.js";

// Les deux façons de chercher : [ce qui est écrit sur la touche, ce qui est écrit dans le champ vide].
const SORTES = {
  titre: ["Par titre", "Titre, artiste…"],
  artiste: ["Par artiste", "Nom de l’artiste…"],
};

const CONSEIL = "Mets tes écouteurs, ou baisse le son : les autres ne doivent rien entendre.";
const REFUS = "iTunes ne répond plus. Il accepte une vingtaine de recherches par minute pour tout le Wi-Fi : attends un peu, puis réessaie.";
const COUPURE = "Pas de connexion Internet. Vérifie le réseau, puis réessaie.";

const PAQUET = 10; // nombre de chansons montrées d'un coup

const structure = `
  <section class="choix-chanson" id="choix-chanson">
    <h2>Ta chanson</h2>

    <div class="fouille" id="fouille">
      <form id="demande" role="search" novalidate>
        <div class="choix">
          ${Object.entries(SORTES).map(([valeur, [texte]]) => `
            <label><input type="radio" name="sorte" value="${valeur}"><span>${texte}</span></label>`).join("")}
        </div>
        <div class="ligne-saisie">
          <input class="saisie" id="recherche" type="text" aria-label="Chercher une chanson" autocomplete="off"
                 autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" maxlength="80">
          <button class="touche" id="chercher" type="submit" aria-label="Chercher"><i class="icone loupe"></i></button>
        </div>
      </form>

      <div class="chez" id="chez" hidden>
        <header class="entete">
          <h3 id="chez-qui"></h3>
          <button class="discret" id="revenir" type="button">Autre recherche</button>
        </header>
        <input class="saisie" id="filtre" type="text" placeholder="Un mot du titre…" aria-label="Trier par un mot du titre"
               autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" maxlength="80">
      </div>

      <p class="aide" id="message" role="status"></p>
      <button class="touche" id="reessayer" type="button" hidden></button>
      <ul class="bac" id="bac"></ul>
      <button class="touche" id="encore" type="button" hidden>Voir plus de chansons</button>
      <p class="aide" id="detour" hidden>Il manque la tienne&nbsp;? iTunes cache souvent le rap et les paroles crues. Tout est dans la liste de l’artiste.</p>
      <ul class="bac" id="artistes"></ul>
      <button class="touche" id="par-artiste" type="button" hidden>Chercher par artiste</button>
      <p class="aide">Extraits fournis par iTunes.</p>
    </div>

    <div class="choisie" id="choisie" hidden>
      <div class="cadre"><canvas id="cadre" aria-hidden="true"></canvas><img alt=""></div>
      <div class="fiche">${fiche}
        <button class="discret" id="changer" type="button">Changer de chanson</button>
      </div>
    </div>
  </section>`;

let page;
let salle;
let manche; // le repère de la manche affichée
let vue; // ce que montre la recherche, voir vueNeuve
let demandes = 0; // le numéro de la dernière demande envoyée à iTunes

function installer(racine) {
  page = Object.fromEntries([...racine.querySelectorAll("[id]")].map((element) => [element.id, element]));
  manche = null;
  platine.installer(racine, {
    suivre: marquerDisque,
    enregistrer: (chanson) => validerChanson(moi.salle, salle.manche.numero, chanson),
  });

  page.demande.addEventListener("submit", (e) => {
    e.preventDefault();
    chercher();
  });
  page.demande.addEventListener("change", ({ target }) => {
    if (target.name === "sorte") changerSorte(target.value);
  });
  page["par-artiste"].addEventListener("click", () => {
    vue.saisie = ""; // c'était un titre : on laisse la place au nom de l'artiste
    changerSorte("artiste");
  });
  page.recherche.addEventListener("input", () => { vue.saisie = page.recherche.value; });
  page.filtre.addEventListener("input", () => changerVue({ filtre: page.filtre.value, montrees: PAQUET }));
  page.filtre.addEventListener("keydown", (e) => {
    if (e.key === "Enter") page.filtre.blur(); // referme le clavier du téléphone
  });
  page.revenir.addEventListener("click", () => {
    changerVue({ chez: null, montrees: PAQUET });
    remonter();
  });
  page.encore.addEventListener("click", () => changerVue({ montrees: vue.montrees + 2 * PAQUET }));

  page.changer.addEventListener("click", () => rendreChanson(moi.salle));
  animer(page.cadre, () => COTE_CADRE, (c, l, h, tic) => cadreAmpoules(c, 1, 1, l - 2, h - 2, Math.floor(tic / 5)));
}

function afficher(nouvelle) {
  salle = nouvelle;
  // Les thèmes déjà joués se comptent : leur nombre désigne une manche, même si l'on est repassé par le salon.
  const repere = `${moi.salle} ${Object.keys(salle.themesJoues ?? {}).length}`;
  if (repere !== manche) {
    manche = repere;
    demandes++; // la réponse à une recherche de la manche d'avant n'intéresse plus personne
    vue = retrouverVue();
    platine.retirer();
    dessiner();
  }
  montrerMonChoix();
}

// ---------- Ce que montre la recherche ----------

// La vue est gardée avec l'onglet : si le téléphone recharge la page, on la retrouve sans redemander à iTunes.
const TIROIR = "imposteur-musical-recherche";

const vueNeuve = () => ({
  sorte: "titre", // ou « artiste »
  saisie: "", // ce qui est écrit dans le champ
  titre: null, // la dernière recherche par titre : { texte, chansons }
  artiste: null, // la dernière recherche par artiste : { texte, artistes }
  chez: null, // l'artiste dont on regarde toutes les chansons : { nom, chansons }
  filtre: "", // le mot qui les trie
  montrees: PAQUET,
});

function retrouverVue() {
  try {
    const garde = JSON.parse(sessionStorage.getItem(TIROIR));
    if (garde?.manche === manche) return garde.vue;
  } catch {
    // Mémoire de l'onglet bloquée ou illisible : on repart d'une recherche vide.
  }
  return vueNeuve();
}

function changerVue(changements) {
  Object.assign(vue, changements);
  try {
    sessionStorage.setItem(TIROIR, JSON.stringify({ manche, vue }));
  } catch {
    // Tant pis : recharger la page videra la recherche.
  }
  dessiner();
}

function changerSorte(sorte) {
  demandes++; // si une réponse est en route, elle ne concerne plus ce qu'on regarde
  changerVue({ sorte, montrees: PAQUET });
  if (vue.saisie === "") page.recherche.focus();
  remonter();
}

function dessiner() {
  const { sorte, chez } = vue;
  page.demande.hidden = Boolean(chez);
  page.demande.querySelector(`[value="${sorte}"]`).checked = true;
  page.recherche.placeholder = SORTES[sorte][1];
  if (page.recherche.value !== vue.saisie) page.recherche.value = vue.saisie;
  page.chercher.disabled = false;
  cacherReessayer();

  page.chez.hidden = !chez;
  page["chez-qui"].textContent = chez?.nom ?? "";
  if (page.filtre.value !== vue.filtre) page.filtre.value = vue.filtre;

  const chansons = chez ? chez.chansons.filter((chanson) => correspond(chanson, vue.filtre))
    : sorte === "titre" ? vue.titre?.chansons ?? [] : [];
  const artistes = chez ? [] : sorte === "titre" ? artistesProches() : vue.artiste?.artistes ?? [];
  page.bac.replaceChildren(...chansons.slice(0, vue.montrees).map(ligneChanson));
  page.encore.hidden = chansons.length <= vue.montrees;
  page.artistes.replaceChildren(...artistes.map(ligneArtiste));
  page.detour.hidden = page["par-artiste"].hidden = Boolean(chez) || sorte === "artiste" || !vue.titre;
  platine.montrer(); // marque la chanson posée, si elle est dans la liste
  dire(resume(chansons.length, artistes.length));
}

// La petite phrase au-dessus de la liste.
function resume(chansons, artistes) {
  const { sorte, chez, filtre } = vue;
  const faite = vue[sorte]; // la recherche affichée, ou null si l'on n'a encore rien cherché
  if (!chez && !faite) return CONSEIL;
  if (chez && filtre) return `${chansons > 0 ? "Les" : "Aucun des"} titres avec « ${filtre} ». Efface ce mot pour tout voir.`;
  if (chansons > 0) return "Touche une chanson pour l’écouter.";
  if (chez) return "Aucun extrait à écouter pour cet artiste.";
  if (sorte === "titre") return `Aucune chanson trouvée pour « ${faite.texte} ».`;
  return artistes > 0 ? "Touche un artiste. Si plusieurs ont le même nom, le plus connu est en haut." : `Aucun artiste trouvé pour « ${faite.texte} ». Écris seulement son nom.`;
}

function dire(texte, alerte = false) {
  page.message.className = alerte ? "alerte" : "aide";
  page.message.textContent = typo(texte);
}

// ---------- Les lignes des listes ----------

function ligneChanson(chanson) {
  const ligne = creer("button", { class: "disque", type: "button" },
    creer("img", { src: imageDe(chanson, 200), alt: "", loading: "lazy" }),
    creer("span", { class: "textes" },
      creer("span", { class: "titre" }, chanson.titre),
      creer("span", { class: "artiste" }, chanson.censuree ? `${chanson.artiste} (version censurée)` : chanson.artiste)),
    creer("i", { class: "icone" }));
  ligne.dataset.numero = chanson.numero;
  ligne.addEventListener("click", () => platine.poser(chanson));
  return creer("li", {}, ligne);
}

// Marque la chanson posée sur la platine, avec ce que fait son extrait.
function marquerDisque(numero, etat) {
  for (const disque of page.bac.querySelectorAll(".disque")) {
    const dessus = Number(disque.dataset.numero) === numero;
    disque.classList.toggle("dessus", dessus);
    disque.dataset.lecture = dessus ? etat : "";
  }
}

function ligneArtiste(artiste) {
  const ligne = creer("button", { class: "disque artiste-seul", type: "button" },
    creer("span", { class: "titre" }, artiste.nom), creer("span", { class: "artiste" }, artiste.genre));
  ligne.addEventListener("click", () => ouvrirArtiste(artiste));
  return creer("li", {}, ligne);
}

// Sous une recherche par titre, on propose l'artiste si son nom était dans la demande.
function artistesProches() {
  const { texte = "", chansons = [] } = vue.titre ?? {};
  const trouves = new Map(); // numéro de l'artiste → son nom, sans ses invités : « Ninho » plutôt que « Ninho & PLK »
  for (const { idArtiste, artiste } of chansons) {
    if (idArtiste && !(trouves.get(idArtiste)?.length <= artiste.length)) trouves.set(idArtiste, artiste);
  }
  return [...trouves].map(([id, nom]) => ({ id, nom, genre: "" }))
    .filter(({ nom }) => ` ${simplifier(texte)} `.includes(` ${simplifier(nom)} `));
}

// ---------- Demander à iTunes ----------

function chercher() {
  const texte = page.recherche.value.trim();
  if (texte === "") return page.recherche.focus();
  if (matchMedia("(pointer: coarse)").matches) page.recherche.blur(); // referme le clavier du téléphone
  if (vue.sorte === "titre") demander(() => chercherChansons(texte), (chansons) => ({ titre: { texte, chansons } }));
  else demander(() => chercherArtistes(texte), (artistes) => ({ artiste: { texte, artistes } }));
}

function ouvrirArtiste(artiste) {
  demander(() => chansonsDe(artiste), (chansons) => {
    // Le titre déjà écrit, ici ou dans la recherche d'avant, trie la liste dès son ouverture.
    const nom = simplifier(artiste.nom).split(" ");
    const sansNom = (texte) => simplifier(texte).split(" ").filter((mot) => !nom.includes(mot)).join(" ");
    const titres = [sansNom(vue.saisie), sansNom(vue.titre?.texte ?? "")];
    const filtre = titres.find((titre) => titre && chansons.some((chanson) => correspond(chanson, titre))) ?? "";
    return { chez: { nom: artiste.nom, chansons }, filtre };
  });
}

// Attend la réponse, puis montre ce que « lire » en tire. En cas d'échec, propose de refaire la même demande.
async function demander(envoyer, lire) {
  const numero = ++demandes;
  platine.retirer();
  cacherReessayer();
  for (const id of ["bac", "artistes"]) page[id].replaceChildren();
  for (const id of ["encore", "detour", "par-artiste"]) page[id].hidden = true;
  page.chercher.disabled = true;
  dire("Je fouille dans les disques…");
  remonter();

  let reponse = null;
  try {
    reponse = await envoyer();
  } catch {
    // Refus d'iTunes ou coupure : on le dit plus bas.
  }
  if (numero !== demandes) return; // une autre recherche est partie entre-temps
  if (reponse) {
    changerVue({ ...lire(reponse), montrees: PAQUET });
  } else {
    dessiner(); // on remet ce qu'il y avait avant
    dire(navigator.onLine ? REFUS : COUPURE, true);
    proposerDeReessayer(() => demander(envoyer, lire));
  }
  remonter();
}

// Sur un téléphone, amène une partie de la page en haut de l'écran. Sur un écran large, tout est déjà en vue.
function amener(zone) {
  if (matchMedia("(max-width: 819px)").matches) zone.scrollIntoView();
}

// Amène le champ en haut : la liste a toute la place.
function remonter() {
  amener(vue.chez ? page.chez : page.demande);
}

// Redemander tout de suite à iTunes ferait durer le refus : la touche attend quelques secondes.
let compteARebours;
function proposerDeReessayer(action) {
  let reste = navigator.onLine ? 10 : 0;
  const compter = () => {
    page.reessayer.disabled = reste > 0;
    page.reessayer.textContent = reste > 0 ? `Réessayer dans ${reste} s` : "Réessayer";
    if (reste-- > 0) compteARebours = setTimeout(compter, 1000);
  };
  page.reessayer.onclick = action;
  page.reessayer.hidden = false;
  compter();
}

function cacherReessayer() {
  clearTimeout(compteARebours);
  page.reessayer.hidden = true;
}

// ---------- Ma chanson, une fois validée ----------

// Elle prend la place de la recherche, dans un cadre d'ampoules.
const COTE_CADRE = 76; // en pixels du jeu

function montrerMonChoix() {
  const mienne = chansonDe(salle, moi.id);
  page.fouille.hidden = Boolean(mienne);
  page.choisie.hidden = !mienne;
  if (!mienne) return;
  if (page.choisie.dataset.extrait !== mienne.extrait) {
    page.choisie.dataset.extrait = mienne.extrait;
    ecrireFiche(page.choisie, mienne, 400);
  }
  if (platine.occupee()) { // je viens de la valider
    platine.retirer();
    amener(page["choix-chanson"]);
  }
}

export const recherche = { structure, installer, afficher };
