// Validates docs/adr against the Structured MADR specification, with the
// official validator pinned by commit in package.json
// (modeled-information-format/structured-madr). The same command runs in CI.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const validatorRoot = dirname(require.resolve('structured-madr-validator/package.json'));

const result = spawnSync(process.execPath, [join(validatorRoot, 'src', 'validate.js')], {
  stdio: 'inherit',
  env: {
    ...process.env,
    INPUT_PATH: 'docs/adr',
    INPUT_PATTERN: '[0-9][0-9][0-9][0-9]-*.md',
    INPUT_STRICT: 'true',
    ACTION_PATH: validatorRoot,
  },
});
process.exit(result.status ?? 1);
