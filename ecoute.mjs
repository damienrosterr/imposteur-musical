// Contrôle de l'écoute de 15 secondes : node ecoute.mjs /chemin/vers/les/fichiers
import * as b from "./banc.mjs";
const { ok, jusqua, texte, deuxFois, choisir, pause } = b;
const site = await b.servirSite(process.argv[2]), base = await b.lancerBase(), nav = await b.ouvrirNavigateur();
const [cE, cL, cM, cZ] = [await b.tel(nav), await b.tel(nav), await b.tel(nav), await b.tel(nav)];
for (const c of [cE, cL, cM, cZ]) await c.addInitScript(() => {
  window.veilles = 0; const demander = WakeLock.prototype.request; WakeLock.prototype.request = function (...a) { window.veilles++; return demander.apply(this, a); };
  const Vraie = AudioContext; window.AudioContext = class extends Vraie { constructor(...a) { super(...a); window.table = this; } };
});
await cM.addInitScript(() => { const Vraie = Date, h = () => Vraie.now() + 180000; window.Date = class extends Vraie { constructor(...a) { super(...(a.length ? a : [h()])); } static now() { return h(); } }; }); // le téléphone de Max a 3 minutes d'avance

const elio = await b.creer(cE, "Elio"), { code } = elio, salle = async () => (await base.valeur())?.salles?.[code];
const lea = await b.entrer(cL, code, "Léa"), max = await b.entrer(cM, code, "Max"), zoe = await b.entrer(cZ, code, "Zoé");
let tous = [elio, lea, max, zoe];
const ecoute = async () => (await salle())?.manche?.ecoute;
const reste = async (p) => { const r = await p.getAttribute("#avant", "data-reste"); return r === "null" || r === null ? null : Number(r); };
const titre = (p) => texte(p, "#cartel .titre");
const voile = (p) => p.$eval("#cartel", (e) => e.classList.contains("voile"));
const regler = (h, valeur) => h.evaluate((v) => document.querySelector(`input[value="${v}"]`).click(), valeur);
const attendreDepart = async (ancien) => { let d; await jusqua(async () => { d = (await ecoute())?.depart; return d && d !== ancien; }, 8000); return d; };
// La force du son sorti d'un téléphone, à partir de « debut » et jusqu'à « fin » (secondes de musique) : [la plus faible, la plus forte]
const force = async (p, depart, debut, fin) => { const l = (await p.evaluate(() => window.mesures)).map(([h, f]) => [(h - depart) / 1000 - 1, f]).filter(([t]) => t >= debut && t <= fin).map(([, f]) => f); return [Math.min(...l), Math.max(...l)]; };
const premiere = async (p, depart) => (await p.evaluate(() => window.mesures)).map(([h, f]) => [(h - depart) / 1000 - 1, f]).find(([t, f]) => t > -0.9 && f > 0.1)?.[0];
const sonNet = ([min]) => min > 0.4;
const jusquA = async (depart, seconde) => pause(Math.max(0, depart + 1000 + seconde * 1000 - Date.now()));
const CHANSONS = [["poursuite", "Poursuite"], ["été 97", "Été 97"], ["croissant de lune", "Croissant de lune"], ["minuit", "Minuit passé"]];
const toutChoisir = async () => { await Promise.all(tous.map((p, i) => choisir(p, ...CHANSONS[i]))); await jusqua(() => tous[0].isVisible("#ecouter"), 6000); };
const rangerOrdre = (h, ordre, imposteur) => h.evaluate(async ([code, ordre, imposteur]) => { const { modifier } = await import("./base.js"); await modifier(`salles/${code}/manche`, { ecoute: { ordre, rang: 0 }, ...(imposteur ? { imposteur } : {}) }); }, [code, ordre.map((p) => p.moi), imposteur?.moi]);

// ---------- « Activer le son », au salon ----------
ok("au salon, seul le téléphone de l'hôte propose « Activer le son »", await elio.isVisible("#sono") && !(await lea.isVisible("#sono")) && (await texte(elio, "#essayer")) === "Activer le son");
await regler(elio, "chacun"); ok("chacun son téléphone : proposé à tous", await jusqua(async () => (await Promise.all(tous.map((p) => p.isVisible("#sono")))).every(Boolean)));
await regler(elio, "hote"); await jusqua(async () => !(await lea.isVisible("#sono")));
await elio.click("#essayer"); ok("un appui joue les quatre petites notes", await jusqua(() => elio.evaluate(() => window.mesures.some(([, f]) => f > 0.05))) && (await texte(elio, "#essayer")) === "Refaire l’essai");

// ---------- Lancer l'écoute ----------
await b.lancer(elio, tous); await toutChoisir();
cE.itunes.lenteurSon = 1200; const dejaLus = cL.itunes.extraits.length;
await elio.click("#ecouter"); await Promise.all(tous.map((p) => p.waitForSelector("#avant"))); await pause(400);
ok("tous arrivent au concert, rideau fermé tant que l'extrait charge", (await Promise.all(tous.map(voile))).every(Boolean) && !(await ecoute()).depart && (await texte(lea, "#consigne")) === "On change de disque…" && (await reste(lea)) === null, await texte(lea, "#consigne"));
ok("rien ne trahit le morceau avant l'heure, à l'écran", !(await lea.innerText("main")).match(/Poursuite|Été 97|Croissant|Minuit/), await lea.innerText("main"));
let depart = await attendreDepart(); cE.itunes.lenteurSon = 0;
const ordre = Object.values((await ecoute()).ordre), premier = (await salle()).manche.chansons[ordre[0]], qui = tous.find((p) => p.moi === ordre[0]);
ok("l'ordre de passage contient chaque joueur une fois", ordre.length === 4 && new Set(ordre).size === 4 && tous.every((p) => ordre.includes(p.moi)));
ok("le rideau s'ouvre partout sur le même morceau", (await Promise.all(tous.map((p) => jusqua(async () => !(await voile(p)) && (await titre(p)) === premier.titre && (await texte(p, "#cartel .artiste")) === premier.artiste, 3000)))).every(Boolean));
ok("qui l'a choisi, et « Tu as choisi » pour soi", (await Promise.all(tous.map(async (p) => (await texte(p, "#qui")) === (p === qui ? "Tu as choisi" : `${qui.nom} a choisi`)))).every(Boolean), await texte(lea, "#qui"));
ok("grande pochette, lien Apple Music, mention iTunes", await lea.$eval("#pochette", (i) => i.src.includes("/600x600bb") && !i.hidden && i.offsetWidth > 200) && await lea.$eval("#cartel .apple", (a) => a.href.startsWith("https://music.apple.com/fr/") && a.offsetHeight > 0) && (await texte(lea, "#cartel")).includes("Extrait fourni par iTunes"));
await jusquA(depart, 4.5); const restes = await Promise.all(tous.map(reste));
ok("compte à rebours identique partout, même sur un téléphone mal à l'heure", restes.every((r) => Math.abs(r - 11) <= 1) && Math.max(...restes) - Math.min(...restes) <= 1, restes);
ok("les invités ne chargent pas d'extrait et ne jouent rien", cL.itunes.extraits.length === dejaLus && (await lea.evaluate(() => window.mesures.length)) === 0);
ok("seul l'hôte a « Réécouter » et « Suivant », un seul bouton rouge", await elio.isVisible("#suite") && await elio.isVisible("#reecouter") && !(await lea.isVisible("#suite")) && (await elio.$$eval(".principale", (l) => l.filter((e) => e.offsetHeight).length)) === 1);
ok("l'écran reste allumé pendant l'écoute", (await Promise.all(tous.map((p) => p.evaluate(() => window.veilles > 0)))).every(Boolean));
const { imposteur } = (await salle()).manche, pareil = async (p) => (await p.evaluate(() => { const m = document.querySelector("main").cloneNode(true); m.querySelectorAll("#qui, canvas").forEach((e) => e.remove()); return m.outerHTML; })).replace(/ style="[^"]*"/g, "");
const invites = await Promise.all([lea, max, zoe].map(pareil)); ok("rien ne distingue l'écran de l'imposteur", new Set(invites).size === 1, imposteur);
await jusquA(depart, 15.6);
const debut = await premiere(elio, depart);
ok("la musique part à l'heure dite", Math.abs(debut) < 0.12, debut);
ok("plein volume pendant 13 secondes", sonNet(await force(elio, depart, 0.2, 12.9)), await force(elio, depart, 0.2, 12.9));
const [, a14] = await force(elio, depart, 13.95, 14.05); ok("à mi-fondu, le son a baissé de moitié", a14 > 0.17 && a14 < 0.3, a14);
ok("silence à 15 secondes pile", (await force(elio, depart, 15.05, 15.5))[1] < 0.01, await force(elio, depart, 15.05, 15.5));
ok("fini : zéro au compteur, et chacun sait ce qu'on attend", (await reste(lea)) === 0 && (await texte(lea, "#consigne")) === "Elio va lancer la suite.", await texte(lea, "#consigne"));

// ---------- Réécouter ----------
await elio.click("#reecouter"); let ancien = depart; depart = await attendreDepart(ancien);
ok("réécouter : le compteur repart, sans refermer le rideau", await jusqua(async () => (await reste(lea)) >= 14, 1500) && !(await voile(lea)) && (await titre(lea)) === premier.titre);
await zoe.reload(); await zoe.waitForSelector("#avant"); await jusquA(depart, 3); const r = [await reste(zoe), await reste(lea)];
ok("un invité recharge la page : même morceau, même seconde", await jusqua(async () => (await titre(zoe)) === premier.titre && !(await voile(zoe))) && Math.abs(r[0] - r[1]) <= 1, r);
ok("et la musique joue de nouveau", sonNet(await force(elio, depart, 0.2, 2.8)));

// ---------- Suivant ----------
const demandeSuivante = cE.itunes.extraits.length; await elio.evaluate(() => { const x = document.querySelector("#suite"); x.click(); x.click(); }); const appui = Date.now();
ancien = depart; depart = await attendreDepart(ancien); const attente = Date.now() - appui;
ok("suivant : un double appui n'en saute pas un", (await ecoute()).rang === 1, (await ecoute()).rang);
ok("il était déjà chargé : on enchaîne sans attendre", attente < 500, attente);
ok("l'ancien se tait aussitôt", (await elio.evaluate((h) => Math.max(...window.mesures.filter(([t]) => t > h + 350 && t < h + 700).map(([, f]) => f)), appui)) < 0.02);
await jusquA(depart, 1.5); ok("le deuxième morceau est à l'affiche partout", (await Promise.all(tous.map(async (p) => (await titre(p)) === (await salle()).manche.chansons[ordre[1]].titre && !(await voile(p))))).every(Boolean) && (await texte(lea, "#numero")) === "Morceau 2 sur 4");

// ---------- L'hôte recharge la page, ou un appel coupe le son ----------
await elio.reload(); await elio.waitForSelector("#avant");
ok("l'hôte recharge : on lui demande un appui pour le son", await jusqua(async () => await elio.isVisible("#activer") && (await texte(elio, "#consigne")) === "Le son de ton téléphone est coupé.") && (await elio.$$eval(".principale", (l) => l.filter((e) => e.offsetHeight).length)) === 1);
await jusquA(depart, 4.5); await elio.click("#activer"); await jusquA(depart, 6.5);
ok("la musique reprend là où en est la salle", sonNet(await force(elio, depart, 5.3, 6.3)) && !(await elio.isVisible("#activer")), await force(elio, depart, 5.3, 6.3));
await elio.evaluate(() => window.table.suspend()); ok("un appel coupe la sono : on propose de la rallumer", await jusqua(() => elio.isVisible("#activer")));
await jusquA(depart, 9); await elio.click("#activer"); await jusquA(depart, 15.6);
ok("elle se recale : toujours finie à 15 secondes", sonNet(await force(elio, depart, 9.8, 12.8)) && (await force(elio, depart, 15.05, 15.5))[1] < 0.01, [await force(elio, depart, 9.8, 12.8), await force(elio, depart, 15.05, 15.5)]);

// ---------- Trop tard pour changer de chanson ----------
const avant = JSON.stringify((await salle()).manche.chansons);
await lea.evaluate(async (code) => { const c = await import("./chansons.js"); await c.rendreChanson(code); await c.validerChanson(code, 1, { titre: "x", artiste: "y", pochette: "", extrait: "https://x", lien: "" }); }, code);
ok("écoute lancée : plus personne ne change de chanson", JSON.stringify((await salle()).manche.chansons) === avant);

// ---------- L'extrait ne se charge pas ----------
cE.itunes.panneSon = true; await elio.reload(); await elio.waitForSelector("#avant"); await elio.click("#activer"); await pause(900); // la page rechargée a oublié le morceau préparé
await elio.click("#suite"); await jusqua(async () => (await ecoute()).rang === 2); await pause(300); ok("extrait en panne : l'hôte est prévenu", await jusqua(async () => (await texte(elio, "#consigne")).includes("ne se charge pas") && (await texte(elio, "#reecouter")) === "Réessayer"), await texte(elio, "#consigne"));
ok("les invités attendent, rideau fermé", await voile(lea) && !(await ecoute()).depart);
cE.itunes.panneSon = false; await elio.click("#reecouter"); ok("« Réessayer » le lance", await jusqua(async () => Boolean((await ecoute()).depart)) && await jusqua(async () => !(await voile(lea)), 3000) && (await texte(elio, "#reecouter")) === "Réécouter");
await pause(900); await elio.click("#suite"); depart = await attendreDepart((await ecoute()).depart); await jusquA(depart, 1);

// ---------- Le dernier morceau, puis la manche suivante ----------
ok("dernier morceau : la suite attend qu'il soit fini", (await texte(elio, "#numero")) === "Morceau 4 sur 4" && (await texte(elio, "#suite")) === "Manche suivante" && !(await elio.isEnabled("#suite")), await texte(elio, "#numero"));
await jusquA(depart, 15.3); ok("puis tout le monde est invité à débattre", await elio.isEnabled("#suite") && (await Promise.all(tous.map((p) => texte(p, "#consigne")))).every((t) => t.includes("votez à main levée")), await texte(lea, "#consigne"));
await elio.click("#suite"); ok("manche suivante : chacun retrouve son miroir", (await Promise.all(tous.map((p) => jusqua(async () => (await texte(p, "#numero")) === "Manche 2 sur 5" && Boolean(await p.$("#theme")))))).every(Boolean));

// ---------- Des joueurs s'en vont pendant l'écoute ----------
await toutChoisir(); await rangerOrdre(elio, [zoe, lea, max, elio], max); depart = await attendreDepart(); await jusquA(depart, 2);
await deuxFois(zoe, "#quitter"); ancien = depart; depart = await attendreDepart(ancien);
ok("le joueur à l'affiche s'en va : on passe au morceau d'après", await jusqua(async () => (await titre(lea)) === "Été 97" && (await texte(lea, "#numero")) === "Morceau 1 sur 3", 3000), [await titre(lea), await texte(lea, "#numero")]);
await deuxFois(max, "#quitter"); ok("à deux : l'hôte est invité à revenir au salon", await jusqua(async () => (await texte(elio, "#consigne")).includes("au moins 3 joueurs") && (await texte(elio, "#suite")) === "Revenir au salon"), await texte(elio, "#consigne"));
await pause(900); await elio.click("#suite"); await elio.waitForSelector("#code-salle"); await pause(300); const h = Date.now(); await pause(500);
ok("quitter le concert coupe la musique", (await elio.evaluate((h) => Math.max(...window.mesures.filter(([t]) => t > h).map(([, f]) => f)), h)) < 0.01);
const max2 = await b.entrer(cM, code, "Max"), zoe2 = await b.entrer(cZ, code, "Zoé"); tous = [elio, lea, max2, zoe2];

// ---------- Chacun son téléphone ----------
await regler(elio, "chacun"); await elio.click("#moins"); await b.lancer(elio, tous); await toutChoisir(); await rangerOrdre(elio, [lea, max2, zoe2, elio], max2); depart = await attendreDepart(); await jusquA(depart, 5);
const heures = await Promise.all([elio, lea, zoe2].map((p) => premiere(p, depart)));
ok("chacun son téléphone : tous jouent, ensemble", heures.every((t) => Math.abs(t) < 0.15) && (await Promise.all([elio, lea, zoe2].map((p) => force(p, depart, 0.5, 4.5)))).every(sonNet), JSON.stringify([heures, await Promise.all([elio, lea, zoe2].map((p) => p.evaluate(() => [window.table?.state, window.mesures.length, document.querySelector("#activer")?.hidden, document.querySelector("#consigne").textContent])))]));
await lea.reload(); await lea.waitForSelector("#avant"); ok("un invité qui recharge doit rallumer le sien", await jusqua(() => lea.isVisible("#activer")) && !(await lea.isVisible("#suite")));
await lea.click("#activer"); await pause(900); ok("et l'entend de nouveau", (await lea.evaluate(() => window.mesures.at(-1)[1])) > 0.4);
cZ.itunes.panneSon = true; await zoe2.reload(); await zoe2.waitForSelector("#avant"); await zoe2.click("#activer");
ok("son en panne chez un invité : lui seul le voit", await jusqua(async () => (await texte(zoe2, "#consigne")) === "Cet extrait ne se charge pas.") && (await texte(lea, "#consigne")) === "", await texte(zoe2, "#consigne")); cZ.itunes.panneSon = false;

// ---------- L'imposteur s'en va, puis l'hôte ----------
await deuxFois(max2, "#quitter"); ok("l'imposteur s'en va : l'hôte peut relancer", await jusqua(async () => (await texte(elio, "#consigne")).includes("relance une manche") && (await texte(elio, "#suite")) === "Manche suivante"), await texte(elio, "#consigne"));
await elio.click("#suite"); await Promise.all([elio, lea, zoe2].map((p) => p.waitForSelector("#theme"))); tous = [elio, lea, zoe2]; await toutChoisir();
await rangerOrdre(elio, [lea, zoe2, elio], zoe2); depart = await attendreDepart(); await jusquA(depart, 3); await cE.couper();
ok("l'hôte disparaît : on peut prendre sa place", await b.voit(lea, "#bandeau", "Devenir", 15000)); await lea.click("#bandeau button");
ok("le nouvel hôte a les commandes", await jusqua(async () => await lea.isVisible("#suite") && await lea.isEnabled("#reecouter")));
await lea.click("#suite"); ancien = depart; depart = await attendreDepart(ancien); ok("et mène la suite", await jusqua(async () => (await titre(zoe2)) === "Croissant de lune" && !(await voile(zoe2)), 3000), await titre(zoe2));
await cE.retablir(); await jusqua(async () => (await titre(elio)) === "Croissant de lune", 40000);

// ---------- L'ordre est vraiment tiré au hasard ----------
const tirages = await lea.evaluate(async () => { // dans une salle à part, sans téléphone pour donner les départs
  const { lancerEcoute } = await import("./ecoute.js"), { lire, ecrire } = await import("./base.js"), ids = ["a", "b", "c", "d"], vus = [], chemin = "salles/ZZZZ";
  await ecrire(chemin, { hote: "a", joueurs: Object.fromEntries(ids.map((id, i) => [id, { pseudo: id, arrivee: i + 1 }])), manche: { numero: 1, chansons: Object.fromEntries(ids.map((id) => [id, { titre: id }])) } });
  for (let i = 0; i < 60; i++) { await ecrire(`${chemin}/manche/ecoute`, null); await lancerEcoute("ZZZZ", await lire(chemin)); vus.push(Object.values((await lire(`${chemin}/manche/ecoute`)).ordre)); }
  const refus = await lancerEcoute("ZZZZ", await lire(chemin)); await ecrire(chemin, null); return { vus, relance: refus.fait };
});
const enTete = ["a", "b", "c", "d"].map((id) => tirages.vus.filter(([un]) => un === id).length); ok("ordre de passage au hasard, chaque joueur une fois", enTete.every((n) => n >= 6) && tirages.vus.every((o) => new Set(o).size === 4), enTete);
ok("une écoute déjà lancée ne se relance pas", tirages.relance === false);

// ---------- Dernière manche ----------
await lea.evaluate(async (code) => { const { modifier } = await import("./base.js"); await modifier(`salles/${code}`, { "reglages/manches": 1, "manche/ecoute/rang": 2, "manche/ecoute/depart": Date.now() - 20000 }); }, code);
ok("dernière manche finie : retour au salon", await jusqua(async () => (await texte(lea, "#suite")) === "Revenir au salon" && await lea.isEnabled("#suite")), await texte(lea, "#suite")); await pause(900); await lea.click("#suite"); await lea.waitForSelector("#code-salle");
await b.sansErreur(tous); await b.bilan(nav, base, site);
