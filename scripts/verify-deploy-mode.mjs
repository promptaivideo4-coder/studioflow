// Proves the packaged server serves the prerendered documents, not the SPA
// shell, even when the host does not export NODE_ENV.
//
// This is the regression that hid behind a green build: `npm run build` emitted
// dist/privacy/index.html and dist/pricing/index.html correctly, `npm start`
// booted Vite middleware, and every marketing route answered with the
// single-page shell. Nothing failed — the pages were simply never served.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

if (!existsSync('dist/index.html')) {
  const built = spawnSync('npm', ['run', 'build'], { stdio: 'inherit' });
  if (built.status !== 0) throw new Error('Build failed, cannot verify the packaged server.');
}

const serverSource = readFileSync('server.ts', 'utf8');
assert.ok(
  serverSource.includes('STUDIOFLOW_FORCE_DEV'),
  'the server exposes an explicit opt-in for development mode',
);
assert.ok(
  !/if \(process\.env\.NODE_ENV !== "production"\) \{\s*const disableHmr/.test(serverSource),
  'development middleware is no longer gated on NODE_ENV alone',
);

const PORT = 4310 + Math.floor(Math.random() * 200);
const child = spawn(process.execPath, ['dist/server.cjs'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
child.env = undefined;
let logs = '';
child.stdout.on('data', (chunk) => { logs += chunk.toString(); });
child.stderr.on('data', (chunk) => { logs += chunk.toString(); });

const waitForServer = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (/running on/i.test(logs)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`server did not start: ${logs}`);
};

const EXPECTED = [
  { path: '/privacy', title: 'Privacy notice', marker: 'sl-prose' },
  { path: '/quality-report', title: 'End-to-end Fix Report', marker: 'fxr-card' },
  { path: '/pricing', title: 'NEXORA SalonOS', marker: 'sl-' },
  { path: '/salon-os', title: 'NEXORA SALONOS', marker: 'sl-' },
];

try {
  await waitForServer();
  for (const route of EXPECTED) {
    for (const suffix of ['', '/']) {
      const response = await fetch(`http://127.0.0.1:${PORT}${route.path}${suffix}`);
      assert.equal(response.status, 200, `${route.path}${suffix} responds 200`);
      const html = await response.text();
      const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
      assert.ok(title.includes(route.title), `${route.path}${suffix} serves its own document (title: ${title})`);
      assert.ok(html.includes(route.marker), `${route.path}${suffix} serves prerendered content, not an empty shell`);
      assert.ok(
        !/<div id="root"><\/div>/.test(html),
        `${route.path}${suffix} is not an empty client-side root`,
      );
      assert.ok(html.length > 2000, `${route.path}${suffix} returns a real document (${html.length} bytes)`);
    }
  }
  console.log(`Packaged server: ${EXPECTED.length} prerendered routes serve their own documents without NODE_ENV set.`);
} finally {
  child.kill('SIGTERM');
  await new Promise((resolve) => {
    child.on('exit', resolve);
    setTimeout(() => { child.kill('SIGKILL'); resolve(undefined); }, 4000);
  });
}
