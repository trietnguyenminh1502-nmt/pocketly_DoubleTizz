import { prisma } from '../../../server/src/config/prisma.js';
import app from '../../../server/src/app.js';
if (process.env.NODE_ENV !== 'test' || !process.env.DATABASE_URL?.includes('/pocketly_p0_qa?'))
  throw Error('QA database only');
const server = app.listen(Number(process.env.PORT || 5502), '127.0.0.1', () =>
  console.log('QA_READY')
);
const stop = () =>
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
