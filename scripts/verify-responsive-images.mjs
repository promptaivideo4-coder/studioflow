// Proves every responsive derivative referenced by the catalogue exists on
// disk and is a real WebP, and that no template embeds a photo as a data URI.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';

const ROOT = 'public';
const responsiveSource = readFileSync('src/assets/images/responsive.ts', 'utf8');

// 1. Every width registered in the helper must have a file on disk.
const registry = responsiveSource.match(/DERIVATIVE_WIDTHS[\s\S]*?\n};/)?.[0] ?? '';
assert.ok(registry, 'responsive helper declares its derivative registry');
const entries = [...registry.matchAll(/([a-z0-9_]+):\s*\[([0-9,\s]+)\]/g)];
assert.equal(entries.length, 5, 'five bundled photographs are registered');

let files = 0;
for (const [, name, widths] of entries) {
  for (const width of widths.split(',').map((w) => w.trim()).filter(Boolean)) {
    const file = `${ROOT}/template-assets/${name}-${width}.webp`;
    assert.ok(existsSync(file), `${file} exists`);
    const bytes = statSync(file).size;
    assert.ok(bytes > 1000, `${file} is a real image (${bytes} bytes)`);
    assert.ok(bytes < 250_000, `${file} stays under the 250 KB budget (${bytes} bytes)`);
    const head = readFileSync(file).subarray(0, 12);
    assert.equal(head.subarray(0, 4).toString('ascii'), 'RIFF', `${file} has a RIFF container`);
    assert.equal(head.subarray(8, 12).toString('ascii'), 'WEBP', `${file} is WebP, not a mislabelled JPEG`);
    files += 1;
  }
}

// 2. The catalogue must reference URLs, not inlined base64 photographs.
for (const file of ['src/categoryTemplates.ts', 'src/templateData.ts', 'src/lib/auraUnisex.ts']) {
  const source = readFileSync(file, 'utf8');
  assert.ok(!/SALON_IMAGES\./.test(source), `${file} no longer imports raw jpg module values`);
  assert.ok(!/data:image\/jpeg;base64/.test(source), `${file} embeds no base64 photograph`);
}

// 3. Render every template and assert no document inlines a photograph.
//    Template 05 used to emit 5.6 MB of base64 for five service photos.
const render = await build({
  entryPoints: ['scripts/verify-responsive-images.tsx'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  write: false,
  loader: { '.css': 'empty', '.jpg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' },
});
const rendered = spawnSync(process.execPath, ['--input-type=module'], {
  input: render.outputFiles[0].text,
  stdio: ['pipe', 'pipe', 'inherit'],
});
if (rendered.error) throw rendered.error;
assert.equal(rendered.status, 0, 'template render audit passed');
process.stdout.write(rendered.stdout.toString());

console.log(`Responsive images: ${files} WebP derivatives exist and are valid, no template inlines a base64 photograph, and every rendered document stays under the markup budget.`);
