// STYNX mutation runner contract (local only). Salvaged from the retired
// local RC blocker contract when DEVAI was removed.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';

import {
  buildMutationEnvironment,
  classifyMutationOutcome,
  normalizeMutationReport,
  withMutationReportCleanup,
} from '../../scripts/lib/mutation-evidence.mjs';
import { canonicalize, discoverMutationRoster } from '../../scripts/lib/mutation-roster.mjs';

const repoRoot = resolve(import.meta.dirname, '..', '..');
const expectedNotificationsMutate = [
  'src/notifications.service.ts',
  'src/dispatch.service.ts',
  'src/inbox.service.ts',
  'src/templates/registry.ts',
  'src/templates/render.ts',
  'src/preferences/preferences.port.ts',
  'src/adapters/email-ses.adapter.ts',
  'src/adapters/sms-sns.adapter.ts',
  'src/adapters/push-stub.adapter.ts',
  'src/adapters/inapp-postgres.adapter.ts',
];

function mutationReport({ status = 'Killed', path = 'src/index.ts' } = {}) {
  return {
    thresholds: { break: 90, high: 100, low: 90 },
    projectRoot: repoRoot,
    config: { incremental: false },
    framework: { name: 'Stryker', version: '9.6.1' },
    files: {
      [path]: {
        language: 'typescript',
        source: 'private transient source',
        mutants: [{ id: '0', mutatorName: 'BooleanLiteral', replacement: 'false', status }],
      },
    },
    testFiles: {},
  };
}

test('report-first classification distinguishes score, harness, missing, and portability failures', () => {
  for (const channel of ['stdout', 'stderr']) {
    assert.deepEqual(
      classifyMutationOutcome({
        reportState: 'normalized',
        score: 90,
        threshold: 90,
        repoRoot,
        subprocessResult: {
          error: undefined,
          signal: null,
          status: 0,
          stdout: '',
          stderr: '',
          [channel]: '/Users/example/transient-output',
        },
      }),
      { classification: 'mutation-pass' },
    );
    assert.deepEqual(
      classifyMutationOutcome({
        reportState: 'normalized',
        score: 90,
        threshold: 90,
        repoRoot,
        subprocessResult: {
          error: undefined,
          signal: null,
          status: 1,
          stdout: '',
          stderr: '',
          [channel]: '/Users/example/failed-child-output',
        },
      }),
      { classification: 'mutation-harness-failure', reason: 'rejected-workstation-path' },
    );
  }
  for (const status of [0, 1]) {
    for (const channel of ['stdout', 'stderr']) {
      assert.deepEqual(
        classifyMutationOutcome({
          reportState: 'normalized',
          score: 90,
          threshold: 90,
          repoRoot,
          subprocessResult: {
            error: undefined,
            signal: null,
            status,
            stdout: '',
            stderr: '',
            [channel]: 'github_pat_abcdefghijklmnopqrstuvwxyz0123456789',
          },
        }),
        { classification: 'mutation-harness-failure', reason: 'rejected-credential-material' },
      );
    }
  }
  assert.deepEqual(
    classifyMutationOutcome({
      reportState: 'normalized',
      score: 89.5,
      threshold: 90,
      subprocessResult: { error: undefined, signal: null, status: 1, stderr: `${repoRoot}/x` },
    }),
    { classification: 'mutation-score-failure' },
  );
  assert.deepEqual(
    classifyMutationOutcome({
      reportState: 'normalized',
      score: 90,
      threshold: 90,
      subprocessResult: { error: undefined, signal: null, status: 1, stderr: '' },
    }),
    { classification: 'mutation-harness-failure', reason: 'nonzero-exit' },
  );
  assert.deepEqual(
    classifyMutationOutcome({
      reportState: 'missing',
      subprocessResult: { error: undefined, signal: null, status: 1, stderr: '' },
    }),
    { classification: 'mutation-harness-failure', reason: 'nonzero-exit' },
  );
  assert.deepEqual(
    classifyMutationOutcome({
      reportState: 'unsafe',
      reportFailureCode: 'MUTATION_REPORT_HOST_PATH',
      subprocessResult: { error: undefined, signal: null, status: 0, stderr: '' },
    }),
    {
      classification: 'mutation-portability-failure',
      reason: 'MUTATION_REPORT_HOST_PATH',
    },
  );
});

test('mutation normalization replaces the repository root and rejects unsafe report content', () => {
  const thresholds = { break: 90, high: 100, low: 90 };
  const normalized = normalizeMutationReport(
    mutationReport(),
    thresholds,
    'packages/notifications',
    repoRoot,
  );
  assert.equal(normalized.projectRoot, '.');
  assert.deepEqual(normalized.config, {});
  assert.equal(normalized.files['src/index.ts'].source, undefined);
  assert.equal(normalized.files['src/index.ts'].mutants[0].replacement, undefined);
  assert.throws(
    () =>
      normalizeMutationReport(
        mutationReport({ path: '/Users/example/private.ts' }),
        thresholds,
        'packages/notifications',
        repoRoot,
      ),
    { code: 'MUTATION_REPORT_HOST_PATH' },
  );
  const retainedValueReport = mutationReport();
  retainedValueReport.framework.name = '/Users/example/private-framework';
  assert.throws(
    () =>
      normalizeMutationReport(retainedValueReport, thresholds, 'packages/notifications', repoRoot),
    { code: 'MUTATION_REPORT_HOST_PATH' },
  );
});

test('mutation child environment forces non-incremental execution and strips credentials', () => {
  const child = buildMutationEnvironment({
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    STRYKER_INCREMENTAL: 'true',
    NODE_AUTH_TOKEN: 'npm_examplecredential000000000',
    GITHUB_TOKEN: 'ghp_examplecredential000000000',
    AWS_SECRET_ACCESS_KEY: 'example',
    DEVAI_SIGNING_PRIVATE_KEY: 'example',
    UNRELATED_SECRET: 'example',
  });
  assert.equal(child.STRYKER_INCREMENTAL, 'false');
  assert.equal(child.PATH, process.env.PATH);
  for (const key of [
    'NODE_AUTH_TOKEN',
    'GITHUB_TOKEN',
    'AWS_SECRET_ACCESS_KEY',
    'DEVAI_SIGNING_PRIVATE_KEY',
    'UNRELATED_SECRET',
  ]) {
    assert.equal(child[key], undefined);
  }
});

test('raw mutation reports are removed after every callback exit', () => {
  const workspace = 'packages/notifications';
  const reportDirectory = join(repoRoot, workspace, 'reports/mutation');
  for (const behavior of ['return', 'throw']) {
    mkdirSync(reportDirectory, { recursive: true });
    writeFileSync(join(reportDirectory, 'mutation.json'), '{}');
    if (behavior === 'return') {
      withMutationReportCleanup(repoRoot, workspace, () => undefined);
    } else {
      assert.throws(() =>
        withMutationReportCleanup(repoRoot, workspace, () => {
          throw new Error('bounded test failure');
        }),
      );
    }
    assert.equal(existsSync(reportDirectory), false);
  }
});

test('D24.15 full-roster infrastructure preflight fails before package one', async () => {
  const mutationEvidence = await import('../../scripts/lib/mutation-evidence.mjs');
  const preflight = mutationEvidence.preflightFullMutationInfrastructure;
  assert.equal(
    typeof preflight,
    'function',
    'D24.15 requires exported injectable preflightFullMutationInfrastructure',
  );

  const sentinelEnvironment = Object.freeze({
    CI: 'true',
    STYNX_TEST_PG_HOST: 'sentinel-postgres-host.invalid',
    STYNX_TEST_PG_PORT: '65432',
    STYNX_TEST_PG_TEMPLATE: 'sentinel_template',
    STYNX_TEST_PG_USER: 'sentinel-user',
    PGHOST: 'forbidden-fallback-host.invalid',
    PGPORT: '7654',
    PGUSER: 'forbidden-fallback-user',
    PGPASSWORD: 'github_pat_forbiddenfallback000000000000',
    DATABASE_URL: 'postgresql://forbidden-user:forbidden-password@forbidden-host.invalid/forbidden',
    NODE_AUTH_TOKEN: 'inert-node-auth-marker',
    GITHUB_TOKEN: 'inert-github-token-marker',
    AWS_SECRET_ACCESS_KEY: 'forbidden-ambient-aws-secret',
    DEVAI_SIGNING_PRIVATE_KEY: 'forbidden-ambient-signing-key',
    UNRELATED_SENTINEL: 'forbidden-ambient-sentinel',
  });
  const rejectedDiagnostic =
    '/Users/example/private-workstation github_pat_forbiddendiagnostic000000000000';
  const subprocessResult = (status, { error = undefined, signal = null } = {}) => ({
    error,
    signal,
    status,
    stdout: rejectedDiagnostic,
    stderr: rejectedDiagnostic,
  });
  const fixedFailure = (reason, docker, postgres) => ({
    ok: false,
    mode: 'full-roster',
    classification: 'mutation-harness-failure',
    reason,
    packagesStarted: 0,
    preflight: { docker, postgres },
  });
  const fixtures = [];
  const invoke = ({
    missing = [],
    dockerStatus = 0,
    postgresStatus = 0,
    dockerError = undefined,
    postgresError = undefined,
    dockerSignal = null,
    postgresSignal = null,
  } = {}) => {
    const environment = { ...sentinelEnvironment };
    for (const key of missing) delete environment[key];
    const childEnvironment = buildMutationEnvironment(environment);
    const calls = [];
    const commandRun = (command, arguments_, options = {}) => {
      assert.equal(
        canonicalize(options.env) === canonicalize(childEnvironment),
        true,
        'D24.15 preflight child environment must use buildMutationEnvironment allowlist',
      );
      assert.equal(options.env.CI, 'true');
      assert.equal(options.env.STRYKER_INCREMENTAL, 'false');
      for (const key of [
        'NODE_AUTH_TOKEN',
        'GITHUB_TOKEN',
        'AWS_SECRET_ACCESS_KEY',
        'DEVAI_SIGNING_PRIVATE_KEY',
        'UNRELATED_SENTINEL',
        'PGHOST',
        'PGPORT',
        'PGUSER',
        'PGPASSWORD',
      ]) {
        assert.equal(options.env[key], undefined);
      }
      calls.push([command, [...arguments_]]);
      if (command === 'docker') {
        assert.deepEqual(arguments_, ['info']);
        return subprocessResult(dockerStatus, { error: dockerError, signal: dockerSignal });
      }
      if (command === 'pg_isready') {
        assert.deepEqual(arguments_, [
          '-h',
          environment.STYNX_TEST_PG_HOST,
          '-p',
          environment.STYNX_TEST_PG_PORT,
          '-U',
          environment.STYNX_TEST_PG_USER,
          '-d',
          environment.STYNX_TEST_PG_TEMPLATE,
        ]);
        return subprocessResult(postgresStatus, {
          error: postgresError,
          signal: postgresSignal,
        });
      }
      assert.fail(`D24.15 invoked forbidden command class: ${command}`);
    };
    const result = preflight({ environment, commandRun });
    fixtures.push({ calls, result });
    return { calls, result };
  };
  const dockerCall = [['docker', ['info']]];
  const postgresCall = [
    'pg_isready',
    [
      '-h',
      sentinelEnvironment.STYNX_TEST_PG_HOST,
      '-p',
      sentinelEnvironment.STYNX_TEST_PG_PORT,
      '-U',
      sentinelEnvironment.STYNX_TEST_PG_USER,
      '-d',
      sentinelEnvironment.STYNX_TEST_PG_TEMPLATE,
    ],
  ];

  for (const missingControl of [
    'STYNX_TEST_PG_HOST',
    'STYNX_TEST_PG_PORT',
    'STYNX_TEST_PG_USER',
    'STYNX_TEST_PG_TEMPLATE',
  ]) {
    const fixture = invoke({ missing: [missingControl] });
    assert.deepEqual(
      fixture.result,
      fixedFailure('missing-postgres-controls', 'ready', 'missing-controls'),
    );
    assert.deepEqual(fixture.calls, dockerCall);
  }
  const allMissing = invoke({
    missing: [
      'STYNX_TEST_PG_HOST',
      'STYNX_TEST_PG_PORT',
      'STYNX_TEST_PG_USER',
      'STYNX_TEST_PG_TEMPLATE',
    ],
  });
  assert.deepEqual(
    allMissing.result,
    fixedFailure('missing-postgres-controls', 'ready', 'missing-controls'),
  );
  assert.deepEqual(allMissing.calls, dockerCall);

  const dockerUnreachable = invoke({ dockerStatus: 1, postgresStatus: 1 });
  assert.deepEqual(
    dockerUnreachable.result,
    fixedFailure('docker-unreachable', 'unreachable', 'not-checked'),
  );
  assert.deepEqual(dockerUnreachable.calls, dockerCall);

  const dockerCommandError = invoke({
    dockerError: { message: rejectedDiagnostic },
    dockerStatus: null,
  });
  assert.deepEqual(
    dockerCommandError.result,
    fixedFailure('docker-unreachable', 'unreachable', 'not-checked'),
  );
  assert.deepEqual(dockerCommandError.calls, dockerCall);

  const postgresUnreachable = invoke({ postgresStatus: 1 });
  assert.deepEqual(
    postgresUnreachable.result,
    fixedFailure('postgres-unreachable', 'ready', 'unreachable'),
  );
  assert.deepEqual(postgresUnreachable.calls, [...dockerCall, postgresCall]);

  const postgresCommandSignal = invoke({ postgresSignal: 'SIGTERM', postgresStatus: null });
  assert.deepEqual(
    postgresCommandSignal.result,
    fixedFailure('postgres-unreachable', 'ready', 'unreachable'),
  );
  assert.deepEqual(postgresCommandSignal.calls, [...dockerCall, postgresCall]);

  const simultaneous = invoke({
    missing: ['STYNX_TEST_PG_HOST'],
    dockerStatus: 1,
    postgresStatus: 1,
  });
  assert.deepEqual(
    simultaneous.result,
    fixedFailure('missing-postgres-controls', 'unreachable', 'missing-controls'),
  );
  assert.deepEqual(simultaneous.calls, dockerCall);

  const success = invoke();
  assert.equal(success.result, undefined, 'successful preflight emits no new record');
  assert.deepEqual(success.calls, [...dockerCall, postgresCall]);

  for (const { calls, result } of fixtures) {
    for (const [command, arguments_] of calls) {
      assert.equal(['docker', 'pg_isready'].includes(command), true);
      assert.equal(
        arguments_.some((argument) =>
          /(?:context|run|start|create|clone|skip|retry|socket|fallback|stryker|pnpm)/iu.test(
            String(argument),
          ),
        ),
        false,
      );
    }
    if (result === undefined) continue;
    assert.deepEqual(Object.keys(result).sort(), [
      'classification',
      'mode',
      'ok',
      'packagesStarted',
      'preflight',
      'reason',
    ]);
    assert.deepEqual(Object.keys(result.preflight).sort(), ['docker', 'postgres']);
    const encoded = `${canonicalize(result)}\n`;
    assert.equal(Buffer.byteLength(encoded) <= 512, true);
    for (const forbidden of [
      ...Object.values(sentinelEnvironment),
      rejectedDiagnostic,
      '/Users/',
      'github_pat_',
      'docker info',
      'pg_isready',
    ]) {
      assert.equal(encoded.includes(forbidden), false);
    }
  }

  const helperSource = Function.prototype.toString.call(preflight);
  assert.doesNotMatch(
    helperSource,
    /(?:rmSync|renameSync|mkdirSync|writeFileSync|mutation-stage|mutation-backup|artifactRoot|runPackage|stryker|sanitizeMutationDiagnostic|classifyMutationSubprocess)/u,
  );
  assert.doesNotMatch(
    helperSource,
    /(?:docker\s+(?:context|run|start)|createdb|create\s+database|template\s+clone|setTimeout|sleep|retry|skip-package)/iu,
  );
});

test('D24.15 runner bypasses preflight only for non-executing modes', () => {
  const runnerSource = readFileSync(resolve(repoRoot, 'scripts/run-mutation-evidence.mjs'), 'utf8');
  const preflightCall = runnerSource.lastIndexOf('preflightFullMutationInfrastructure(');
  const normalizeBypass = runnerSource.lastIndexOf('if (!normalizeExisting) {', preflightCall);
  const stagingAction = runnerSource.lastIndexOf(
    '\n  rmSync(stagingDirectory, { recursive: true, force: true });',
  );
  assert.equal(preflightCall > 0, true, 'full-roster preflight must exist');
  assert.equal(
    normalizeBypass > 0 && normalizeBypass < preflightCall,
    true,
    '--normalize-existing must bypass full-roster infrastructure preflight',
  );
  assert.equal(preflightCall < stagingAction, true, 'preflight must precede staging action');
  const preflightBranch = runnerSource.slice(normalizeBypass, stagingAction);
  assert.match(preflightBranch, /if \(!normalizeExisting\) \{/u);
  assert.match(preflightBranch, /preflightFullMutationInfrastructure\(\)/u);
  assert.match(preflightBranch, /JSON\.stringify\([^)]*preflight[^)]*\)/u);
  assert.match(preflightBranch, /process\.exit\(1\)/u);
  assert.doesNotMatch(preflightBranch, /(?:runPackage|mkdirSync|rmSync|renameSync)/u);

  // Replaces the retired focused-mode and composition-mode ordering assertions:
  // both execution modes were removed with the candidate campaign machinery, so
  // the runner must now expose exactly one roster execution path.
  assert.doesNotMatch(runnerSource, /diagnosticPackageName\) \{\n/u);
  assert.doesNotMatch(runnerSource, /freshRoster/u);
  assert.equal(
    (runnerSource.match(/\.map\(runPackage\)/gu) ?? []).length,
    1,
    'exactly one roster execution path must remain',
  );
  assert.equal(
    (runnerSource.match(/preflightFullMutationInfrastructure\(/gu) ?? []).length,
    1,
    'preflight must be invoked exactly once',
  );
});

// Replacement coverage for the retired 'D24.12 focused and full-roster
// publication roots are mechanically independent' test. Focused mode was
// removed with the candidate campaign machinery, so the surviving product
// guarantee is that the single full-roster publication is atomic and
// rollback-safe through a staging directory and a backup directory.
test('full-roster mutation publication is atomic and rollback-safe', () => {
  const runnerSource = readFileSync(resolve(repoRoot, 'scripts/run-mutation-evidence.mjs'), 'utf8');

  assert.doesNotMatch(
    runnerSource,
    /FOCUSED_MUTATION_ARTIFACT_ROOT|focused-attempts|publishFocusedMutationEvidence/u,
    'no focused publication root may remain',
  );
  assert.doesNotMatch(
    runnerSource,
    /mutation-composed-report-set-v1/u,
    'no composed campaign summary kind may remain',
  );

  const publisher = runnerSource.slice(
    runnerSource.indexOf('function publishStagedDirectory()'),
    runnerSource.indexOf('function main()'),
  );
  assert.equal(publisher.length > 0, true, 'a single staged publisher must exist');
  // final is moved aside to backup before staging is promoted, and restored on failure
  assert.match(publisher, /renameSync\(finalDirectory, backupDirectory\)/u);
  assert.match(publisher, /renameSync\(stagingDirectory, finalDirectory\)/u);
  assert.match(publisher, /renameSync\(backupDirectory, finalDirectory\)/u);
  // no partial writes into the live root
  assert.doesNotMatch(publisher, /writeFileSync|canonicalWrite/u);

  // the summary is written into staging, never directly into the published root
  const summary = runnerSource.slice(
    runnerSource.indexOf('function emitSummary('),
    runnerSource.indexOf('function publishStagedDirectory()'),
  );
  assert.match(summary, /canonicalWrite\(join\(stagingDirectory, 'summary\.json'\)/u);
  assert.doesNotMatch(summary, /finalDirectory/u);

  // a failed run restores the previous published root and leaves no staging residue
  const failurePath = runnerSource.slice(runnerSource.indexOf('} catch (error) {'));
  assert.match(failurePath, /rmSync\(stagingDirectory, \{ recursive: true, force: true \}\)/u);
  assert.match(failurePath, /renameSync\(backupDirectory, finalDirectory\)/u);
});

test('notifications keeps the exact roster membership, break floor, and mutate population', async () => {
  const { roster, failures } = discoverMutationRoster(repoRoot);
  assert.deepEqual(failures, []);
  assert.equal(roster.length, 38);
  const notifications = roster.find(
    ({ packageName }) => packageName === '@stynx-nyx/notifications',
  );
  assert.ok(notifications);
  assert.equal(notifications.thresholds.break, 90);
  assert.equal(
    roster.filter(({ packageName }) => packageName === notifications.packageName).length,
    1,
  );
  const config = (await import('../../packages/notifications/stryker.conf.mjs')).default;
  assert.deepEqual(config.mutate, expectedNotificationsMutate);
});
