export const STYNX_CORE_OPTIONS = Symbol('STYNX_CORE_OPTIONS');
export const STYNX_CORE_CONFIG = Symbol('STYNX_CORE_CONFIG');
export const STYNX_SYSTEM_OPERATION_SINK = Symbol('STYNX_SYSTEM_OPERATION_SINK');
export const STYNX_ERROR_TRANSLATOR = Symbol('STYNX_ERROR_TRANSLATOR');
/**
 * Route metadata key marking a handler or controller public: the STYNX
 * authentication guards let it through without a bearer token. It lives in
 * core so that packages which do not depend on `@stynx-nyx/auth` (for example
 * `@stynx-nyx/health`) can mark their routes; `@stynx-nyx/auth` re-exports it
 * under the same name and its `@Public()` decorator writes it.
 */
export const STYNX_PUBLIC_ROUTE: unique symbol = Symbol('STYNX_PUBLIC_ROUTE');

export interface SystemOperationRecord {
  reason: string;
  requestId: string;
  actorId?: string;
  occurredAt: string;
}

export interface SystemOperationSink {
  write(record: SystemOperationRecord): Promise<void> | void;
}

export interface ErrorTranslator {
  translate(key: string, locale: string, vars?: Record<string, unknown>): string;
}
