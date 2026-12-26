// Les images du guide de l'étape 5 : node vues.mjs /chemin/vers/les/fichiers
import * as b from "./banc.mjs";
const { choisir, pause, jusqua } = b;
const site = await b.servirSite(process.argv[2]), base = await b.lancerBase(), nav = await b.ouvrirNavigateur();
const [c1, c2, c3] = [await b.tel(nav), await b.tel(nav), await b.tel(nav)], vue = (p, n) => p.screenshot({ path: `vues/${n}.png` });
const elio = await b.creer(c1, "Elio"), { code } = elio, ecoute = async () => (await base.valeur()).salles[code].manche.ecoute;
const lea = await b.entrer(c2, code, "Léa"), max = await b.entrer(c3, code, "Max"), tous = [elio, lea, max];
await pause(1500); await elio.evaluate(() => scrollTo(0, 9999)); await pause(250); await vue(elio, "g1");
await b.lancer(elio, tous); await choisir(elio, "minuit", "Minuit passé"); await choisir(lea, "été 97", "Été 97"); await choisir(max, "croissant", "Croissant de lune");
await jusqua(() => elio.isVisible("#ecouter")); await elio.evaluate(() => scrollTo(0, 9999)); await pause(300); await vue(elio, "g2");
await elio.evaluate(async ([code, ordre]) => { const { modifier } = await import("./base.js"); await modifier(`salles/${code}/manche`, { ecoute: { ordre, rang: 0 } }); }, [code, [lea, max, elio].map((p) => p.moi)]);
let d; await jusqua(async () => (d = (await ecoute())?.depart)); await pause(d + 1000 + 3300 - Date.now()); await vue(elio, "g3"); await vue(max, "g4");
await elio.reload(); await elio.waitForSelector("#activer:visible"); await pause(900); await vue(elio, "g5"); await elio.click("#activer"); await pause(600);
for (let i = 0; i < 2; i++) { await elio.click("#suite"); await pause(2600); } d = (await ecoute()).depart; await pause(d + 1000 + 15900 - Date.now()); await vue(elio, "g6");
await b.sansErreur(tous); await b.bilan(nav, base, site);
