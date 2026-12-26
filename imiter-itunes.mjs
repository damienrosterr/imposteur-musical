// Un faux iTunes pour le banc d'essai : chansons inventées, pochettes dessinées, extraits fabriqués.
// Il répond comme le vrai (forme des réponses, chansons explicites absentes de la recherche, refus en cas d'abus).
const ART = [
  ["Les Néons Fatigués", 101, "Pop", [["Minuit passé"], ["Rue des Lilas"], ["Minuit passé (Live à Bordeaux)"], ["Le Dernier Tram"], ["Feu orange", "x"]]],
  ["Mademoiselle Cobalt", 102, "Chanson française", [["Rue des Lilas"], ["Manteau de pluie"], ["Été 97"], ["Œil pour œil"]]],
  ["DJ Baguette", 103, "Dance", [["Tartine Disco"], ["Tartine Disco (feat. Mademoiselle Cobalt) [Radio Edit]"], ["Croissant de lune"]]],
  ["Kiddo Garonne", 104, "Hip-hop/Rap", [["Périphérique", "e"], ["Périphérique", "c"], ["Pont de pierre", "e"], ["Sirènes et gyrophares", "e"], ["Course contre la nuit", "e"], ["Berceuse pour ma sœur"]]],
  ["Vraiment Tout Cru", 105, "Hip-hop/Rap", [["Sans filtre", "e"], ["Encore sans filtre", "e"]]],
  ["The Midnight Heist", 106, "Bande originale", [["Fuir la police"], ["Escape Through the Old Town Rooftops at Four in the Morning"], ["Poursuite"], ["Poursuite - Version longue"]]],
  ["Karaoké Party Stars", 107, "Karaoké", [["Fuir la police (Karaoké)"], ["Minuit passé (Karaoké)"]]],
  ["Orchestre du Vieux Port", 108, "Classique", [...Array(60)].map((_, i) => [`Étude de nuit n° ${i + 1}`])],
];
const simple = (t) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/œ/g, "oe").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const CHANSONS = ART.flatMap(([artiste, id, genre, titres]) => titres.flatMap(([titre, sorte], i) => ["Album", "Le meilleur de"].slice(0, i === 0 ? 2 : 1).map((album, j) => ({
  wrapperType: "track", kind: "song", artistId: id, collectionId: id * 100 + j, trackId: id * 1000 + i * 2 + j, artistName: artiste, collectionName: album, trackName: titre,
  trackViewUrl: `https://music.apple.com/fr/album/${id}?i=${id * 1000 + i * 2 + j}&uo=4`, primaryGenreName: genre, country: "FRA", isStreamable: true,
  ...(sorte === "x" ? {} : { previewUrl: `https://audio-ssl.itunes.apple.com/itunes-assets/${id * 1000 + i * 2 + j}.m4a` }),
  artworkUrl100: `https://is1-ssl.mzstatic.com/image/thumb/Music/${id}-${i}.jpg/100x100bb.jpg`,
  trackExplicitness: { e: "explicit", c: "cleaned" }[sorte] ?? "notExplicit", trackTimeMillis: 201000,
}))));

function dessin(chemin) { // une pochette abstraite, différente pour chaque chanson
  const g = [...chemin].reduce((n, l) => (n * 31 + l.charCodeAt(0)) % 100003, 7), t = (k) => (g * k) % 360;
  const formes = [`<circle cx="50" cy="50" r="${20 + (g % 18)}" fill="hsl(${t(7)} 80% 60%)"/>`, `<path d="M0 ${40 + (g % 30)}L50 ${10 + (g % 20)}L100 ${60 + (g % 20)}V100H0z" fill="hsl(${t(5)} 70% 45%)"/>`, `<rect x="${g % 40}" y="20" width="34" height="60" fill="hsl(${t(3)} 75% 65%)"/>`];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="hsl(${t(1)} 55% 28%)"/>${formes[g % 3]}${formes[(g + 1) % 3]}</svg>`;
}
function bip(chemin) { // 30 secondes de son, en WAV : une note continue, toujours de la même force
  const f = 8000, n = f * 30, b = Buffer.alloc(44 + n), note = 220 + ([...chemin].reduce((a, l) => a + l.charCodeAt(0), 0) % 300);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(f, 24); b.writeUInt32LE(f, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) b[44 + i] = 128 + 60 * Math.sin((2 * Math.PI * note * i) / f);
  return b;
}

// Branche le faux iTunes sur un appareil. « c.itunes.humeur » : "bonne", "refus" (403), "muette" (ne répond pas),
// "vide" (réponse sans résultat lisible). « demandes » et « extraits » : les adresses reçues. « panneSon » : extraits en 404.
// « lenteurSon » : millisecondes avant qu'un extrait arrive.
export async function imiterItunes(c) {
  c.itunes = { humeur: "bonne", demandes: [], extraits: [] };
  const libre = { "access-control-allow-origin": "*" };
  await c.route("https://itunes.apple.com/**", async (r) => {
    if (c.horsLigne) return r.abort("internetdisconnected"); // les fausses réponses passent même hors ligne : on les bloque ici
    const u = new URL(r.request().url()), p = u.searchParams; c.itunes.demandes.push(u.href);
    if (c.itunes.humeur === "refus") return r.fulfill({ status: 403, contentType: "text/html", body: "<h1>Forbidden</h1>" });
    if (c.itunes.humeur === "muette") return;
    if (p.has("media")) return r.abort(); // sur iPhone, media=music renvoie vers l'app Musique
    if (p.get("country") !== "FR" || !p.get("callback")) return r.fulfill({ status: 400, body: "" });
    const mots = simple(p.get("term") ?? "").split(" "), dans = (t) => mots.every((m) => simple(t).includes(m));
    let results = [];
    if (u.pathname === "/lookup") results = [{ wrapperType: "artist", artistName: "x", artistId: Number(p.get("id")) }, ...CHANSONS.filter((x) => x.artistId === Number(p.get("id")))];
    else if (p.get("entity") === "song") results = CHANSONS.filter((x) => x.trackExplicitness !== "explicit" && dans(x.trackName + " " + x.artistName));
    else if (p.get("entity") === "musicArtist") results = ART.filter(([a]) => dans(a)).map(([artistName, artistId, primaryGenreName]) => ({ wrapperType: "artist", artistType: "Artist", artistName, artistId, primaryGenreName }));
    results = results.slice(0, Number(p.get("limit") ?? 50));
    await new Promise((ok) => setTimeout(ok, c.itunes.lenteur ?? 120));
    const corps = c.itunes.humeur === "vide" ? { errorMessage: "Invalid value(s)" } : { resultCount: results.length, results };
    return r.fulfill({ contentType: "text/javascript; charset=utf-8", body: `\n\n\n${p.get("callback")}(${JSON.stringify(corps)});` }).catch(() => {});
  });
  await c.route("https://is1-ssl.mzstatic.com/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: dessin(new URL(r.request().url()).pathname.split("/")[4]) }));
  await c.route("https://audio-ssl.itunes.apple.com/**", async (r) => {
    if (c.horsLigne) return r.abort("internetdisconnected");
    c.itunes.extraits.push(r.request().url());
    if (c.itunes.lenteurSon) await new Promise((ok) => setTimeout(ok, c.itunes.lenteurSon));
    return (c.itunes.panneSon ? r.fulfill({ status: 404, headers: libre, body: "" }) : r.fulfill({ contentType: "audio/wav", headers: libre, body: bip(r.request().url()) })).catch(() => {});
  });
}
