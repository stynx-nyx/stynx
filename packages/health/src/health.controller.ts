import {
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Req,
  Res,
  ServiceUnavailableException,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { HealthCheckError } from '@nestjs/terminus';
import { STYNX_PUBLIC_ROUTE } from '@stynx-nyx/core';
import { StynxPlatformInfoGuard } from './info.guard.js';
import { StynxMetricsService } from './metrics.service.js';
import { StynxHealthService } from './health.service.js';
import { STYNX_HEALTH_OPTIONS, type StynxHealthModuleOptions } from './tokens.js';

export interface RequestLike {
  ip?: string;
}

export interface ResponseLike {
  setHeader(name: string, value: string): void;
  send(body: string): void;
}

@Controller()
export class StynxHealthController {
  constructor(
    private readonly healthService: StynxHealthService,
    private readonly metrics: StynxMetricsService,
    @Inject(STYNX_HEALTH_OPTIONS)
    private readonly options: StynxHealthModuleOptions,
  ) {}

  /**
   * Liveness and readiness are public: orchestrators and load balancers probe
   * them without a bearer token, also under a globally registered
   * `StynxAuthGuard` (stynx-nyx/stynx#429). Set `readinessDetails: 'omit'`
   * so a failing `/readyz` does not expose dependency error details.
   */
  @SetMetadata(STYNX_PUBLIC_ROUTE, true)
  @Get('/healthz')
  liveness() {
    return {
      status: 'ok',
    };
  }

  @SetMetadata(STYNX_PUBLIC_ROUTE, true)
  @Get('/readyz')
  async readiness() {
    try {
      return await this.healthService.readiness();
    } catch (error) {
      if (error instanceof HealthCheckError) {
        throw new ServiceUnavailableException(
          this.options.readinessDetails === 'omit' ? { status: 'error' } : error.causes,
        );
      }
      throw error;
    }
  }

  @Get('/metrics')
  async metricsEndpoint(@Req() request: RequestLike, @Res() response: ResponseLike) {
    const allowlist = this.options.metricsIpAllowlist ?? [];
    const clientIp = request.ip ?? '';
    if (allowlist.length > 0 && !allowlist.includes(clientIp)) {
      throw new ForbiddenException('Metrics endpoint is restricted');
    }
    response.setHeader('content-type', this.metrics.registry.contentType);
    response.send(await this.metrics.render());
  }

  @UseGuards(StynxPlatformInfoGuard)
  @Get('/info')
  info() {
    return {
      status: 'ok',
      ...(this.options.appInfo ?? {}),
    };
  }
}
