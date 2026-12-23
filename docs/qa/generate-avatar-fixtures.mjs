import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../server/package.json', import.meta.url));
const sharp = require('sharp');
const dir = path.resolve('docs/qa/fixtures');
await fs.mkdir(dir, { recursive: true });
for (const format of ['png', 'jpeg', 'webp', 'gif']) {
  await sharp({ create: { width: 2, height: 2, channels: 3, background: '#238579' } })
    .toFormat(format)
    .toFile(path.join(dir, 'avatar.' + format));
}
console.log('Four tiny QA image fixtures generated');
