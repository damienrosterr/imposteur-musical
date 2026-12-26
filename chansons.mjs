// Contrôle du choix des chansons : node chansons.mjs /chemin/vers/les/fichiers
import * as b from "./banc.mjs";
const { ok, jusqua, texte, deuxFois, titres, chercher, toucher, choisir, etats } = b;
const site = await b.servirSite(process.argv[2]), base = await b.lancerBase(), nav = await b.ouvrirNavigateur();
const joue = (p) => p.$eval("#lire", (e) => e.dataset.lecture === "joue");

const [cE, cL, cM, cZ] = [await b.tel(nav), await b.tel(nav), await b.tel(nav), await b.tel(nav)];
const elio = await b.creer(cE, "Elio"), { code } = elio, salle = async () => (await base.valeur())?.salles?.[code];
const lea = await b.entrer(cL, code, "Léa"), max = await b.entrer(cM, code, "Max"), zoe = await b.entrer(cZ, code, "Zoé");
const tous = [elio, lea, max, zoe];
await b.lancer(elio, tous);

// ---------- Chercher ----------
await lea.click("#chercher"); await lea.type("#recherche", "minuit"); await b.pause(400);
ok("rien ne part à vide, ni à chaque lettre", cL.itunes.demandes.length === 0, cL.itunes.demandes);
await lea.press("#recherche", "Enter"); await lea.waitForSelector("#bac .disque");
ok("la touche Entrée lance une recherche, une seule", cL.itunes.demandes.length === 1);
const adresse = new URL(cL.itunes.demandes[0]);
ok("catalogue France, chansons seulement, sans media= (piège de l'iPhone)", adresse.searchParams.get("country") === "FR" && adresse.searchParams.get("entity") === "song" && !adresse.searchParams.has("media") && adresse.searchParams.has("callback"), adresse.href);
let vus = await titres(lea);
ok("pas de doublon d'un album à l'autre, karaokés à la fin", vus.length === 3 && new Set(vus).size === 3 && vus[2].includes("Karaoké"), vus);
await chercher(lea, "les néons fatigués"); vus = await titres(lea);
ok("une chanson sans extrait n'est pas proposée", vus.length === 4 && !vus.some((t) => t.includes("Feu orange")), vus);
await lea.fill("#recherche", "MINUIT "); await lea.click("#chercher"); await jusqua(async () => (await titres(lea)).length === 3);
ok("le bouton aussi, et une recherche déjà faite ne redemande rien", cL.itunes.demandes.length === 2 && (await titres(lea)).length === 3, cL.itunes.demandes);
await chercher(lea, "zzz introuvable"); ok("rien trouvé : c'est dit clairement", (await texte(lea, "#message")).includes("Aucune chanson trouvée pour « zzz introuvable »"), await texte(lea, "#message"));
await lea.fill("#recherche", "L’œil ’pour œil"); await lea.press("#recherche", "Enter"); await b.pause(400);
ok("apostrophe courbe de l'iPhone redressée", new URL(cL.itunes.demandes.at(-1)).searchParams.get("term") === "l'œil 'pour œil", cL.itunes.demandes.at(-1));

// ---------- Écouter ----------
await chercher(lea, "minuit"); await toucher(lea, "Minuit passé"); ok("toucher une chanson la joue", await jusqua(() => joue(lea)));
ok("la platine montre la chanson et le lien Apple Music", (await texte(lea, "#platine .titre")) === "Minuit passé" && await lea.$eval("#platine .apple", (a) => a.href.startsWith("https://music.apple.com/fr/") && a.target === "_blank" && a.textContent === "Écouter sur Apple Music" && a.offsetHeight > 0));
await toucher(lea, "Minuit passé"); ok("toucher encore l'arrête", await jusqua(async () => !(await joue(lea))));
await lea.click("#lire"); ok("le bouton de la platine la relance", await jusqua(() => joue(lea)));
await toucher(lea, "Live à Bordeaux"); ok("une autre chanson prend sa place", await jusqua(async () => await joue(lea) && (await texte(lea, "#platine .titre")).includes("Live")) && (await lea.$$(".disque.dessus")).length === 1);
await b.cacher(lea, true); ok("téléphone verrouillé ou autre app : le son s'arrête", await jusqua(async () => !(await joue(lea)))); await b.cacher(lea, false);
cL.itunes.panneSon = true; await toucher(lea, "Karaoké"); ok("extrait en panne : c'est dit", await jusqua(async () => (await texte(lea, "#refus")).includes("ne se lance pas")));
cL.itunes.panneSon = false; await toucher(lea, "Karaoké"); ok("et on peut le relancer", await jusqua(async () => await joue(lea) && (await texte(lea, "#refus")) === ""), await texte(lea, "#refus"));

// ---------- Recharger pendant la recherche ----------
const avant = await titres(lea), demandees = cL.itunes.demandes.length;
await lea.reload(); await lea.waitForSelector("#bac .disque");
ok("recharger garde la recherche, sans redemander à iTunes", JSON.stringify(await titres(lea)) === JSON.stringify(avant) && cL.itunes.demandes.length === demandees && (await lea.inputValue("#recherche")) === "minuit");

// ---------- Valider ----------
await toucher(lea, "Minuit passé"); await jusqua(() => joue(lea)); await lea.click("#valider");
ok("valider range la chanson dans la base", await jusqua(async () => (await salle()).manche.chansons?.[lea.moi]?.titre === "Minuit passé"));
ok("ma chanson remplace la recherche, le son s'arrête", await jusqua(async () => await lea.isVisible("#choisie") && !(await lea.isVisible("#fouille")) && !(await lea.isVisible("#platine")) && !(await joue(lea))));
ok("les autres voient seulement « Prêt »", await jusqua(async () => (await etats(max)).includes("Léa=Prêt")) && !(await Promise.all([elio, max, zoe].map((p) => p.content()))).some((h) => h.includes("Minuit passé") || h.includes("Néons")), await etats(max));
await lea.reload(); await lea.waitForSelector("#choisie"); ok("recharger garde ma chanson", await jusqua(async () => (await texte(lea, "#choisie .titre")) === "Minuit passé"));

// ---------- Deux fois le même morceau ----------
await choisir(max, "minuit", "Live à Bordeaux");
ok("même morceau, autre version : refusé, sans dire qui l'a pris", await jusqua(async () => (await texte(max, "#refus")) === "Ce morceau est déjà pris. Choisis-en un autre.") && !(await salle()).manche.chansons[max.moi], await texte(max, "#refus"));
await toucher(max, "Minuit passé", "Karaoké"); await jusqua(async () => (await texte(max, "#refus")) === "");
await choisir(max, "rue des lilas", "Rue des Lilas", "Cobalt"); ok("même titre, autre artiste : accepté", await jusqua(async () => (await salle()).manche.chansons[max.moi]?.artiste === "Mademoiselle Cobalt"));
for (const p of [elio, zoe]) { await chercher(p, "tartine disco"); await p.locator("#bac .disque").nth(p === elio ? 0 : 1).click(); }
await Promise.all([elio, zoe].map((p) => p.evaluate(() => document.querySelector("#valider").click())));
await b.pause(700); let choix = (await salle()).manche.chansons;
ok("validées au même instant : un seul des deux l'obtient", Boolean(choix[elio.moi]) !== Boolean(choix[zoe.moi]), JSON.stringify(choix));
const [gagnant, perdant] = choix[elio.moi] ? [elio, zoe] : [zoe, elio];
ok("l'autre est prévenu et peut continuer", (await texte(perdant, "#refus")).includes("déjà pris") && await perdant.isEnabled("#valider"));

// ---------- Changer d'avis ----------
await gagnant.click("#changer"); ok("changer : plus « Prêt », et la recherche revient", await jusqua(async () => await gagnant.isVisible("#fouille") && (await titres(gagnant)).length === 2) && await jusqua(async () => !(await salle()).manche.chansons[gagnant.moi]));
await perdant.click("#valider"); ok("le morceau rendu est de nouveau libre", await jusqua(async () => (await salle()).manche.chansons[perdant.moi]?.artiste === "DJ Baguette"));

// ---------- Les chansons cachées par iTunes ----------
await chercher(gagnant, "kiddo garonne pont de pierre"); ok("paroles explicites : absentes de la recherche par titre", (await titres(gagnant)).length === 0);
await chercher(gagnant, "kiddo garonne"); vus = await titres(gagnant); ok("version censurée signalée", vus.some((t) => t.includes("Périphérique") && t.includes("version censurée")), vus);
await gagnant.click("#artistes .artiste-seul"); await gagnant.waitForSelector("#chez-qui:visible"); vus = await titres(gagnant);
ok("la liste de l'artiste, proposée dessous, les montre", vus.length === 5 && vus.some((t) => t.startsWith("Pont de pierre")) && vus.filter((t) => t.startsWith("Périphérique")).length === 1 && !vus.some((t) => t.includes("censurée")), vus);
await gagnant.fill("#filtre", "sirenes"); ok("un mot du titre trie la liste, sans demander à iTunes", (await titres(gagnant)).length === 1);
await gagnant.click("#revenir"); ok("retour à la recherche d'avant", (await titres(gagnant)).length === 2 && await gagnant.isVisible("#demande"), await titres(gagnant));
await chercher(gagnant, "encore sans filtre"); await gagnant.click("#par-artiste"); await gagnant.fill("#recherche", "vraiment tout cru"); await gagnant.click("#chercher"); await gagnant.waitForSelector("#artistes .artiste-seul");
ok("chercher par artiste", (await texte(gagnant, "#artistes .titre")) === "Vraiment Tout Cru"); await gagnant.click("#artistes .artiste-seul"); await gagnant.waitForSelector("#bac .disque");
ok("le titre déjà cherché trie la liste de l'artiste", (await titres(gagnant)).length === 1 && (await gagnant.inputValue("#filtre")) === "encore sans filtre", await titres(gagnant));
await gagnant.fill("#filtre", ""); await gagnant.click("#revenir"); await gagnant.fill("#recherche", "orchestre"); await gagnant.click("#chercher"); await jusqua(async () => (await texte(gagnant, "#artistes")).includes("Vieux Port")); await gagnant.click("#artistes .artiste-seul"); await gagnant.waitForSelector("#bac .disque");
await gagnant.click("#encore"); ok("longue liste : par paquets", (await titres(gagnant)).length === 30); await gagnant.click("#revenir"); await gagnant.locator("label", { hasText: "Par titre" }).click();

// ---------- iTunes refuse, se tait, ou plus de réseau ----------
const cG = gagnant.context(); cG.itunes.humeur = "refus"; await chercher(gagnant, "poursuite");
ok("refus d'iTunes : message clair, « Réessayer » après un court délai", (await texte(gagnant, "#message")).includes("vingtaine de recherches par minute") && (await texte(gagnant, "#reessayer")).startsWith("Réessayer dans") && !(await gagnant.isEnabled("#reessayer")), await texte(gagnant, "#message"));
cG.itunes.humeur = "bonne"; ok("puis « Réessayer » marche", await jusqua(() => gagnant.isEnabled("#reessayer"), 12500)); await gagnant.click("#reessayer"); ok("et la recherche aboutit", await jusqua(async () => (await titres(gagnant)).length === 2 && !(await gagnant.isVisible("#reessayer"))), await titres(gagnant));
cG.itunes.humeur = "vide"; await chercher(gagnant, "escape"); ok("réponse illisible : même message", (await texte(gagnant, "#message")).includes("iTunes ne répond plus"));
cG.itunes.humeur = "muette"; await gagnant.fill("#recherche", "fuir"); await gagnant.press("#recherche", "Enter"); ok("aucune réponse : on n'attend pas plus de 12 secondes", await jusqua(async () => (await texte(gagnant, "#message")).includes("iTunes ne répond plus"), 14000));
cG.itunes.humeur = "bonne"; await cG.couper(); await gagnant.fill("#recherche", "manteau"); await gagnant.press("#recherche", "Enter");
ok("pas de réseau : un autre message, « Réessayer » tout de suite", await jusqua(async () => (await texte(gagnant, "#message")).includes("Pas de connexion Internet") && await gagnant.isEnabled("#reessayer")), await texte(gagnant, "#message"));
await cG.retablir(); await gagnant.click("#reessayer"); await toucher(gagnant, "Manteau de pluie"); await gagnant.click("#valider");

// ---------- Tout le monde est prêt ----------
ok("tout le monde prêt : c'est annoncé", (await Promise.all(tous.map((p) => jusqua(async () => (await texte(p, "#consigne")).startsWith("Tout le monde est prêt") && (await texte(p, "#compte")) === "Prêts : 4 sur 4", 8000)))).every(Boolean), await texte(elio, "#consigne"));
ok("seul l'hôte peut continuer, un seul bouton rouge", await elio.isVisible("#ecouter") && !(await elio.isVisible("#suivante")) && !(await lea.isVisible("#ecouter")) && (await elio.$$eval(".principale", (l) => l.filter((e) => e.offsetHeight).length)) === 1);
let { manche } = await salle();
const nu = async (p) => (await p.evaluate(() => { const m = document.querySelector("main").cloneNode(true); m.querySelectorAll("#joueurs, #choisie, #pied, #bac, #artistes, #demande, #chez, #platine").forEach((e) => e.remove()); return m.outerHTML; })).replaceAll(manche.vrai, "T").replaceAll(manche.faux, "T").replace(/ (style|data-manche)="[^"]*"/g, "").replace(/<p class="aide" id="(message|detour)".*?<\/p>/g, "").replace(/<button[^>]*id="(encore|par-artiste|reessayer)".*?<\/button>/g, "");
const ecrans = await Promise.all([lea, max, zoe].map(nu)); ok("rien ne distingue l'écran de l'imposteur", new Set(ecrans).size === 1, ecrans.map((e) => e.length));
await lea.evaluate(() => scrollTo(0, 9999)); await b.autreManche(elio); ok("manche suivante : chacun est ramené devant le miroir", await jusqua(() => lea.evaluate(() => scrollY === 0 && document.querySelector("#numero").textContent.startsWith("Manche 2"))));
ok("manche suivante : chansons et recherches effacées", await jusqua(async () => { const s = await salle(); return s.manche.numero === 2 && !s.manche.chansons; }) && await jusqua(async () => (await lea.isVisible("#fouille")) && (await titres(lea)).length === 0 && (await lea.inputValue("#recherche")) === "" && (await etats(lea)).split("herche").length === 5), await etats(lea));

// ---------- Un joueur parti bloque la partie ----------
await choisir(elio, "poursuite", "Poursuite"); await choisir(lea, "été 97", "Été 97"); await choisir(max, "croissant de lune", "Croissant de lune");
ok("on dit qui manque", await jusqua(async () => (await texte(elio, "#consigne")) === "On attend Zoé."), await texte(elio, "#consigne")); ok("le dernier sait qu'on l'attend", await jusqua(async () => (await texte(zoe, "#consigne")) === "On n’attend plus que toi."));
await cZ.couper(); ok("absent : l'hôte voit comment continuer sans", await jusqua(async () => (await texte(elio, "#consigne")).includes("Téléphone coupé : Zoé") && (await etats(elio)).includes("Zoé=Absent"), 9000), await texte(elio, "#consigne"));
ok("les invités n'ont pas de croix", !(await lea.isVisible("#joueurs .retirer"))); await deuxFois(elio, "#joueurs .place:nth-child(4) .retirer");
const imposteurSorti = (await salle()).manche.imposteur === zoe.moi;
ok("retiré : la partie est débloquée", await jusqua(async () => (await texte(elio, "#consigne")).startsWith(imposteurSorti ? "L’imposteur a quitté" : "Tout le monde est prêt") && await elio.isVisible(imposteurSorti ? "#suivante" : "#ecouter")), await texte(elio, "#consigne"));
await cZ.retablir(); ok("et le joueur retiré est prévenu", await b.voit(zoe, "#nouvelle", "retiré", 40000));

// ---------- Partir rend sa chanson ----------
await b.autreManche(elio); await jusqua(async () => (await salle()).manche.numero === 3); await choisir(max, "minuit", "Minuit passé"); await jusqua(async () => (await salle()).manche.chansons?.[max.moi]);
await deuxFois(max, "#quitter"); ok("partir efface sa chanson", await jusqua(async () => { const s = await salle(); return !s.joueurs[max.moi] && !s.manche.chansons; }));
ok("à deux, on ne peut plus jouer : l'hôte est invité à revenir au salon", await jusqua(async () => (await texte(elio, "#consigne")).includes("au moins 3 joueurs")) && !(await elio.isVisible("#suivante")) && !(await elio.isVisible("#ecouter")) && await elio.$eval("#retour", (e) => e.classList.contains("principale")), await texte(elio, "#consigne"));
await chercher(lea, "poursuite"); await toucher(lea, "Poursuite"); await jusqua(() => joue(lea)); await lea.evaluate(() => { const P = Audio.prototype.pause; window.pauses = 0; Audio.prototype.pause = function () { window.pauses++; return P.call(this); }; });
await deuxFois(elio, "#retour"); await lea.waitForSelector("#code-salle"); ok("retour au salon pendant une écoute : le son s'arrête", await jusqua(() => lea.evaluate(() => window.pauses > 0), 2500));
await b.sansErreur(tous); await b.bilan(nav, base, site);
