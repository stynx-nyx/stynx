#!/usr/bin/env node

// STYNX release preparation (local and release-prep CI).
//
//   node scripts/run-release-preparation.mjs                   release gates, then drafts
//   node scripts/run-release-preparation.mjs --release-status  .changeset/status.json only
//
// A version candidate (the fixed group was versioned on this branch) has
// already consumed its changesets, so `changeset status` and release-draft
// generation do not apply to it. Changesets and `release:policy` still
// validate the versioned manifests.

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const versionCommitSubject = 'ci: version packages';
const releaseGateCommands = [
  'security:release',
  'release:provenance',
  'release:policy',
  'api:baselines',
  'release:consumer-fixtures',
];

function fail(code, message) {
  console.error(`[release-preparation] ${code}: ${message}`);
  process.exit(1);
}

function run(executable, args, { capture = false } = {}) {
  const result = spawnSync(executable, args, {
    cwd: repoRoot,
    encoding: 'utf8',
    env: process.env,
    shell: false,
    stdio: capture ? 'pipe' : 'inherit',
  });
  if (result.error || result.status !== 0 || result.signal !== null) {
    const detail = result.error?.message ?? result.signal ?? `exit ${result.status}`;
    fail('RELEASE_PREPARATION_COMMAND', `${executable} ${args.join(' ')} failed (${detail})`);
  }
  return String(result.stdout ?? '').trim();
}

function git(args) {
  return run('git', ['-C', repoRoot, ...args], { capture: true });
}

// The candidate is a version candidate when HEAD is the Changesets version
// commit or when the root release version differs from origin/main.
function versionCandidate() {
  if (git(['show', '-s', '--format=%s', 'HEAD']) === versionCommitSubject) return true;
  const baseVersion = JSON.parse(git(['show', 'origin/main:package.json'])).version;
  const candidateVersion = JSON.parse(
    readFileSync(resolve(repoRoot, 'package.json'), 'utf8'),
  ).version;
  return baseVersion !== candidateVersion;
}

function prepareReleaseStatus() {
  if (!versionCandidate()) {
    run('pnpm', [
      'exec',
      'changeset',
      'status',
      '--since',
      'origin/main',
      '--output',
      '.changeset/status.json',
    ]);
    return;
  }
  const statusPath = resolve(repoRoot, '.changeset/status.json');
  mkdirSync(dirname(statusPath), { recursive: true });
  writeFileSync(statusPath, `${JSON.stringify({ changesets: [], releases: [] }, null, 2)}\n`);
  console.log('[release-preparation] release status is not applicable to a version candidate');
}

if (process.argv.includes('--release-status')) {
  prepareReleaseStatus();
  process.exit(0);
}

for (const command of releaseGateCommands) {
  run('pnpm', ['run', command]);
}

if (versionCandidate()) {
  console.log(
    '[release-preparation] version candidate validated; release draft generation is not applicable',
  );
} else {
  run('pnpm', ['run', 'release:drafts']);
}
