// Fausse base Firebase. Ajoute à firebase-server les actions onDisconnect, qu'il ne connaît pas.
const mod = require("firebase-server"), Serveur = mod.default || mod;
const [hote, regles] = process.argv.slice(2);
const s = new Serveur(5055, hote, {}); s.setRules(JSON.parse(regles));
const ecrire = (chemin, d) => s.targaryen.as(undefined).write(chemin, d, Date.now());
s.wss.on("connection", (ws) => {
  const adieux = new Map();
  const repondre = (r, statut) => { ws.send("1"); ws.send(JSON.stringify({ t: "d", d: { r, b: { s: statut, d: statut === "ok" ? "" : "Permission denied" } } })); };
  ws.on("message", (brut) => {
    let m; try { m = JSON.parse(brut.toString()); } catch { return; }
    if (!m || m.t !== "d" || !["o", "oc"].includes(m.d.a)) return;
    const chemin = m.d.b.p.replace(/^\//, "");
    if (m.d.a === "oc") { adieux.delete(chemin); return repondre(m.d.r, "ok"); }
    if (!ecrire(chemin, m.d.b.d).allowed) return repondre(m.d.r, "permission_denied");
    adieux.set(chemin, m.d.b.d); repondre(m.d.r, "ok");
  });
  ws.on("close", () => { for (const [chemin, d] of adieux) { const v = ecrire(chemin, d); if (v.allowed) { s.targaryen = v.newDatabase; s.baseRef.child(chemin).set(d); } } });
});
process.on("message", async (m) => m.numero ? process.send({ numero: m.numero, valeur: await s.getValue() }) : process.exit(0));
process.on("disconnect", () => process.exit(0));
console.log("prête");
