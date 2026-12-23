import { monitorEventLoopDelay } from 'node:perf_hooks';
import { prisma } from '../../../server/src/config/prisma.js';
import app from '../../../server/src/app.js';
import { GeminiProvider, GroqProvider } from '../../../server/src/services/providers/index.js';

if (process.env.NODE_ENV !== 'test' || !process.env.DATABASE_URL?.includes('/pocketly_p0_qa?'))
  throw Error('QA database only');

// Keep synthetic financial records local and make provider latency reproducible.
for (const provider of [GeminiProvider, GroqProvider]) {
  provider.generateReply = async () => {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return 'NO_COMMENT';
  };
}

await prisma.$connect();
const delay = monitorEventLoopDelay({ resolution: 20 });
delay.enable();
let previousCpu = process.cpuUsage();
const timer = setInterval(() => {
  const cpu = process.cpuUsage(previousCpu);
  previousCpu = process.cpuUsage();
  process.send?.({
    type: 'metrics',
    rss: process.memoryUsage().rss,
    heapUsed: process.memoryUsage().heapUsed,
    cpuMs: (cpu.user + cpu.system) / 1000,
    eventLoopMaxMs: delay.max / 1e6,
  });
  delay.reset();
}, 200);
timer.unref();
const server = app.listen(5503, '127.0.0.1', () => process.send?.({ type: 'ready' }));
const stop = () => {
  clearInterval(timer);
  delay.disable();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
