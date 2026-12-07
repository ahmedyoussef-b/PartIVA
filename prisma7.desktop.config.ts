import 'dotenv/config';
import { defineConfig } from 'prisma/config';
export default defineConfig({
  schema: 'prisma/schema.desktop.prisma',
  migrations: { path: 'prisma/migrations-desktop' },
  datasource: { url: 'file:./desktop.db' },
});
