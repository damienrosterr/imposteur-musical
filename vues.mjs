// Les images du guide de l'étape 6 : node vues.mjs /chemin/vers/les/fichiers
import * as b from "./banc.mjs";
const { pause, accuser } = b;
const site = await b.servirSite(process.argv[2]), base = await b.lancerBase(), nav = await b.ouvrirNavigateur();
const [c1, c2, c3] = [await b.tel(nav), await b.tel(nav), await b.tel(nav)], vue = (p, n) => p.screenshot({ path: `vues/${n}.png` });
const elio = await b.creer(c1, "Elio"), { code } = elio, lea = await b.entrer(c2, code, "Léa"), max = await b.entrer(c3, code, "Max"), tous = [elio, lea, max];
await b.lancer(elio, tous); await b.finDEcoute(elio, tous, max); await b.jusqua(async () => (await b.texte(elio, "#suite")) === "Passer au vote" && await elio.isEnabled("#suite")); await elio.click("#activer"); await pause(1500); await vue(elio, "g1");
await elio.click("#suite"); await elio.waitForSelector("#suspects"); await elio.click(`.suspect[data-id="${max.moi}"] input`); await elio.evaluate(() => scrollTo(0, 130)); await pause(1500); await vue(elio, "g2"); await elio.click("#accuser");
await accuser(lea, max); await accuser(max, lea); await b.jusqua(async () => (await base.valeur()).salles[code].manche.vote.clos);
const { heure } = (await base.valeur()).salles[code].manche.vote.clos; await pause(heure + 5500 - Date.now()); await vue(lea, "g3"); await pause(heure + 9000 - Date.now()); await vue(max, "g4");
const { vrai, vote } = (await base.valeur()).salles[code].manche; await max.click(`#propositions label:nth-child(${Object.values(vote.clos.propositions).indexOf(vrai) + 1})`); await max.click("#valider"); await pause(500); await elio.evaluate(() => scrollTo(0, 9999)); await pause(300); await vue(elio, "g5");
await elio.evaluate(async ([code, a, c, d]) => { const { modifier } = await import("./base.js"); await modifier(`salles/${code}/joueurs`, { [`${a}/score`]: 4, [`${c}/score`]: 5, [`${d}/score`]: 1 }); }, [code, elio.moi, lea.moi, max.moi]);
await b.deuxFois(elio, "#terminer"); await elio.waitForSelector("#rejouer"); await pause(700); await vue(elio, "g6");
await b.sansErreur(tous); await b.bilan(nav, base, site);
