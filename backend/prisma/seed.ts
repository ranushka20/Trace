import { prisma } from '../src/lib/prisma.js';
import { ensureStarterWorkspace } from '../src/lib/bootstrap.js';

async function main() {
  await ensureStarterWorkspace();
  console.log('[trace-seed] starter collections and requests ensured.');
}

main()
  .catch((err) => {
    console.error('[trace-seed] failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

