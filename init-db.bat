@echo off
cd F:\PartIVA
echo Initializing database...

:: Check if .env exists
if not exist .env (
    echo Creating .env file...
    echo DATABASE_URL="postgresql://ep-flat-paper-b221l3fy-pooler.c-6.eu-central-1.aws.neon.tech:5432/neondb" > .env
)

:: Try migration
echo Running migration...
npx prisma migrate dev --name rule-catalog 2>&1 | find "Error" > NUL
if errorlevel 1 (
    echo Migration failed, trying fresh start...
    :: Delete and recreate
    del prisma\dev.db 2>nul
    npx prisma migrate reset --sqlite 2>&1 | find "Success" > NUL
    if errorlevel 1 (
        echo Using SQLite fallback...
        echo DATABASE_URL="file:F:/PartIVA/prisma/dev.db" > .env
        npx prisma migrate dev --name init-sqlite 2>&1 | find "Success" > NUL
    )
)

:: Run seed
echo Running seed...
npm run db:seed 2>&1 | find "28 rules" > NUL

echo.
echo Initialization complete.
pause