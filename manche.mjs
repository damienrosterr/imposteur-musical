// Contrôle des thèmes et des rôles : node manche.mjs /chemin/vers/les/fichiers
import * as b from "./banc.mjs";
import { readFileSync } from "node:fs";
const { ok, jusqua, texte, deuxFois, lancer } = b;
const dossier = process.argv[2], site = await b.servirSite(dossier), base = await b.lancerBase(), nav = await b.ouvrirNavigateur();
const PAIRES = readFileSync(dossier + "/themes.txt", "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("|").map((x) => x.trim()));

const cE = await b.tel(nav), cL = await b.tel(nav), cM = await b.tel(nav), cZ = await b.tel(nav);
const elio = await b.creer(cE, "Elio"), { code } = elio, salle = async () => (await base.valeur()).salles[code];
const lea = await b.entrer(cL, code, "Léa"), max = await b.entrer(cM, code, "Max"), zoe = await b.entrer(cZ, code, "Zoé");
const tous = [elio, lea, max, zoe];
ok("au moins 40 paires, toutes lisibles", PAIRES.length >= 40 && PAIRES.every((p) => p.length === 3 && p.every(Boolean)) && (await texte(elio, "#themes")).startsWith(`${PAIRES.length} paires`), await texte(elio, "#themes"));

await lancer(elio, tous);
let { manche } = await salle();
const themes = async () => Promise.all(tous.map((p) => texte(p, "#theme")));
const imposteur = tous.find((p) => p.moi === manche.imposteur), innocents = tous.filter((p) => p !== imposteur);
ok("un imposteur parmi les joueurs", Boolean(imposteur));
ok("il a le faux thème, tous les autres le vrai", (await texte(imposteur, "#theme")) === manche.faux && (await Promise.all(innocents.map((p) => texte(p, "#theme")))).every((t) => t === manche.vrai), JSON.stringify([manche, await themes()]));
ok("la paire vient bien du fichier", PAIRES.some(([v, f, i]) => v === manche.vrai && f === manche.faux && i === manche.indice));

// Rien d'autre ne doit distinguer l'écran de l'imposteur : on compare toute la page, thème et hôte mis à part.
const page = async (p) => (await p.evaluate(() => document.documentElement.outerHTML)).replaceAll(manche.vrai, "THÈME").replaceAll(manche.faux, "THÈME").replace(/<title>.*?<\/title>/, "").replace(/ style="[^"]*"/g, "");
const invites = [lea, max, zoe].filter((p) => p !== imposteur);
if (imposteur !== elio) ok("mode faux thème : écran de l'imposteur identique aux autres", (await page(imposteur)) === (await page(invites[0])));
else ok("mode faux thème : l'hôte imposteur ne voit aucun indice", !/tu es l.imposteur|indice/i.test(await elio.innerText("main")));
ok("personne ne lit « tu es l'imposteur »", (await Promise.all(tous.map((p) => p.innerText("main")))).every((t) => !/tu es l.imposteur/i.test(t)));

// La buée
const part = (p) => p.$eval("#buee", (t) => { const d = t.getContext("2d").getImageData(0, 0, t.width, t.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] === 0) n++; return n / (d.length / 4); });
ok("avant de frotter, le miroir cache tout", (await part(lea)) === 0, await part(lea));
const g = await lea.$eval("#buee", (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), doigt = await cL.newCDPSession(lea);
const appuyer = (type, x, y) => doigt.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: g[0] + x * g[2], y: g[1] + y * g[3] }] });
await appuyer("touchStart", 0.15, 0.5); for (let i = 1; i <= 10; i++) await appuyer("touchMove", 0.15 + 0.07 * i, 0.5); await appuyer("touchEnd");
const ouvert = await part(lea); ok("frotter découvre une partie du miroir", ouvert > 0.12 && ouvert < 0.5, ouvert);
ok("frotter ne fait pas défiler la page", (await lea.evaluate(() => scrollY)) === 0);
ok("la buée revient toute seule", await jusqua(async () => (await part(lea)) === 0, 6500), await part(lea));
await lea.click("#essuyer"); ok("tout essuyer", await jusqua(async () => (await part(lea)) > 0.97, 1500), await part(lea));

// La manche suivante
await b.autreManche(elio); await b.pause(300);
ok("manche suivante : autre thème, numéro affiché", (await salle()).manche.vrai !== manche.vrai && (await texte(max, "#numero")) === "Manche 2 sur 5", await texte(max, "#numero"));
ok("et miroir de nouveau embué", await jusqua(async () => (await part(lea)) === 0, 300), await part(lea));
ok("seul l'hôte a les commandes", !(await lea.isVisible("#ecouter")) && !(await lea.isVisible("#suivante")) && !(await lea.isVisible("#retour")) && await elio.isVisible("#retour"));

// Garder son rôle
const avant = await texte(max, "#theme");
await max.reload(); await max.waitForSelector("#theme"); await b.pause(200); ok("recharger garde le thème", (await texte(max, "#theme")) === avant);
await cM.couper(); await b.pause(600); await cM.retablir(); await b.pause(800); ok("coupure réseau : même thème", (await texte(max, "#theme")) === avant);
await max.close(); const max2 = await b.accueil(await b.tel(nav), b.ADRESSE_JEU + "#" + code); await max2.fill("#pseudo", "Max"); await max2.click("#rejoindre"); await max2.click("#reprendre"); await max2.waitForSelector("#theme");
ok("place reprise sur un autre téléphone : même thème", (await texte(max2, "#theme")) === avant); max2.moi = max.moi; tous[2] = max2;

// Mode « imposteur annoncé »
await deuxFois(elio, "#retour"); await elio.waitForSelector("#code-salle"); await elio.evaluate(() => document.querySelector('input[value="annonce"]').click());
await lancer(elio, tous); ({ manche } = await salle());
const annonce = tous.find((p) => p.moi === manche.imposteur);
ok("mode annoncé : l'imposteur le sait et n'a que l'indice", (await texte(annonce, "#intitule")).startsWith("Tu es l’imposteur") && (await texte(annonce, "#theme")).toLowerCase() === manche.indice.toLowerCase() && !(await annonce.innerText("main")).includes(manche.vrai), await annonce.innerText("main"));
ok("les autres ont le vrai thème", (await Promise.all(tous.filter((p) => p !== annonce).map((p) => texte(p, "#theme")))).every((t) => t === manche.vrai));
ok("retour au salon puis relance : on repart à la manche 1", manche.numero === 1);

// Une longue soirée : jamais deux fois la même paire, et un hasard équitable
await deuxFois(elio, "#retour"); await elio.waitForSelector("#code-salle"); await cZ.couper(); await b.pause(500);
const soiree = await elio.evaluate(async ([code, n]) => {
  const { nouvelleManche } = await import("./manche.js"), { lire } = await import("./base.js"), vus = [];
  for (let i = 0; i < n; i++) { await nouvelleManche(code, await lire(`salles/${code}`)); const m = (await lire(`salles/${code}/manche`)); vus.push([m.vrai, m.imposteur]); }
  return { vus, joues: Object.values(await lire(`salles/${code}/themesJoues`)) };
}, [code, PAIRES.length + 10]);
const uniques = PAIRES.length, dejaSortis = soiree.joues.length - soiree.vus.length;
ok("aucun thème ne revient avant d'avoir épuisé la liste", new Set(soiree.joues.slice(0, uniques)).size === uniques, new Set(soiree.joues.slice(0, uniques)).size + " sur " + uniques);
ok("liste épuisée : on recommence sans reprendre un thème récent", soiree.joues.slice(uniques).every((t, i) => !soiree.joues.slice(uniques + i - 20, uniques + i).includes(t)) && dejaSortis >= 0);
const parJoueur = tous.map((p) => soiree.vus.filter(([, i]) => i === p.moi).length);
ok("l'imposteur change au hasard, jamais un absent", parJoueur[3] === 0 && parJoueur.slice(0, 3).every((n) => n > 10), parJoueur);
await cZ.retablir(); await b.pause(500);

// L'imposteur s'en va
await deuxFois(elio, "#retour"); await elio.waitForSelector("#code-salle"); await elio.evaluate(() => document.querySelector('input[value="faux-theme"]').click()); await b.pause(200);
await lancer(elio, tous); const parti = (await salle()).manche.imposteur, qui = tous.find((p) => p.moi === parti);
await deuxFois(qui, "#quitter");
const chef = qui === elio ? lea : elio;
ok("imposteur parti : l'hôte est prévenu et peut relancer", await jusqua(async () => (await texte(chef, "#consigne")).includes("a quitté la salle") && await chef.isVisible("#suivante") && !(await chef.isVisible("#ecouter")), 2500), await texte(chef, "#consigne"));
await b.pause(900); await chef.click("#suivante"); await b.pause(400); ok("la nouvelle manche a un imposteur présent", Boolean((await salle()).joueurs[(await salle()).manche.imposteur]) && !(await texte(chef, "#consigne")).includes("a quitté"));

// Une nouvelle salle le même soir, avec le même téléphone
const chef2 = await b.creer(cL, "Léa");
const vusIci = await chef2.evaluate(() => JSON.parse(localStorage.getItem("imposteur-musical-themes")).map(([t]) => t));
ok("le téléphone retient les thèmes de la soirée", vusIci.length >= 4 && vusIci.every((t) => PAIRES.some(([v]) => v === t)), vusIci.length);
await b.sansErreur([...tous, chef2]); await b.bilan(nav, base, site);
