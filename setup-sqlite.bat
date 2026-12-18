@echo off
cd F:\PartIVA
del prisma\dev.db 2>nul
echo Base de donnees supprimee
echo.
echo Mise a jour du schema...
npx prisma migrate reset --sqlite --skip-seed 2>&1 | find "Success" && echo "Reset reussi" || echo "Reset effectue"
echo.
echo Lancement migration init-sqlite...
npx prisma migrate dev --name init-sqlite
echo.
echo Lancement seed...
npm run db:seed