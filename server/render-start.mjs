import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
if (!existsSync(new URL('../client/dist/index.html', import.meta.url))) {
  throw new Error('Build the client before starting the production service.');
}
if (process.env.RENDER_EXTERNAL_URL) {
  process.env.CLIENT_URL ||= process.env.RENDER_EXTERNAL_URL;
  process.env.PASSWORD_RESET_PUBLIC_URL ||= process.env.CLIENT_URL;
}
process.env.SERVE_CLIENT = 'true';

const migration = spawnSync(process.execPath, [
  fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url)),
  'migrate', 'deploy', '--schema', 'server/prisma/schema.prisma'
], { cwd: root, stdio: 'inherit' });
if (migration.error) throw migration.error;
if (migration.status !== 0) process.exit(migration.status ?? 1);

const { prisma } = await import('./src/config/prisma.js');
try {
  await prisma.$connect();
  // A fresh deployment only needs shared categories. Demo account seeding is separate.
  if (await prisma.category.count({ where: { userId: null } }) === 0) {
    const { DEFAULT_CATEGORIES } = await import('./prisma/default-categories.js');
    await prisma.category.createMany({ data: DEFAULT_CATEGORIES });
  }
} catch (error) {
  await prisma.$disconnect();
  throw error;
}
const { default: app } = await import('./src/app.js');
const { config } = await import('./src/config/index.js');
const server = app.listen(config.port, '0.0.0.0', () => {
  console.info(`Pocketly listening on port ${config.port}`);
});
const shutdown = () => server.close(async error => {
  await prisma.$disconnect();
  process.exit(error ? 1 : 0);
});
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
