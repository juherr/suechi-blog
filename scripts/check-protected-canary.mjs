// Leak test of the protected-post check, run in CI with the real key: it
// plants a made-up "protected" page in dist/, adds its fingerprints to a copy
// of tests/protected-fingerprints.json, and expects scripts/check-site.mjs to
// fail for each kind of leak (built page, link to it, copied text). The page
// is removed afterwards. Run after `npm run build`: `npm run test:canary`.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fingerprintKey, keyedHash, KEY_VARIABLE, shingleHashes } from './lib/fingerprint.ts';

const root = new URL('..', import.meta.url).pathname;
const key = fingerprintKey();
if (!key) {
  console.log(`Protected-post leak test: SKIPPED (${KEY_VARIABLE} is not set).`);
  process.exit(process.env.CI && process.env.GITHUB_EVENT_NAME !== 'pull_request' ? 1 : 0);
}

const path = '/1999/01/01/canary-protected-check/';
const text =
  'Ce paragraphe témoin ne vient d’aucun article : il sert seulement à vérifier que le contrôle ' +
  'des articles protégés repère bien une page publiée, un lien vers elle et un texte recopié.';
const manifest = JSON.parse(readFileSync(join(root, 'tests/protected-fingerprints.json'), 'utf8'));
manifest.shingles.push(...shingleHashes(text, key));
manifest.paths.protectedPosts.push(keyedHash(key, path));

if (existsSync(join(root, 'dist/1999'))) {
  console.error('dist/1999 already exists: the leak test would remove it.');
  process.exit(1);
}
const pageDir = join(root, 'dist', path);
let temp;
let result;
try {
  temp = mkdtempSync(join(tmpdir(), 'canary-'));
  const manifestFile = join(temp, 'protected-fingerprints.json');
  writeFileSync(manifestFile, JSON.stringify(manifest));
  mkdirSync(pageDir, { recursive: true });
  writeFileSync(
    join(pageDir, 'index.html'),
    `<!doctype html><html lang="fr"><head><title>Témoin</title></head><body><p>${text}</p><a href="${path}">x</a></body></html>`,
  );
  const env = { ...process.env, PROTECTED_FINGERPRINT_FILE: manifestFile };
  delete env.GITHUB_OUTPUT;
  result = spawnSync(process.execPath, [join(root, 'scripts/check-site.mjs')], { env, encoding: 'utf8' });
} finally {
  rmSync(join(root, 'dist/1999'), { recursive: true, force: true });
  if (temp) rmSync(temp, { recursive: true, force: true });
}

const output = `${result.stdout}\n${result.stderr}`;
const expected = {
  'built page': /URL\(s\) of "protectedPosts" are built but must stay absent/,
  'link to it': /points to a password-protected post/,
  'copied text': /run\(s\) of words from a password-protected post/,
};
const missed = Object.entries(expected).filter(([, pattern]) => !pattern.test(output));
if (result.status === 0 || missed.length) {
  console.error(`Protected-post leak test FAILED: not detected: ${missed.map(([k]) => k).join(', ') || '(exit 0)'}`);
  console.error(output);
  process.exit(1);
}
console.log('Protected-post leak test: a planted page, a link to it and its text are all detected.');
