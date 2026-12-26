// Contrôle du salon : node salon.mjs /chemin/vers/les/fichiers
import * as b from "./banc.mjs";
const { ok, jusqua, voit, deuxFois, demander, entrer } = b;
const site = await b.servirSite(process.argv[2]), base = await b.lancerBase(), nav = await b.ouvrirNavigateur();
const noms = (p) => p.$$eval("#joueurs .pseudo", (l) => l.map((e) => e.textContent).join());
const note = (p, nom) => p.$$eval("#joueurs .place", (l, nom) => l.find((e) => e.querySelector(".pseudo")?.textContent === nom)?.querySelector(".note").textContent, nom);
const [cA, cB, cC] = [await b.tel(nav), await b.tel(nav), await b.tel(nav)];

const elio = await b.creer(cA, "Elio"), { code } = elio, salle = async () => (await base.valeur())?.salles?.[code];
ok("créer : code et rôle d'hôte", /^[B-Z]{4}$/.test(code) && await note(elio, "Elio") === "toi, hôte");
ok("code inconnu refusé", await voit(await demander(cB, "TEST", "Léa"), "#alerte-code", "Aucune salle"));
const lea = await entrer(cB, code.toLowerCase(), "Léa"); ok("rejoindre, en direct", await jusqua(async () => await noms(elio) === "Elio,Léa"));
ok("pseudo déjà pris refusé", await voit(await demander(cC, code, "lea"), "#alerte-pseudo", "déjà dans la salle"));
const max = await entrer(cC, code, "Max");
await elio.click("#plus"); ok("réglages en direct", await voit(lea, "#a-lire", "6"));
await elio.click("#lancer"); ok("lancer : tous changent d'écran", await jusqua(async () => await lea.$("#theme")));
await lea.reload(); await lea.waitForSelector("#quitter"); ok("recharger en pleine partie y ramène", Boolean(await lea.$("#theme")));
await elio.evaluate(async (code) => (await import("./manche.js")).revenirAuSalon(code), code); await lea.waitForSelector("#code-salle");
await cB.couper(); ok("coupure : vue par les autres et par soi", await jusqua(async () => await note(elio, "Léa") === "absent", 6000) && await voit(lea, "#bandeau", "Pas de connexion", 5000));
await cB.retablir(); ok("réseau revenu", await jusqua(async () => await note(elio, "Léa") === "", 40000));
await cA.couper(); ok("hôte disparu : on propose son rôle", await voit(max, "#bandeau", "Devenir", 15000));
await max.click("#bandeau button"); ok("rôle repris", await jusqua(async () => await note(max, "Max") === "toi, hôte"));
await cA.retablir(); ok("l'ancien hôte revient en joueur", await jusqua(async () => await note(elio, "Elio") === "toi", 40000));
await lea.close(); const lea2 = await demander(await b.tel(nav), code, "Léa"); await lea2.click("#reprendre"); await lea2.waitForSelector("#joueurs");
ok("onglet fermé : place reprise sans doublon", await noms(lea2) === "Elio,Léa,Max");
await deuxFois(max, "#joueurs .place:nth-child(2) .retirer"); ok("joueur retiré, et prévenu", await voit(lea2, "#nouvelle", "retiré"));
await deuxFois(max, "#quitter"); ok("l'hôte quitte : le rôle passe", await jusqua(async () => await note(elio, "Elio") === "toi, hôte"));
await deuxFois(elio, "#quitter"); ok("dernier parti : salle effacée", await jusqua(async () => !(await salle())));
await b.sansErreur([elio, max, lea2]); await b.bilan(nav, base, site);
