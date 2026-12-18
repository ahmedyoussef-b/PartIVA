import 'dotenv/config';
import { defineConfig } from 'prisma/config';
export default defineConfig({
  schema: 'prisma/schema.desktop.prisma',
  migrations: { path: 'prisma/migrations-desktop' },
  // P2-B (décision as/B): aligné sur la cible sidecar Tauri (prisma/dev.db).
  datasource: { url: 'file:./prisma/dev.db' },
});
