#!/bin/bash
# Installe les bibliothèques du banc d'essai, dans le dossier où il se trouve : bash installer.sh
cd "$(dirname "$0")" && mkdir -p vues
npm init -y >/dev/null && npm install --no-audit --no-fund firebase@13.4.0 @fontsource/jersey-10 @fontsource/jersey-15 2>&1 | tail -1
cd bdd && npm init -y >/dev/null && npm install --no-audit --no-fund firebase-server@1.1.0 firebase@7.24.0 2>&1 | tail -1
