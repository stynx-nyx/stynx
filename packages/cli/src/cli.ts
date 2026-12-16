import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Command } from 'commander';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import {
  adoptApply,
  adoptApplyProposedPermissions,
  adoptScan,
  formatAdoptScanHuman,
  linkCognitoUsers,
} from './adopt.js';
import { verifyAuditChain } from './audit.js';
import { runDoctor } from './doctor.js';
import { scaffoldApp } from './init.js';
import { migrateDown, migrateRedo, migrateUp, migrationStatus } from './migrate.js';
import { generateRopaFromApp } from './privacy-ropa.js';
import { generateModule } from './generate-module.js';
import {
  defaultDdlRoots,
  defaultRouteRoots,
  exitCodeFor,
  formatCheckText,
  formatWriteText,
  runCheck,
  runWrite,
  type CheckCommandName,
  type CheckOptions,
  type WriteCommandName,
} from './checks.js';

export function buildProgram(): Command {
  const program = new Command();
  program.name('stynx');

  program
    .command('init')
    .argument('<app-name>')
    .option('--angular', 'Scaffold Angular workspace files', false)
    .option('--dir <dir>', 'Output directory', process.cwd())
    .action((appName, options) => {
      const targetDir = resolve(options.dir, appName);
      mkdirSync(targetDir, { recursive: true });
      scaffoldApp(targetDir, appName, options.angular);
      console.log(targetDir);
    });

  // Only the flags given become runner options, so an omitted flag keeps the runner's default.
  const migrateOptions = (options: {
    rolePrefix?: string;
    migrationsDir?: string;
  }): [] | [{ rolePrefix?: string; migrationDir?: string }] => {
    const runnerOptions = {
      ...(options.rolePrefix === undefined ? {} : { rolePrefix: options.rolePrefix }),
      ...(options.migrationsDir === undefined ? {} : { migrationDir: resolve(options.migrationsDir) }),
    };
    return Object.keys(runnerOptions).length === 0 ? [] : [runnerOptions];
  };
  const migrationsDirFlag = '--migrations-dir <path>';
  const migrationsDirDescription =
    'Platform migration directory (default: packages/data/migrations/platform if present, else the installed @stynx-nyx/data)';
  const migrate = program.command('migrate');
  migrate
    .command('status')
    .option('--database-url <url>', 'PostgreSQL URL (default: the PG* environment)')
    .option(migrationsDirFlag, migrationsDirDescription)
    .action(async (options) => {
      console.log(JSON.stringify(await migrationStatus(process.cwd(), options.databaseUrl, ...migrateOptions(options)), null, 2));
    });
  migrate
    .command('up')
    .option('--database-url <url>', 'PostgreSQL URL (default: the PG* environment)')
    .option('--dry', 'Dry-run pending list', false)
    .option('--role-prefix <prefix>', 'Product role prefix for the platform roles (default stynx)')
    .option(migrationsDirFlag, migrationsDirDescription)
    .action(async (options) => {
      console.log(JSON.stringify(await migrateUp(process.cwd(), options.databaseUrl, options.dry, ...migrateOptions(options)), null, 2));
    });
  migrate
    .command('down')
    .option('--database-url <url>', 'PostgreSQL URL (default: the PG* environment)')
    .option('--steps <n>', 'How many applied migrations to roll back', '1')
    .option('--dry', 'Dry-run rollback list', false)
    .option('--role-prefix <prefix>', 'Product role prefix for the platform roles (default stynx)')
    .option(migrationsDirFlag, migrationsDirDescription)
    .action(async (options) => {
      console.log(JSON.stringify(await migrateDown(process.cwd(), options.databaseUrl, Number(options.steps), options.dry, ...migrateOptions(options)), null, 2));
    });
  migrate
    .command('redo')
    .option('--database-url <url>', 'PostgreSQL URL (default: the PG* environment)')
    .option('--dry', 'Dry-run redo plan', false)
    .option('--role-prefix <prefix>', 'Product role prefix for the platform roles (default stynx)')
    .option(migrationsDirFlag, migrationsDirDescription)
    .action(async (options) => {
      console.log(JSON.stringify(await migrateRedo(process.cwd(), options.databaseUrl, options.dry, ...migrateOptions(options)), null, 2));
    });

  program
    .command('doctor')
    .option('--dir <dir>', 'Workspace directory', process.cwd())
    .action((options) => {
      const result = runDoctor(resolve(options.dir));
      process.stdout.write(result.stdout);
      process.stderr.write(result.stderr);
      process.exitCode = result.exitCode;
    });

  const privacy = program.command('privacy');
  privacy
    .command('ropa')
    .option('--dir <dir>', 'App directory', process.cwd())
    .action((options) => {
      process.stdout.write(generateRopaFromApp(resolve(options.dir)));
    });

  const audit = program.command('audit');
  audit
    .command('verify')
    .requiredOption('--database-url <url>')
    .option('--tenant-id <uuid>', 'Verify a single tenant chain')
    .option('--limit <n>', 'Maximum events to verify per tenant', '1000')
    .option('--format <format>', 'human or json', 'human')
    .action(async (options) => {
      const result = await verifyAuditChain(options.databaseUrl, {
        tenantId: options.tenantId,
        limit: Number(options.limit),
      });
      if (options.format === 'json') {
        console.log(JSON.stringify(result, null, 2));
      } else if (result.valid) {
        console.log(`OK audit chain valid (${result.totalChecked} event(s), ${result.tenants.length} tenant(s))`);
      } else {
        const broken = result.tenants.find((tenant) => !tenant.valid);
        console.log(`BROKEN audit chain tenant=${broken?.tenantId ?? 'unknown'} event=${broken?.firstBrokenEventId ?? 'unknown'}`);
      }
      process.exitCode = result.valid ? 0 : 1;
    });

  const adopt = program.command('adopt');
  adopt
    .command('scan')
    .option('--format <format>', 'json or human', 'json')
    .option('--dir <dir>', 'Target directory', process.cwd())
    .action((options) => {
      const report = adoptScan(resolve(options.dir));
      if (options.format === 'human') {
        console.log(formatAdoptScanHuman(report));
        return;
      }
      console.log(JSON.stringify(report, null, 2));
    });
  adopt
    .command('apply')
    .option('--dir <dir>', 'Target directory', process.cwd())
    .option('--dry-run', 'Report without writing', false)
    .action((options) => {
      console.log(JSON.stringify(adoptApply(resolve(options.dir), options.dryRun), null, 2));
    });
  adopt
    .command('apply-proposed-permissions')
    .requiredOption('--replacement <placeholder=value...>', 'Replacement pairs', (value, acc: string[] = []) => {
      acc.push(value);
      return acc;
    })
    .option('--dir <dir>', 'Target directory', process.cwd())
    .action((options) => {
      const replacements = Object.fromEntries(
        (options.replacement as string[]).map((entry) => {
          const [key, value] = entry.split('=');
          return [key, value];
        }),
      );
      console.log(adoptApplyProposedPermissions(resolve(options.dir), replacements));
    });
  adopt
    .command('link-cognito-users')
    .requiredOption('--users-json <path>')
    .requiredOption('--cognito-json <path>')
    .option('--dry-run', 'Only report matches', false)
    .action((options) => {
      const users = parse(readFileSync(resolve(options.usersJson), 'utf8')) as Array<{ id: string; email: string }>;
      const cognitoUsers = parse(readFileSync(resolve(options.cognitoJson), 'utf8')) as Array<{ sub: string; email: string }>;
      console.log(JSON.stringify(linkCognitoUsers(users, cognitoUsers), null, 2));
    });

  // Read-only check entry points (D-057): one JSON document on stdout with --json; exit 0/1/2.
  const check = (name: CheckCommandName, description: string) =>
    program
      .command(name)
      .description(description)
      .option('--json', 'Print one JSON report on stdout', false);
  const emit = async (name: CheckCommandName, options: CheckOptions & { json?: boolean }) => {
    const report = await runCheck(name, options);
    process.stdout.write(options.json ? `${JSON.stringify(report, null, 2)}\n` : formatCheckText(report));
    process.exitCode = exitCodeFor(report);
  };
  check('list-routes', 'Inventory declared Nest routes under the roots')
    .option('--roots <roots>', 'Comma-separated roots; * matches one directory', defaultRouteRoots)
    .action((options: CheckOptions & { json?: boolean }) => emit('list-routes', options));
  check('verify-stynx-boundary', 'Check imports against the .stynxrc.json boundary').action(
    (options: { json?: boolean }) => emit('verify-stynx-boundary', options),
  );
  check('verify-api-coverage', 'Compare declared routes with the committed OpenAPI document')
    .option('--strict', 'Treat drift as a failure', false)
    .action((options: CheckOptions & { json?: boolean }) => emit('verify-api-coverage', options));
  check('verify-openapi-contract', 'Check the OpenAPI document structure').action(
    (options: { json?: boolean }) => emit('verify-openapi-contract', options),
  );
  check('verify-public-api-baselines', 'Compare built declarations with the baselines').action(
    (options: { json?: boolean }) => emit('verify-public-api-baselines', options),
  );
  check('verify-rls-negative', 'Check tenant-scoped tables for enabled, forced RLS policies')
    .option('--ddl <roots>', 'Comma-separated DDL roots or files; * matches one directory', defaultDdlRoots)
    .action((options: CheckOptions & { json?: boolean }) => emit('verify-rls-negative', options));

  // Write pair of the generated contracts (#422): the same engines, writing the documents the
  // checks above compare against.
  const writeEntry = (group: string, command: WriteCommandName, description: string) =>
    program
      .command(group)
      .description(`${description} (subcommand: write)`)
      .command('write')
      .description(description)
      .option('--json', 'Print one JSON report on stdout', false)
      .action(async (options: { json?: boolean }) => {
        const report = await runWrite(command, process.cwd());
        process.stdout.write(
          options.json ? `${JSON.stringify(report, null, 2)}\n` : formatWriteText(report),
        );
        process.exitCode = exitCodeFor(report);
      });
  writeEntry('api-docs', 'api-docs write', 'Write the OpenAPI document(s) from the declared routes');
  writeEntry(
    'public-api-baselines',
    'public-api-baselines write',
    'Write the public-API baselines from the built declarations',
  );

  const generate = program.command('generate');
  generate.exitOverride();
  const generateModuleCommand = generate.command('module');
  generateModuleCommand.exitOverride();
  generateModuleCommand
    .requiredOption('--blueprint <json>', 'UTF-8 JSON blueprint')
    .requiredOption('--out <directory>', 'New output directory')
    .option('--check', 'Compare an existing output without writing', false)
    .action((options) => {
      generateModule(options.blueprint, options.out, options.check);
    });

  return program;
}
