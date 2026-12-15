import type { Database } from '@stynx-nyx/data';

/**
 * Injection token of the {@link TenantDirectory} the `StynxAuthGuard` asks
 * whether a verified token's `tenant_id` names a tenant of the platform
 * (stynx-nyx/stynx#428). `StynxAuthModule.forRoot` provides it: the
 * `tenantDirectory` option when given, otherwise a {@link DatabaseTenantDirectory}
 * when `@stynx-nyx/data`'s `Database` is available, otherwise `null` (no check).
 */
export const STYNX_TENANT_DIRECTORY = Symbol('STYNX_TENANT_DIRECTORY');

/** The verified identity a tenant lookup runs for. */
export interface TenantDirectoryLookup {
  /** The verified token's `tenant_id` claim. */
  tenantId: string;
  /** The verified token's `sub` claim. */
  actorId: string;
}

/** Answers whether a tenant id names a tenant of the platform. */
export interface TenantDirectory {
  exists(lookup: TenantDirectoryLookup): Promise<boolean> | boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * The platform tenant directory: `tenancy.tenants`, read through the `app`
 * role in a read-only transaction scoped to the looked-up tenant, so the
 * table's tenant-isolation policy shows at most that one row. An id that is
 * not a UUID cannot name a tenant and is answered without a query.
 */
export class DatabaseTenantDirectory implements TenantDirectory {
  constructor(private readonly database: Database) {}

  async exists({ tenantId, actorId }: TenantDirectoryLookup): Promise<boolean> {
    if (!UUID_PATTERN.test(tenantId)) return false;
    return this.database.withRequestContext({ tenantId, actorId }, () =>
      this.database.tx(
        async (trx) => {
          const result = await trx.query<{ found: boolean }>(
            'select exists (select 1 from tenancy.tenants where id = $1::uuid) as found',
            [tenantId],
          );
          return result.rows[0]?.found === true;
        },
        { readonly: true },
      ),
    );
  }
}
