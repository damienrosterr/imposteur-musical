// Assemble des écrans de vues/ en une image légendée, dans le style du jeu : node planche.mjs cases.json sortie.png
// cases.json : [["1", "Titre", "Phrase courte.", "nom-de-la-vue"], …]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module"; import { execSync } from "node:child_process";
const { chromium } = createRequire(execSync("npm root -g").toString().trim() + "/")("playwright");
const [, , liste, sortie] = process.argv, cases = JSON.parse(readFileSync(liste, "utf8"));
const img = (n) => "data:image/png;base64," + readFileSync(`vues/${n}.png`).toString("base64"), police = (n) => "data:font/woff2;base64," + readFileSync(`node_modules/@fontsource/${n}/files/${n}-latin-400-normal.woff2`).toString("base64");
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:T;src:url(${police("jersey-10")})}@font-face{font-family:X;src:url(${police("jersey-15")})}
*{box-sizing:border-box;margin:0}body{width:1080px;padding:44px 40px 52px;background:#0d2630;color:#f6eed6;font:400 31px/1.08 X;display:grid;grid-template-columns:1fr 1fr;gap:48px 40px}
section{display:grid;grid-template-rows:auto 1fr auto;gap:12px}h2{font:400 46px/1 T;display:flex;align-items:center;gap:14px}h2 b{flex:none;display:grid;place-items:center;width:52px;height:52px;background:#f2b134;color:#1a1230;font-weight:400}
p{color:#a9cbc4;min-height:68px}.tel{border:6px solid #3d8a8a}.tel img{display:block;width:100%}
</style>${cases.map(([n, titre, texte, vue]) => `<section><h2><b>${n}</b>${titre}</h2><p>${texte}</p><div class="tel"><img src="${img(vue)}"></div></section>`).join("")}`;
const nav = await chromium.launch(), p = await nav.newPage({ viewport: { width: 1080, height: 900 } }); await p.setContent(html); await p.waitForTimeout(400); await p.screenshot({ path: sortie, fullPage: true }); await nav.close();
