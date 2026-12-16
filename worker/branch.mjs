import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

// Branch previews have no production data or migrations.
const branch = process.env.WORKERS_CI_BRANCH;
const redirect = '.wrangler/deploy/config.json';
if (branch && branch !== 'prod') {
  mkdirSync('.wrangler/deploy', { recursive: true });
  writeFileSync(redirect, JSON.stringify({ configPath: '../../wrangler.preview.json' }));
} else {
  rmSync(redirect, { force: true });
}
