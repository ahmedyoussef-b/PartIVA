# Dépannage — PartIVA

## Boucle infinie de rechargements `GET /` (tauri dev)

### Symptôme
Les logs affichent des centaines de `GET / 200` avec `✓ Compiled in Xms`
à répétition, et l'application semble recharger en boucle.

### Cause
Plusieurs instances de `npm run tauri dev` tournaient en parallèle
(plusieurs processus `node.exe` + `partiva-desktop.exe`). Chaque instance
démarre une webview pointant vers `http://localhost:3100/`. Le cache HMR
Turbopack (`.next-desktop`) étant partagé, les rechargements de plusieurs
webviews s'entretenaient mutuellement en boucle.

### Correction
`desktop/scripts/dev-server.cjs` : quand le port 3100 est déjà occupé, on ne
« réutilise » plus passivement le serveur — on libère le port en tuant
l'ancienne instance (`netstat` + `taskkill`) avant de redémarrer proprement.

### Procédure de nettoyage manuel
```powershell
# 1. Tuer tous les processus
taskkill /F /IM node.exe
taskkill /F /IM cargo.exe
taskkill /F /IM partiva-desktop.exe

# 2. Nettoyer le cache HMR
rmdir /S /Q F:\PartIVA\.next-desktop

# 3. Vérifier le port
netstat -ano | findstr :3100

# 4. Relancer UNE seule instance
cd F:\PartIVA\desktop
npm run tauri dev
```

### Règle d'or
**Une seule instance de `tauri dev` à la fois.** Si vous devez redémarrer,
arrêtez toujours la précédente avant de lancer la nouvelle.
