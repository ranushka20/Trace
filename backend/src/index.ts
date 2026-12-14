import { env } from './config/env.js';
import { createApp } from './app.js';
import { ensureStarterWorkspace } from './lib/bootstrap.js';
import { prisma } from './lib/prisma.js';

async function start() {
  await prisma.$connect();
  await ensureStarterWorkspace();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[trace-backend] listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[trace-backend] failed to start:', err);
  process.exit(1);
});

