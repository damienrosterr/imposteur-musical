import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fork, execSync } from "node:child_process";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { extname, join } from "node:path";
import { imiterItunes } from "./imiter-itunes.mjs";
const ICI = import.meta.dirname, SDK = "13.4.0";
const { chromium } = createRequire(execSync("npm root -g").toString().trim() + "/")("playwright");
const WebSocket = createRequire(ICI + "/bdd/")("ws");
export const HOTE = "imposteur-musical-default-rtdb.europe-west1.firebasedatabase.app";
export const ADRESSE_JEU = "http://localhost:8080/imposteur-musical/";
export const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Sert un dossier comme GitHub Pages.
export function servirSite(dossier) {
  const types = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".txt": "text/plain; charset=utf-8" };
  const s = createServer((q, r) => {
    let f = new URL(q.url, "http://x").pathname.replace(/^\/imposteur-musical/, ""); if (!f || f === "/") f = "/index.html";
    let corps; try { corps = readFileSync(join(dossier, f)); } catch { r.writeHead(404); return r.end("404"); }
    const etag = '"' + createHash("md5").update(corps).digest("hex") + '"', t = { "content-type": types[extname(f)] ?? "application/octet-stream", "cache-control": "max-age=600", etag };
    if (q.headers["if-none-match"] === etag) { r.writeHead(304, t); return r.end(); }
    r.writeHead(200, t); r.end(corps);
  });
  return new Promise((ok) => s.listen(8080, () => ok(s)));
}

// Démarre une base vide. « regles » : par défaut celles du jeu.
export function lancerBase(regles = readFileSync(ICI + "/regles.json", "utf8")) {
  const p = fork(ICI + "/bdd/bdd.js", [HOTE, regles], { silent: true });
  let numero = 0; const attentes = new Map(); p.on("message", (m) => { attentes.get(m.numero)(m.valeur); attentes.delete(m.numero); });
  const base = { valeur: () => new Promise((ok) => { attentes.set(++numero, ok); p.send({ numero }); }), arreter: () => new Promise((ok) => { p.once("exit", ok); p.send("stop"); }) };
  return new Promise((ok) => p.stdout.on("data", (d) => String(d).includes("prête") && ok(base)));
}

export const ouvrirNavigateur = () => chromium.launch();

// Un appareil (téléphone ou ordinateur). Un onglet de plus = un joueur de plus, l'identité étant gardée par onglet.
export async function appareil(nav, options = {}) {
  const c = await nav.newContext(options), libre = { "access-control-allow-origin": "*" };
  const css = [["Jersey 10", 400], ["Jersey 15", 400]].map(([n, g]) => { const d = n.toLowerCase().replaceAll(" ", "-"); return `@font-face{font-family:"${n}";font-weight:${g};src:url(https://fonts.gstatic.com/${d}/files/${d}-latin-${g}-normal.woff2)}`; }).join("");
  const nom = (r) => new URL(r.request().url()).pathname;
  await c.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css", headers: libre, body: css }));
  await c.route("https://fonts.gstatic.com/**", (r) => r.fulfill({ contentType: "font/woff2", headers: libre, body: readFileSync(ICI + "/node_modules/@fontsource" + nom(r)) }));
  await c.route(`https://www.gstatic.com/firebasejs/${SDK}/*`, (r) => r.fulfill({ contentType: "text/javascript", headers: libre, body: readFileSync(ICI + "/node_modules/firebase/" + nom(r).split("/").pop()) }));
  // La fausse base ne connaît que les WebSockets : on empêche Firebase de se rabattre sur son autre mode de liaison.
  await c.addInitScript(() => { const ranger = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (!k.includes("previous_websocket_failure")) ranger.call(this, k, v); }; });
  await c.addInitScript(ecouterAuxPortes);
  let coupe = false; const liens = new Set(), mortes = new Set();
  await c.routeWebSocket((u) => u.hostname === HOTE, (ws) => {
    if (coupe) return ws.close({ code: 1011 });
    const u = new URL(ws.url()), vers = new WebSocket("ws://localhost:5055" + u.pathname + u.search), attente = [];
    const fermer = () => ws.close().catch(() => {}); let morte = false;
    vers.on("open", () => attente.splice(0).forEach((m) => vers.send(m))); vers.on("message", (d) => morte || ws.send(d.toString())); vers.on("close", () => morte || fermer()); vers.on("error", fermer);
    ws.onMessage((m) => morte || (vers.readyState === 1 ? vers.send(m) : attente.push(m))); ws.onClose(() => morte || vers.close());
    const lien = () => { vers.close(); fermer(); }; liens.add(lien);
    lien.figer = () => { morte = true; liens.delete(lien); mortes.add(vers); };
  });
  // Liaison à moitié morte : figer() bloque tout sans prévenir personne, expirer() dit enfin au serveur que c'est fini.
  c.figer = () => [...liens].forEach((l) => l.figer()); c.expirer = () => { mortes.forEach((v) => v.close()); mortes.clear(); };
  // Mode avion, puis retour du réseau : les pages sont prévenues, comme sur un vrai téléphone.
  c.couper = async () => { coupe = c.horsLigne = true; await c.setOffline(true); liens.forEach((f) => f()); liens.clear(); };
  c.retablir = async () => { coupe = c.horsLigne = false; await c.setOffline(false); };
  await imiterItunes(c);
  return c;
}

// Dans la page : mesure ce qui sort vraiment des haut-parleurs (Web Audio). « mesures » : [heure, force de 0 à 1], toutes les 20 ms.
function ecouterAuxPortes() {
  window.mesures = [];
  const brancher = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (vers, ...suite) {
    if (vers instanceof AudioDestinationNode && !(vers.context instanceof OfflineAudioContext)) {
      const c = vers.context;
      if (!c.oreille) {
        c.oreille = c.createAnalyser(); c.oreille.fftSize = 1024; brancher.call(c.oreille, vers);
        const points = new Float32Array(1024);
        setInterval(() => { c.oreille.getFloatTimeDomainData(points); window.mesures.push([Date.now(), c.state === "running" ? Math.max(...points.map(Math.abs)) : 0]); }, 20);
      }
      return brancher.call(this, c.oreille);
    }
    return brancher.call(this, vers, ...suite);
  };
}

// Ouvre le jeu dans un nouvel onglet. « p.journal » recueille les erreurs.
export async function ouvrir(c, adresse = ADRESSE_JEU) {
  const p = await c.newPage(); p.journal = [];
  p.on("pageerror", (e) => p.journal.push(e.message)); p.on("console", (m) => ["error", "warning"].includes(m.type()) && p.journal.push(m.text()));
  await p.goto(adresse); return p;
}

// ---------- Raccourcis communs aux contrôles ----------

const rates = [];
export const ok = (nom, vrai, detail = "") => { console.log(vrai ? "✓" : "✗ RATÉ", nom, vrai ? "" : detail); if (!vrai) rates.push(nom); };
export const jusqua = async (essai, ms = 4000) => { const fin = Date.now() + ms; while (Date.now() < fin) { try { if (await essai()) return true; } catch {} await pause(50); } return false; };
export const tel = (nav, options = {}) => appareil(nav, { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...options });
export const accueil = async (c, a) => { const p = await ouvrir(c, a); await p.waitForSelector("#pseudo"); return p; };
export const quiEst = (p) => p.evaluate(() => JSON.parse(sessionStorage.getItem("imposteur-musical")).id);
export const creer = async (c, nom) => { const p = await accueil(c); await p.fill("#pseudo", nom); await p.click("#creer"); await p.waitForSelector("#joueurs"); p.moi = await quiEst(p); p.nom = nom; p.code = p.url().split("#")[1]; return p; };
export const demander = async (c, code, nom) => { const p = await accueil(c); await p.fill("#pseudo", nom); await p.fill("#code", code); await p.click("#rejoindre"); return p; };
export const entrer = async (c, code, nom) => { const p = await demander(c, code, nom); await p.waitForSelector("#joueurs"); p.moi = await quiEst(p); p.nom = nom; return p; };
export const texte = (p, s) => p.$eval(s, (e) => e.hidden ? "" : e.textContent.replaceAll("\u00a0", " "));
export const voit = (p, s, t, ms) => jusqua(async () => (await texte(p, s)).includes(t), ms);
export const deuxFois = async (p, s) => { await p.click(s); await pause(400); await p.click(s); };
export const lancer = async (h, tous) => { await h.click("#lancer"); await Promise.all(tous.map((p) => p.waitForSelector("#theme"))); await pause(150); };
export const autreManche = (h) => h.evaluate(async (code) => { const { nouvelleManche } = await import("./manche.js"), { lire } = await import("./base.js"); await nouvelleManche(code, await lire(`salles/${code}`)); }, h.url().split("#")[1]);
// Saute le choix des chansons et l'écoute : le dernier morceau vient de finir. « ordre » : les pages, dans l'ordre de passage.
const PRETES = [["Minuit passé", "Les Néons Fatigués", 101, 0], ["Été 97", "Mademoiselle Cobalt", 102, 2], ["Croissant de lune", "DJ Baguette", 103, 2], ["Poursuite", "The Midnight Heist", 106, 2], ["Le Dernier Tram", "Les Néons Fatigués", 101, 3], ["Rue des Lilas", "Mademoiselle Cobalt", 102, 0], ["Pont de pierre", "Kiddo Garonne", 104, 2], ["Sans filtre", "Vraiment Tout Cru", 105, 0], ["Étude de nuit n° 1", "Orchestre du Vieux Port", 108, 0], ["Escape Through the Old Town Rooftops at Four in the Morning", "The Midnight Heist", 106, 1]];
export const finDEcoute = (h, ordre, imposteur) => h.evaluate(async ([code, ids, imposteur, pretes]) => {
  const { modifier } = await import("./base.js");
  const chansons = Object.fromEntries(ids.map((id, i) => { const [titre, artiste, n, k] = pretes[i]; return [id, { titre, artiste, pochette: `https://is1-ssl.mzstatic.com/image/thumb/Music/${n}-${k}.jpg/100x100bb.jpg`, extrait: `https://audio-ssl.itunes.apple.com/itunes-assets/${n * 1000 + k * 2}.m4a`, lien: `https://music.apple.com/fr/album/${n}?i=${n * 1000 + k * 2}` }]; }));
  await modifier(`salles/${code}/manche`, { chansons, ecoute: { ordre: ids, rang: ids.length - 1, depart: Date.now() - 20000 }, imposteur });
}, [h.url().split("#")[1], ordre.map((p) => p.moi), imposteur.moi, PRETES]);
export const auVote = async (h, tous, imposteur) => { await finDEcoute(h, tous, imposteur); await jusqua(async () => (await texte(h, "#suite")) === "Passer au vote" && await h.isEnabled("#suite")); await pause(900); await h.click("#suite"); await Promise.all(tous.map((p) => p.waitForSelector("#suspects"))); };
export const accuser = async (p, qui) => { await p.click(`.suspect[data-id="${qui.moi}"] input`); await p.click("#accuser"); };
export const titres = (p) => p.$$eval("#bac .disque", (l) => l.map((e) => e.querySelector(".titre").textContent + " / " + e.querySelector(".artiste").textContent));
export const chercher = async (p, quoi) => { await p.fill("#recherche", quoi); await p.press("#recherche", "Enter"); await jusqua(async () => !(await texte(p, "#message")).startsWith("Je fouille")); };
export const toucher = (p, titre, artiste = "") => p.locator("#bac .disque", { hasText: titre }).filter({ hasText: artiste }).first().click();
export const choisir = async (p, quoi, titre = quoi, artiste = "") => { await chercher(p, quoi); await toucher(p, titre, artiste); await p.click("#valider"); };
export const etats = (p) => p.$$eval("#joueurs .place", (l) => l.map((e) => e.querySelector(".pseudo").textContent + "=" + e.querySelector(".note").textContent.replaceAll("\u00a0", " ")).join());
export const cacher = (p, oui) => p.evaluate((oui) => { if (oui) Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); else delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); }, oui);
export const sansErreur = async (pages) => { const vues = pages.filter((p) => !p.isClosed()); const textes = await Promise.all(vues.map((p) => p.$eval("#souci", (e) => e.hidden ? "" : e.textContent))); ok("aucune erreur affichée", textes.every((t) => t === ""), textes.join(" | ")); };
export const bilan = async (nav, base, site) => { console.log(rates.length ? "RATÉS : " + rates.join(" | ") : "Tout passe."); await nav.close(); await base.arreter(); site.close(); };
