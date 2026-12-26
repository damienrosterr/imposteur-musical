// Empêche l'écran de s'éteindre tout seul pendant l'écoute : personne ne touche son téléphone, et celui de l'hôte
// doit continuer à jouer. Sans effet sur les vieux téléphones, qui ne savent pas le faire.

let voulu = false;
let verrou = null;

export function garderAllume(oui) {
  voulu = oui;
  if (oui) demander();
  else verrou?.release();
}

async function demander() {
  if (!voulu || verrou || document.hidden || !navigator.wakeLock) return;
  try {
    verrou = await navigator.wakeLock.request("screen");
    verrou.addEventListener("release", () => { verrou = null; }); // le téléphone le lâche dès qu'on quitte la page des yeux
    if (!voulu) verrou.release();
  } catch {
    // Batterie faible, par exemple : tant pis, l'écran s'éteindra.
  }
}

document.addEventListener("visibilitychange", demander);
