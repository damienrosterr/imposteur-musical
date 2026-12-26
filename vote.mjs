// Contrôle du vote, du verdict, des points et du podium : node vote.mjs /chemin/vers/les/fichiers
import * as b from "./banc.mjs";
const { ok, jusqua, texte, deuxFois, pause, auVote, accuser } = b;
const site = await b.servirSite(process.argv[2]), base = await b.lancerBase(), nav = await b.ouvrirNavigateur();
const [cE, cL, cM, cZ] = [await b.tel(nav), await b.tel(nav), await b.tel(nav), await b.tel(nav)];
const elio = await b.creer(cE, "Elio"), { code } = elio, salle = async () => (await base.valeur())?.salles?.[code], vote = async () => (await salle())?.manche?.vote;
const lea = await b.entrer(cL, code, "Léa"), max = await b.entrer(cM, code, "Max"); let zoe = await b.entrer(cZ, code, "Zoé");
let tous = [elio, lea, max, zoe];
const partout = async (pages, essai, ms = 4000) => (await Promise.all(pages.map((p) => jusqua(() => essai(p), ms)))).every(Boolean);
const rouges = (p) => p.$$eval(".principale", (l) => l.filter((e) => e.offsetHeight).length);
const tableau = (p) => p.$$eval("#classement .classe", (l) => l.map((e) => [".rang", ".pseudo", ".note", ".gain"].map((s) => e.querySelector(s).textContent).join("|") + "|" + parseInt(e.querySelector(".total").textContent)));
const verite = async (sauf = []) => { await jusqua(async () => (await vote())?.clos); const { heure } = (await vote()).clos; await pause(heure + 7300 - Date.now()); };
const force = async (p, h1, h2) => Math.max(0, ...(await p.evaluate(() => window.mesures)).filter(([h]) => h >= h1 && h <= h2).map(([, f]) => f));
const regler = (h, valeur) => h.evaluate((v) => document.querySelector(`input[value="${v}"]`).click(), valeur);

// ---------- Le débat ----------
await b.lancer(elio, tous); await b.finDEcoute(elio, tous, max);
ok("dernier morceau fini : l'hôte peut passer au vote", await jusqua(async () => (await texte(elio, "#suite")) === "Passer au vote" && await elio.isEnabled("#suite")) && await b.voit(lea, "#consigne", "Elio va ouvrir le vote") && !(await lea.isVisible("#suite")));
await auVote(elio, tous, max); let { manche } = await salle();
ok("chacun voit tous les choix, avec le lien Apple Music", (await Promise.all(tous.map((p) => p.$$eval(".suspect", (l) => l.length === 4 && l.every((e) => e.querySelector(".titre").textContent && e.querySelector("img").src && e.querySelector(".apple").href.startsWith("https://music.apple.com/")))))).every(Boolean));
ok("on ne peut pas voter pour soi", (await Promise.all(tous.map(async (p) => !(await p.$(`.suspect[data-id="${p.moi}"] input`)) && (await p.$$(".suspect input")).length === 3))).every(Boolean));
const pareil = (p) => p.evaluate((moi) => { const m = document.querySelector("main").cloneNode(true); m.querySelectorAll(`canvas, [data-id="${moi}"] .designer`).forEach((e) => e.remove()); return m.textContent + m.className; }, p.moi);
const [vueMax, vueLea] = [await pareil(max), await pareil(lea)], sans = (t) => t.replace(/Max|Léa|Croissant de lune|DJ Baguette|Été 97|Mademoiselle Cobalt/g, "");
ok("rien ne distingue l'écran de l'imposteur", sans(vueMax) === sans(vueLea), vueMax + "\n" + vueLea);
ok("les thèmes ne sont pas à l'écran", !(await Promise.all(tous.map((p) => p.innerText("main")))).some((t) => t.includes(manche.vrai) || t.includes(manche.faux)));

// Réécouter
ok("seul l'hôte peut réécouter", (await elio.$$("button.pochette")).length === 4 && (await lea.$$("button.pochette")).length === 0 && (await texte(lea, "#aide")).includes("demande à Elio"));
await elio.click(`.suspect[data-id="${lea.moi}"] .pochette`); await jusqua(() => elio.$(`.suspect[data-id="${lea.moi}"][data-lecture="joue"]`)); const h0 = Date.now();
await pause(700); ok("la musique joue", (await force(elio, h0 + 200, h0 + 700)) > 0.4);
await elio.click(`.suspect[data-id="${max.moi}"] .pochette`); await jusqua(() => elio.$(`.suspect[data-id="${max.moi}"][data-lecture="joue"]`)); ok("une autre pochette la remplace", (await elio.$$('[data-lecture="joue"]')).length === 1);
await elio.click(`.suspect[data-id="${max.moi}"] .pochette`); await pause(300); const h1 = Date.now(); await pause(300); ok("un nouvel appui l'arrête", (await force(elio, h1, h1 + 300)) < 0.01 && !(await elio.$('[data-lecture="joue"]')));
cE.itunes.panneSon = true; await elio.click(`.suspect[data-id="${zoe.moi}"] .pochette`); ok("extrait en panne : c'est dit", await b.voit(elio, "#aide", "ne se charge pas")); cE.itunes.panneSon = false;
await elio.click(`.suspect[data-id="${zoe.moi}"] .pochette`); ok("et on peut réessayer", await jusqua(() => elio.$(`.suspect[data-id="${zoe.moi}"][data-lecture="joue"]`)));

// ---------- Le vote ----------
ok("sans choix, pas de touche pour voter", !(await lea.isVisible("#accuser")));
await lea.click(`.suspect[data-id="${zoe.moi}"] input`); ok("choisir : la touche dit qui l'on accuse", (await texte(lea, "#accuser")) === "Accuser Zoé" && (await rouges(lea)) === 1);
await lea.click("#accuser"); ok("vote envoyé, et caché sur son propre écran", await b.voit(lea, "#consigne", "Ton vote est dans l’urne") && !(await lea.$(".suspect input:checked")) && !(await lea.isVisible("#accuser")));
ok("les autres savent qu'elle a voté, pas pour qui", await b.voit(elio, "#compte", "1 sur 4") && (await b.etats(max)) === "Elio=Réfléchit…,Léa=A voté,Max=Réfléchit…,Zoé=Réfléchit…", await b.etats(max));
await lea.click("#changer"); ok("changer d'avis", await b.voit(elio, "#compte", "0 sur 4") && await jusqua(() => lea.isEnabled(`.suspect[data-id="${max.moi}"] input`))); await accuser(lea, max); await b.voit(elio, "#compte", "1 sur 4");
await lea.reload(); await lea.waitForSelector("#suspects"); ok("recharger garde son vote", await b.voit(lea, "#consigne", "dans l’urne"));
await accuser(zoe, max); await accuser(max, lea); await pause(300); ok("il manque un vote : rien n'est dévoilé", !(await vote()).clos && (await texte(lea, "#consigne")).endsWith("On attend Elio."), await texte(lea, "#consigne"));
await accuser(elio, max);

// ---------- Le verdict : démasqué, et il devine ----------
ok("dernier vote : tout le monde au verdict", await partout(tous, async (p) => (await texte(p, "#titre")) === "Le vote est clos")); const { heure } = (await vote()).clos;
await pause(300); const h2 = Date.now(); await pause(300); ok("la réécoute s'arrête", (await force(elio, h2, h2 + 300)) < 0.01);
ok("rien n'est dévoilé pendant le suspense", !(await Promise.all(tous.map((p) => p.innerText("main")))).some((t) => /Max|imposteur, c/.test(t)));
await pause(heure + 3800 - Date.now()); ok("puis l'accusé, partout en même temps", (await texte(lea, "#titre")) === "On accuse Max !" && (await texte(max, "#titre")) === "On t’accuse !" && (await texte(lea, "#detail")).startsWith("Avec 3 voix sur 4"), await texte(lea, "#detail"));
await verite(); ok("puis l'imposteur", (await Promise.all(tous.map((p) => texte(p, "#titre")))).every((t) => t === "Dans le mille !") && (await texte(max, "#detail")).includes("c’était toi") && (await texte(lea, "#detail")).includes("c’était Max"));
const props = Object.values((await vote()).clos.propositions); ok("lui seul a 4 propositions différentes, dont le vrai thème et pas le sien", props.length === 4 && new Set(props).size === 4 && props.includes(manche.vrai) && !props.includes(manche.faux) && (await max.$$("#propositions label")).length === 4 && !(await lea.isVisible("#devinette")));
ok("les autres attendent, sans voir le vrai thème ni les points", (await texte(lea, "#consigne")) === "Max réfléchit…" && !(await lea.innerText("main")).includes(manche.vrai) && !(await lea.isVisible("#points")) && !(await elio.isVisible("#suite")));
console.log("  propositions :", manche.vrai, "/", manche.faux, "→", props.join(" | "));
await max.reload(); await max.waitForSelector("#propositions label"); await max.click(`#propositions label:nth-child(${props.indexOf(manche.vrai) + 1})`); await max.click("#valider");
ok("il trouve : 2 points, et 2 pour ceux qui l'ont accusé", await partout(tous, async (p) => JSON.stringify(await tableau(p)).includes("Elio|") && (await p.isVisible("#points"))) && JSON.stringify(await tableau(elio)) === JSON.stringify(["1|Elio|a accusé Max|+2|2", "1|Léa|a accusé Max|+2|2", "1|Max|imposteur, a accusé Léa|+2|2", "1|Zoé|a accusé Max|+2|2"]), JSON.stringify(await tableau(elio)));
ok("les deux thèmes sont révélés", (await texte(lea, "#vrai")) === manche.vrai && (await texte(lea, "#faux")) === manche.faux && (await texte(lea, "#chez")) === "Le thème de Max" && (await texte(lea, "#reponse")).includes("retrouvé"));
ok("seul l'hôte a la suite, un seul bouton rouge", await elio.isVisible("#suite") && (await rouges(elio)) === 1 && !(await lea.isVisible("#suite")) && (await texte(lea, "#consigne")) === "Elio va lancer la suite.");

// ---------- Nouvelle manche : il s'échappe ----------
await elio.click("#suite"); ok("nouvelle manche : chacun au miroir, scores gardés", await partout(tous, async (p) => (await texte(p, "#numero")) === "Manche 2 sur 5" && Boolean(await p.$("#theme"))) && Object.values((await salle()).joueurs).every((j) => j.score === 2));
await auVote(elio, tous, lea); await accuser(elio, lea); await accuser(lea, max); await accuser(max, zoe); await accuser(zoe, max); await verite();
ok("mauvais accusé : +3 pour l'imposteur, +1 à celui qui l'avait trouvé", (await texte(elio, "#titre")) === "Raté !" && (await texte(lea, "#titre")) === "Bien joué !" && !(await lea.isVisible("#devinette")) && JSON.stringify(await tableau(max)) === JSON.stringify(["1|Léa|imposteur, t’a accusé|+3|5", "2|Elio|a accusé Léa|+1|3", "3|Max|a accusé Zoé||2", "3|Zoé|t’a accusé||2"]), JSON.stringify(await tableau(max)));

// ---------- Égalité ----------
await elio.click("#suite"); await Promise.all(tous.map((p) => p.waitForSelector("#theme"))); await auVote(elio, tous, zoe); await accuser(elio, zoe); await accuser(lea, zoe); await accuser(max, lea); await accuser(zoe, lea);
await jusqua(async () => (await vote()).clos); await pause((await vote()).clos.heure + 3900 - Date.now()); ok("égalité : personne n'est démasqué", (await texte(elio, "#titre")) === "Égalité !" && (await texte(elio, "#detail")).startsWith("Léa et Zoé"), await texte(elio, "#detail"));
await verite(); ok("à égalité, l'imposteur s'échappe : +3, +1, +1", JSON.stringify(await tableau(elio)) === JSON.stringify(["1|Léa|a accusé Zoé|+1|6", "2|Zoé|imposteur, a accusé Léa|+3|5", "3|Elio|a accusé Zoé|+1|4", "4|Max|a accusé Léa||2"]), JSON.stringify(await tableau(elio)));

// ---------- Quelqu'un s'en va pendant le vote ----------
await elio.click("#suite"); await Promise.all(tous.map((p) => p.waitForSelector("#theme"))); await auVote(elio, tous, max); await accuser(elio, zoe); await accuser(lea, max); await b.voit(max, "#compte", "2 sur 4");
await deuxFois(zoe, "#quitter"); ok("l'accusé s'en va : on vote à nouveau", await b.voit(elio, "#consigne", "est parti") && await b.voit(lea, "#compte", "1 sur 3") && (await elio.$$(".suspect")).length === 3, await texte(elio, "#consigne"));
await accuser(max, elio); await pause(200); ok("et le vote n'est pas clos sans lui", !(await vote()).clos); await accuser(elio, max); await verite();
await cM.couper(); ok("l'imposteur ne répond plus : l'hôte peut passer son tour", await jusqua(() => elio.isVisible("#passer"), 12000) && !(await lea.isVisible("#passer"))); await deuxFois(elio, "#passer");
ok("sans réponse, pas de points pour lui", await jusqua(async () => (await texte(elio, "#reponse")) === "Max n’a pas donné de réponse.") && (await tableau(elio)).includes("3|Max|imposteur, t’a accusé||2"), JSON.stringify(await tableau(elio)));
await cM.retablir(); ok("de retour, il retrouve le verdict", await jusqua(async () => await max.isVisible("#points"), 40000));

// ---------- Dernière manche, l'imposteur parti, l'hôte disparu ----------
await elio.click("#suite"); tous = [elio, lea, max]; await Promise.all(tous.map((p) => p.waitForSelector("#theme"))); await auVote(elio, tous, elio); await accuser(lea, max); await cE.couper();
ok("l'hôte disparaît pendant le vote : on prend sa place", await b.voit(max, "#bandeau", "Devenir", 15000)); await max.click("#bandeau button"); ok("et la réécoute avec", await jusqua(async () => (await max.$$("button.pochette")).length === 3)); await cE.retablir(); await jusqua(async () => (await texte(elio, "#aide")).includes("demande à Max"), 40000);
await accuser(max, lea); await accuser(elio, lea); await verite(); await pause(300);
ok("dernière manche prévue : le podium d'abord, une manche de plus si l'on veut", (await texte(max, "#suite")) === "Voir le podium" && await max.isVisible("#encore") && !(await max.isVisible("#terminer")), await texte(max, "#suite"));
await max.click("#encore"); ok("encore une manche", await partout(tous, async (p) => (await texte(p, "#numero")) === "Manche 6 sur 6"));
await auVote(max, tous, lea); await accuser(max, elio); await deuxFois(lea, "#quitter"); ok("à deux : retour au salon proposé", await b.voit(max, "#suite", "Revenir au salon") && !(await max.isVisible("#accuser")) && (await rouges(max)) === 1);
await max.click("#suite"); await max.waitForSelector("#code-salle"); const lea2 = await b.entrer(cL, code, "Léa"), zoe2 = await b.entrer(cZ, code, "Zoé"); tous = [elio, max, lea2, zoe2];

// ---------- Nouvelle partie, imposteur annoncé, une seule manche ----------
await regler(max, "annonce"); for (let i = 0; i < 4; i++) await max.click("#moins"); await regler(max, "chacun"); await b.lancer(max, tous); ok("nouvelle partie : tout le monde à zéro", Object.values((await salle()).joueurs).every((j) => j.score === 0));
await auVote(max, tous, zoe2); ok("chacun son téléphone : tous peuvent réécouter", (await Promise.all(tous.map((p) => p.$$("button.pochette")))).every((l) => l.length === 4)); ({ manche } = await salle());
await accuser(elio, zoe2); await accuser(max, zoe2); await accuser(lea2, elio); await deuxFois(zoe2, "#quitter"); ok("l'imposteur s'en va pendant le vote : on relance", await b.voit(max, "#suite", "Manche suivante") && (await texte(max, "#consigne")).includes("relance") && !(await vote()).clos);
await max.click("#suite"); await Promise.all([elio, max, lea2].map((p) => p.waitForSelector("#theme"))); tous = [elio, max, lea2]; await auVote(max, tous, lea2); ({ manche } = await salle());
await accuser(elio, lea2); await accuser(max, lea2); await accuser(lea2, elio); await verite(); const faux = Object.values((await vote()).clos.propositions).findIndex((t) => t !== manche.vrai);
await lea2.click(`#propositions label:nth-child(${faux + 1})`); await lea2.click("#valider"); ok("mauvaise réponse, en mode annoncé", await b.voit(elio, "#reponse", "Perdu") && (await texte(elio, "#chez")) === "L’indice de Léa" && (await texte(elio, "#faux")) === manche.indice && (await tableau(elio)).at(-1) === "3|Léa|imposteur, t’a accusé||0", JSON.stringify(await tableau(elio)));
await deuxFois(lea2, "#quitter"); ok("quelqu'un part après le vote : le résultat reste, et il ne reste que le podium", await jusqua(async () => (await tableau(elio)).length === 2) && (await texte(elio, "#detail")).includes("Léa") && (await texte(max, "#suite")) === "Voir le podium" && !(await max.isVisible("#encore")));

// ---------- Le podium ----------
await max.click("#suite"); ok("podium : tout le monde y va, ex æquo compris", await partout([elio, max], async (p) => (await texte(p, "#titre")) === "Égalité au sommet !" && (await texte(p, "#detail")).includes("Elio et Max, avec 2 points")), await texte(elio, "#detail"));
await elio.reload(); await elio.waitForSelector("#rejouer", { state: "attached" }); ok("recharger y ramène", (await tableau(elio)).join() === "1|Elio|||2,1|Max|||2", (await tableau(elio)).join());
ok("seul l'hôte peut relancer", await max.isVisible("#rejouer") && !(await elio.isVisible("#rejouer"))); await max.click("#rejouer"); ok("rejouer : retour au salon", await partout([elio, max], async (p) => Boolean(await p.$("#code-salle"))));
await b.sansErreur([elio, max]); for (const p of [elio, max, lea2]) { const e = p.journal.filter((t) => !/ERR_|WebSocket|net::|500|403|disconnected|status of 404/i.test(t)); ok("journal propre : " + p.nom, e.length === 0, e.join(" | ")); }
await b.bilan(nav, base, site);
