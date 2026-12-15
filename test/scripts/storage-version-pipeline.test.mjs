import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import { normalizePublicApiDeclaration } from '../../scripts/verify-public-api-declaration.mjs';

const repoRoot = resolve(import.meta.dirname, '../..');
const templates = [
  { directory: 'offline-sync', exportName: 'OFFLINE_STORAGE_TEMPLATE' },
  { directory: 'outbox', exportName: 'OUTBOX_STORAGE_TEMPLATE' },
];
const templatePath = (directory) => `packages/${directory}/src/storage-template.generated.ts`;

function put(root, path, body) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), body);
}
function copy(root, path) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  cpSync(join(repoRoot, path), join(root, path), { recursive: true });
}
function run(root, args, executable = process.execPath) {
  const result = spawnSync(executable, args, {
    cwd: root,
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 8 * 1024 * 1024,
    env: {
      ...process.env,
      PATH: `${dirname(process.execPath)}${delimiter}${process.env.PATH ?? ''}`,
    },
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stderr);
  assert.equal(result.status, 0, `${args.join(' ')}\n${result.stdout}\n${result.stderr}`);
  return result;
}
function packageVersion(body, version) {
  const matches = [...body.toString('utf8').matchAll(/^ {2}packageVersion: '([^'\r\n]+)',$/gmu)];
  assert.equal(matches.length, 1);
  if (version === undefined) return matches[0][1];
  return Buffer.from(
    body.toString('utf8').replace(matches[0][0], `  packageVersion: '${version}',`),
  );
}
function emittedDeclaration(bytes) {
  const result = ts.transpileDeclaration(bytes.toString('utf8'), {
    fileName: 'storage-template.generated.ts',
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext },
  });
  assert.deepEqual(result.diagnostics, []);
  return result.outputText;
}
function declarationHash(directory, version, source) {
  return createHash('sha256')
    .update(
      normalizePublicApiDeclaration({
        packageName: `@stynx-nyx/${directory}`,
        declarationPath: `${directory}/src/storage-template.generated.d.ts`,
        packageVersion: version,
        source,
      }),
    )
    .digest('hex');
}

// This fixture executes the real Changesets CLI, canonical wrapper, both real
// generators and the real SBOM writer. Its two-package fixed group is a small
// supported workspace; it does not claim 44-package release qualification.
test('canonical version pipeline updates both generated storage versions and preserves SQL, catalogs and source digests', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'stynx storage version ação-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of [
    'scripts/version-packages.mjs',
    'scripts/lib/fixed-group-version.mjs',
    'scripts/lib/registry-version-policy.mjs',
    'scripts/lib/release-version-policy.mjs',
    'scripts/lib/publishable-packages.mjs',
    'scripts/lib/private-workspace-version.mjs',
    'scripts/offline-storage-generate.mjs',
    'scripts/outbox-storage-generate.mjs',
    'scripts/generate-sbom.mjs',
    'tools/migration-linter/src/sql.ts',
    'tools/image-size-safe',
    'packages/offline-sync/migrations',
    'packages/data/migrations/platform',
    'pnpm-lock.yaml',
  ])
    copy(root, path);
  mkdirSync(join(root, 'packages-web'));
  symlinkSync(join(repoRoot, 'node_modules'), join(root, 'node_modules'), 'dir');
  const packageNames = templates.map(({ directory }) => `@stynx-nyx/${directory}`);
  const manifest = (value) => `${JSON.stringify(value, null, 2)}\n`;
  put(
    root,
    'package.json',
    manifest({
      name: 'storage-version-fixture',
      private: true,
      version: '1.5.7',
      packageManager: 'pnpm@9.15.0',
      scripts: { 'security:sbom': 'node scripts/generate-sbom.mjs --write' },
    }),
  );
  put(
    root,
    'pnpm-workspace.yaml',
    "packages:\n  - 'packages/*'\n  - 'packages-web/*'\n  - 'tools/image-size-safe'\n",
  );
  const changesetConfig = JSON.parse(
    readFileSync(join(repoRoot, '.changeset/config.json'), 'utf8'),
  );
  changesetConfig.fixed = [packageNames];
  put(root, '.changeset/config.json', manifest(changesetConfig));
  put(
    root,
    '.changeset/storage-version.md',
    '---\n"@stynx-nyx/offline-sync": minor\n---\n\nExercise canonical storage version synchronization.\n',
  );
  put(
    root,
    'tools/create-stynx-app/template/package.json',
    manifest({ private: true, dependencies: { '@stynx-nyx/offline-sync': '^1.5.7' } }),
  );
  for (const { directory } of templates) {
    put(
      root,
      `packages/${directory}/package.json`,
      manifest({
        name: `@stynx-nyx/${directory}`,
        version: '1.5.7',
        type: 'module',
        license: 'MIT',
      }),
    );
    put(root, `packages/${directory}/CHANGELOG.md`, '# Prior release\n');
    copy(root, `packages/${directory}/src/storage-catalog.generated.ts`);
    put(root, templatePath(directory), readFileSync(join(repoRoot, templatePath(directory))));
  }
  // Compile the genuine local fork used by the actual SBOM safety checks.
  run(
    root,
    [
      ...['heif', 'icns', 'jxl'].map((name) => `tools/image-size-safe/lib/types/${name}.ts`),
      '--bundle',
      '--platform=node',
      '--format=esm',
      '--outdir=tools/image-size-safe/dist/types',
      '--out-extension:.js=.mjs',
    ],
    join(repoRoot, 'node_modules/.pnpm/node_modules/esbuild/bin/esbuild'),
  );
  const before = new Map();
  const catalogs = new Map();
  const declarationHashes = new Map();
  for (const { directory } of templates) {
    run(root, [
      `scripts/${directory === 'offline-sync' ? 'offline' : 'outbox'}-storage-generate.mjs`,
      '--write',
    ]);
    const path = templatePath(directory);
    before.set(path, readFileSync(join(root, path)));
    assert.equal(packageVersion(before.get(path)), '1.5.7');
    declarationHashes.set(
      path,
      declarationHash(directory, '1.5.7', emittedDeclaration(before.get(path))),
    );
    const catalog = `packages/${directory}/src/storage-catalog.generated.ts`;
    catalogs.set(catalog, readFileSync(join(root, catalog)));
  }
  const privateManifest = readFileSync(join(root, 'tools/image-size-safe/package.json'));
  const result = run(root, ['scripts/version-packages.mjs']);
  assert.match(result.stdout, /1\.5\.7 -> 1\.6\.0/u);
  assert.match(result.stdout, /synchronized root and 2 public packages at 1\.6\.0/u);
  assert.match(result.stdout, /\[sbom\] wrote/u);
  assert.deepEqual(readFileSync(join(root, 'tools/image-size-safe/package.json')), privateManifest);
  assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, '1.6.0');
  for (const { directory, exportName } of templates) {
    const path = templatePath(directory);
    const after = readFileSync(join(root, path));
    assert.equal(
      JSON.parse(readFileSync(join(root, `packages/${directory}/package.json`), 'utf8')).version,
      '1.6.0',
    );
    assert.equal(packageVersion(after), '1.6.0', path);
    assert.deepEqual(
      after,
      packageVersion(before.get(path), '1.6.0'),
      'only packageVersion changes',
    );
    assert.equal(
      declarationHash(directory, '1.6.0', emittedDeclaration(after)),
      declarationHashes.get(path),
      'actual emitted API retains the same structural hash',
    );
    const generated = (await import(join(root, path)))[exportName];
    assert.ok(generated.objects.length > 0);
    assert.ok(generated.bindings.length > 0);
    for (const source of generated.sources)
      assert.equal(
        source.sha256,
        createHash('sha256')
          .update(readFileSync(join(root, source.path)))
          .digest('hex'),
        source.path,
      );
    const catalog = `packages/${directory}/src/storage-catalog.generated.ts`;
    assert.deepEqual(readFileSync(join(root, catalog)), catalogs.get(catalog));
    run(root, [
      `scripts/${directory === 'offline-sync' ? 'offline' : 'outbox'}-storage-generate.mjs`,
      '--check',
    ]);
  }
  const sbom = JSON.parse(readFileSync(join(root, 'docs/meta/security/sbom.cdx.json'), 'utf8'));
  for (const name of packageNames)
    assert.equal(sbom.components.find((component) => component.name === name).version, '1.6.0');
});

function securityProducerFixture(t, ambientVersion, declarations) {
  const root = mkdtempSync(join(tmpdir(), 'stynx dependency custody espaço 日本語-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of [
    'scripts/generate-sbom.mjs',
    'scripts/verify-license-policy.mjs',
    'docs/meta/security/license-policy.json',
    'tools/image-size-safe',
  ])
    copy(root, path);
  const manifest = (value) => `${JSON.stringify(value, null, 2)}\n`;
  put(
    root,
    'package.json',
    manifest({
      name: 'dependency-custody-fixture',
      private: true,
      version: '1.6.1',
      packageManager: 'pnpm@9.15.0',
      license: 'MIT',
    }),
  );
  // The lock identity is identical; only the irrelevant ambient hoist differs.
  put(root, 'pnpm-lock.yaml', "lockfileVersion: '9.0'\n");
  put(
    root,
    'node_modules/.pnpm/node_modules/commander/package.json',
    manifest({
      name: 'commander',
      version: ambientVersion,
      license: 'MIT',
    }),
  );
  for (const [index, declaration] of declarations.entries()) {
    const directory = `packages/evidence-${index}`;
    put(
      root,
      `${directory}/package.json`,
      manifest({
        name: `@stynx-nyx/evidence-${index}`,
        version: '1.6.1',
        license: 'MIT',
        dependencies: { commander: declaration.version },
      }),
    );
    put(
      root,
      `${directory}/node_modules/commander/package.json`,
      manifest({
        name: 'commander',
        version: declaration.version,
        license: declaration.license ?? 'MIT',
      }),
    );
  }
  // Use the actual owned image-size fork and its parser safety assertions.
  run(
    root,
    [
      ...['heif', 'icns', 'jxl'].map((name) => `tools/image-size-safe/lib/types/${name}.ts`),
      '--bundle',
      '--platform=node',
      '--format=esm',
      '--outdir=tools/image-size-safe/dist/types',
      '--out-extension:.js=.mjs',
    ],
    join(repoRoot, 'node_modules/.pnpm/node_modules/esbuild/bin/esbuild'),
  );
  return root;
}

function produceSecuritySbom(root) {
  run(root, ['scripts/generate-sbom.mjs', '--write']);
  const bytes = readFileSync(join(root, 'docs/meta/security/sbom.cdx.json'));
  return { bytes, document: JSON.parse(bytes) };
}

test('real SBOM resolves the declaring workspace dependency identically under different ambient hoists', (t) => {
  const first = securityProducerFixture(t, '14.0.0', [{ version: '15.0.0' }]);
  const second = securityProducerFixture(t, '16.0.0', [{ version: '15.0.0' }]);
  const before = produceSecuritySbom(first);
  const after = produceSecuritySbom(second);
  assert.deepEqual(before.bytes, after.bytes);
  for (const { document } of [before, after]) {
    const external = document.components.filter(({ name }) => name === 'commander');
    assert.deepEqual(
      external.map(({ version }) => version),
      ['15.0.0'],
    );
    assert.deepEqual(external[0].licenses, [{ license: { id: 'MIT' } }]);
    assert.equal(external[0].purl, 'pkg:npm/commander@15.0.0');
    assert.equal(document.metadata.component.version, '1.6.1');
    assert.equal(document.components.find(({ name }) => name === 'image-size').scope, 'excluded');
  }
  run(first, ['scripts/generate-sbom.mjs', '--check']);
  run(second, ['scripts/generate-sbom.mjs', '--check']);
});

test('real SBOM and license policy retain both distinct versions declared by release workspaces', (t) => {
  const root = securityProducerFixture(t, '14.0.0', [{ version: '15.0.0' }, { version: '16.0.0' }]);
  const { document } = produceSecuritySbom(root);
  const external = document.components.filter(({ name }) => name === 'commander');
  assert.deepEqual(
    external.map(({ version }) => version),
    ['15.0.0', '16.0.0'],
  );
  assert.deepEqual(
    external.map(({ purl }) => purl),
    ['pkg:npm/commander@15.0.0', 'pkg:npm/commander@16.0.0'],
  );
  assert.equal(
    document.components.filter(({ name }) => name.startsWith('@stynx-nyx/evidence-')).length,
    2,
  );
  const result = run(root, ['scripts/verify-license-policy.mjs']);
  assert.match(
    result.stdout,
    /OK: 2 direct external dependencies checked across 3 release manifests/u,
  );
});

test('real license policy refuses the second declared version with a denied license after an allowed first version', (t) => {
  const root = securityProducerFixture(t, '14.0.0', [
    { version: '15.0.0', license: 'MIT' },
    { version: '16.0.0', license: 'AGPL-3.0-only' },
  ]);
  const result = spawnSync(process.execPath, ['scripts/verify-license-policy.mjs'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 60000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /commander.*denied license AGPL-3\.0-only/u);
  assert.doesNotMatch(result.stderr, /missing license metadata|manifest not found/u);
});
