/** Regression checks against synthetic Codex state; no sync or user configuration. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '../..');
const script = path.join(repoRoot, 'scripts/codex/check-codex-global-state.sh');
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : '/bin/bash';
const discoveryPath = process.platform === 'win32'
  ? 'C:/Program Files/Git/usr/bin;C:/Program Files/Git/bin;C:/Windows/System32'
  : '/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin';
const temporaryRoot = fs.realpathSync(os.tmpdir());
const quote = value => `'${value.replace(/'/g, "'\"'\"'")}'`;

function fixture(options = {}) {
  const root = fs.mkdtempSync(path.join(temporaryRoot, 'ecc-sanity-fixture-'));
  const codex = path.join(root, '.codex');
  const hooks = path.join(codex, 'git-hooks');
  const prompts = path.join(codex, 'prompts');
  const bin = path.join(root, 'bin');
  for (const dir of [codex, hooks, prompts, bin]) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(codex, 'AGENTS.md'), '# Everything Claude Code (ECC) — Agent Instructions\n# Codex Supplement (From ECC .codex/AGENTS.md)\n');
  const config = 'persistent_instructions = ""\n[features]\nmulti_agent \t=\ttrue\n[profiles.strict]\n[profiles.yolo]\n[mcp_servers.github]\n[mcp_servers.memory]\n[mcp_servers.sequential-thinking]\n[mcp_servers.context7]\n';
  if (!options.missingConfig) fs.writeFileSync(path.join(codex, 'config.toml'), config + (options.collab ? '\ncollab = true\n' : ''));
  for (let i = 0; i < 43; i++) fs.writeFileSync(path.join(prompts, `ecc-fixture-${i}.md`), 'fixture\n');
  for (const name of ['ecc-prompts-manifest.txt', 'ecc-extension-prompts-manifest.txt']) fs.writeFileSync(path.join(prompts, name), 'fixture\n');
  for (const name of ['pre-commit', 'pre-push']) fs.writeFileSync(path.join(hooks, name), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  fs.writeFileSync(path.join(root, 'gitconfig'), `[core]\n hooksPath = ${hooks.replace(/\\/g, '/')}\n`);
  const env = {
    PATH: discoveryPath, HOME: root, USERPROFILE: root, CODEX_HOME: codex,
    AGENTS_HOME: path.join(root, '.agents'), ECC_GLOBAL_HOOKS_DIR: hooks,
    GIT_CONFIG_GLOBAL: path.join(root, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1',
    TEMP: root, TMP: root, TMPDIR: root, LANG: 'C', LC_ALL: 'C',
    ...(process.platform === 'win32' ? { SystemRoot: 'C:/Windows', WINDIR: 'C:/Windows' } : {})
  };
  for (const name of ['dirname', 'find', 'wc', 'tr', 'git', 'grep']) {
    if (name === 'grep' && options.missingGrep) continue;
    const found = spawnSync(bash, ['--noprofile', '--norc', '-c', `command -v ${name}`], { env, encoding: 'utf8' });
    assert.strictEqual(found.status, 0, `${name} is required by the fixture`);
    const command = name === 'grep' && options.readError ? 'exit 2' : `exec ${quote(found.stdout.trim())} "$@"`;
    fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${command}\n`, { mode: 0o755 });
  }
  return { root, env: { ...env, PATH: bin } };
}

function run(options) {
  const data = fixture(options);
  try {
    const shellPath = value => value.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, drive) => `/${drive.toLowerCase()}`);
    // Git Bash prepends its tool directories at startup. Set PATH afterwards so
    // missing-command cases exercise the same controlled search path on Windows.
    const isolatedPath = process.platform === 'win32' ? shellPath(data.env.PATH) : data.env.PATH;
    const noRg = spawnSync(bash, ['--noprofile', '--norc', '-c', 'PATH="$1"; command -v rg', '--', isolatedPath], { env: data.env });
    assert.notStrictEqual(noRg.status, 0, 'fixture must not provide ripgrep');
    return spawnSync(bash, ['--noprofile', '--norc', '-c', 'PATH="$1"; source "$2"', '--', isolatedPath, process.platform === 'win32' ? shellPath(script) : script], { cwd: repoRoot, env: data.env, encoding: 'utf8' });
  } finally {
    const resolved = fs.realpathSync(data.root);
    assert.ok(resolved.startsWith(temporaryRoot + path.sep));
    assert.ok(path.basename(resolved).startsWith('ecc-sanity-fixture-'));
    fs.rmSync(resolved, { recursive: true, force: true });
  }
}

let passed = 0;
let failed = 0;
for (const [name, options, verify] of [
  ['valid whitespace and legacy context7 pass without ripgrep', {}, result => { assert.strictEqual(result.status, 0, result.stdout + result.stderr); assert.match(result.stdout, /failures=0/); }],
  ['missing required config fails', { missingConfig: true }, result => { assert.notStrictEqual(result.status, 0); assert.match(result.stdout, /Global config.toml missing/); }],
  ['deprecated collab is rejected', { collab: true }, result => { assert.notStrictEqual(result.status, 0); assert.match(result.stdout, /\[FAIL\] deprecated collab/); }],
  ['missing grep fails explicitly', { missingGrep: true }, result => { assert.notStrictEqual(result.status, 0); assert.match(result.stdout + result.stderr, /grep.*not available/); }],
  ['read errors cannot establish config absence', { readError: true }, result => { assert.notStrictEqual(result.status, 0); assert.match(result.stdout, /grep error: 2/); assert.doesNotMatch(result.stdout, /\[OK\] deprecated collab/); }]
]) {
  try { verify(run(options)); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failed++; console.log(`  ✗ ${name}\n    ${error.message}`); }
}
console.log(`\nPassed: ${passed}\nFailed: ${failed}`);
process.exitCode = failed ? 1 : 0;
