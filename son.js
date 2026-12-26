// La sono : la musique que tout le monde écoute ensemble, sur le ou les téléphones qui diffusent.
//
// Elle passe par « Web Audio », la table de mixage du navigateur : c'est le seul moyen de baisser le son en douceur
// sur un iPhone, et de s'arrêter pile à 15 secondes. Un navigateur ne la laisse démarrer que pendant un appui du doigt :
// voir « allumerSono ». L'extrait reste en mémoire le temps de l'écoute, jamais enregistré : Apple l'interdit.

const PATIENCE = 15000; // après ces 15 secondes, on n'attend plus un extrait

let table = null; // la table de mixage, créée au premier appui
let prevenir = () => {};

export const sonoAllumee = () => table?.state === "running";

// « suite » est appelée chaque fois que la sono s'allume ou se coupe.
export function suivreSono(suite) {
  prevenir = suite;
}

// À appeler pendant un appui du doigt. Sans effet si la sono est déjà allumée.
export function allumerSono() {
  if (!table) {
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // iPhone : jouer même en mode silencieux
    table = new AudioContext();
    table.addEventListener("statechange", () => prevenir());
  }
  if (!sonoAllumee()) table.resume().catch(() => {}); // refusé : il faudra un autre appui
}

// Un appel ou un verrouillage peut couper la sono : on essaie de la rallumer au retour.
document.addEventListener("visibilitychange", () => {
  if (table && !document.hidden) allumerSono();
});

// Quatre petites notes au timbre de vieille console, pour vérifier qu'on entend bien.
export function essayerSono() {
  allumerSono();
  [523, 659, 784, 1047].forEach((note, i) => {
    const debut = table.currentTime + 0.05 + i * 0.13;
    const source = table.createOscillator();
    const volume = table.createGain();
    source.type = "square";
    source.frequency.value = note;
    volume.gain.setValueAtTime(0.15, debut);
    volume.gain.exponentialRampToValueAtTime(0.001, debut + 0.5);
    source.connect(volume).connect(table.destination);
    source.start(debut);
    source.stop(debut + 0.5);
  });
}

// ---------- Charger ----------

const bobines = new Map(); // adresse d'un extrait → promesse du son prêt à jouer

export function charger(adresse) {
  if (!bobines.has(adresse)) {
    const bobine = telecharger(adresse);
    bobines.set(adresse, bobine);
    bobine.catch(() => bobines.delete(adresse)); // un échec pourra être réessayé
  }
  return bobines.get(adresse);
}

async function telecharger(adresse) {
  const reponse = await fetch(adresse, { signal: AbortSignal.timeout?.(PATIENCE) });
  if (!reponse.ok) throw new Error(`extrait introuvable (${reponse.status})`);
  return table.decodeAudioData(await reponse.arrayBuffer());
}

// Un son prêt à jouer prend beaucoup de mémoire : on oublie ceux dont on n'a plus besoin.
export function oublierSauf(adresses) {
  for (const adresse of bobines.keys()) if (!adresses.includes(adresse)) bobines.delete(adresse);
}

// ---------- Jouer ----------

let robinet = null; // laisse passer le son en cours, ou le coupe

// Joue un son chargé, jusqu'à « duree » secondes, en baissant pendant les « fondu » dernières.
// « passees » : les secondes déjà écoulées. Moins de 0, il attend ce temps-là ; plus de 0, il prend le train en marche.
export function jouerSon(bobine, passees, duree, fondu) {
  couperSon();
  const source = table.createBufferSource();
  const volume = table.createGain();
  robinet = table.createGain();
  source.buffer = bobine;
  source.connect(volume).connect(robinet).connect(table.destination);

  const maintenant = table.currentTime;
  const debut = maintenant - passees;
  const fin = debut + Math.min(duree, bobine.duration);
  const baisse = Math.max(maintenant, fin - fondu);
  volume.gain.setValueAtTime(Math.max(0, Math.min(1, (fin - baisse) / fondu)), baisse);
  volume.gain.linearRampToValueAtTime(0, Math.max(maintenant, fin));
  source.start(Math.max(maintenant, debut), Math.max(0, passees));
  source.stop(Math.max(maintenant, fin));
}

export function couperSon() {
  robinet?.gain.setTargetAtTime(0, table.currentTime, 0.02); // en un clin d'œil, mais sans claquement
  robinet = null;
}
