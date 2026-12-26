# Banc d'essai

Les outils de test du jeu « Imposteur musical ». Cette branche est à part : rien ici ne fait partie du jeu.

    git clone --branch banc-essai --single-branch https://github.com/damienrosterr/imposteur-musical /home/claude/banc
    bash /home/claude/banc/installer.sh
    cd /home/claude/banc && node ecoute.mjs /home/claude/imposteur-musical

Contrôles : `salon.mjs`, `manche.mjs`, `chansons.mjs`, `ecoute.mjs`, `vote.mjs`. Chacun doit finir par « Tout passe. ».
