import type { ModuleRef } from '@nestjs/core';
import {
  RequestContext,
  RequestContextMutationError,
  RequestContextMutator,
} from '@stynx-nyx/core';
import { CatalogService } from '../../src/catalog.service.js';
import { LocaleService } from '../../src/locale.service.js';

// stynx-nyx/stynx#424: an id-less probe runs without a request frame, so core
// refuses every context mutation. Locale resolution must still answer.
function service(patch: () => void): LocaleService {
  const providers = new Map<unknown, unknown>([
    [RequestContext, { hasActiveContext: vi.fn(() => false) }],
    [RequestContextMutator, { patch: vi.fn(patch) }],
  ]);
  const moduleRef = {
    get: vi.fn((token: unknown) => providers.get(token)),
  } as unknown as ModuleRef;
  const catalog = {
    supportedLocales: vi.fn(() => ['en-US', 'pt-BR']),
    defaultLocale: vi.fn(() => 'en-US'),
  } as unknown as CatalogService;
  return new LocaleService(moduleRef, catalog);
}

describe('LocaleService without a request frame', () => {
  it('resolves the Accept-Language locale when core refuses the mutation', async () => {
    const refused = service(() => {
      throw new RequestContextMutationError();
    });
    await expect(refused.resolve('pt-BR')).resolves.toBe('pt-BR');
  });

  it('resolves the default locale when core refuses the mutation', async () => {
    const refused = service(() => {
      throw new RequestContextMutationError();
    });
    await expect(refused.resolve(undefined)).resolves.toBe('en-US');
  });

  it('still surfaces any other mutation failure', async () => {
    const broken = service(() => {
      throw new Error('mutator failed');
    });
    await expect(broken.resolve('pt-BR')).rejects.toThrow('mutator failed');
  });
});
