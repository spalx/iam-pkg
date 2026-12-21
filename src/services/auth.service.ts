import type { IncomingMessage } from 'http';
import { randomUUID } from 'crypto';
import { CorrelatedMessage, TransportAwareService, transportService, TransportAdapterName, CircuitBreaker } from '@spalx/transport-pkg';
import { IAppPkg, AppRunPriority } from '@spalx/app-life-cycle-pkg';
import { serviceDiscoveryService, ServiceDTO } from '@spalx/service-discovery-pkg';

import {
  AuthenticateDTO,
  DidAuthenticateDTO,
  CreateTokenDTO,
  CreateMFATokenDTO,
  DidCreateTokenDTO,
  RefreshTokenDTO,
  DidRefreshTokenDTO,
  RevokeTokenDTO,
  DidGetJWKSDTO,
  DidIssueTokensDTO,
  ChangePasswordDTO,
  StartExternalSignInDTO,
  DidStartExternalSignInDTO,
  CompleteExternalSignInDTO
} from '../types/auth.dto';
import { AuthAction, SERVICE_NAME } from '../common/constants';

class AuthService extends TransportAwareService implements IAppPkg {
  private sendBreaker: CircuitBreaker<[CorrelatedMessage, Record<string, unknown>], CorrelatedMessage>;

  constructor() {
    super();

    this.sendBreaker = new CircuitBreaker<[CorrelatedMessage, Record<string, unknown>], CorrelatedMessage>(
      (req, options) => transportService.send(req, options),
      {
        timeout: 2000,
        errorThresholdPercentage: 50,
        retryTimeout: 5000,
      }
    );
  }

  async init(): Promise<void> {
    const service: ServiceDTO = await serviceDiscoveryService.getService(SERVICE_NAME);

    this.useTransport(TransportAdapterName.HTTP, { host: service.host, port: service.port });
  }

  getPriority(): number {
    return AppRunPriority.Medium;
  }

  getName(): string {
    return 'iam-auth';
  }

  getDependencies(): IAppPkg[] {
    return [
      transportService,
      serviceDiscoveryService
    ];
  }

  async getJWKS(correlationId?: string): Promise<DidGetJWKSDTO> {
    return (await this.sendActionViaTransport(AuthAction.GetJWKS, {}, correlationId) as DidGetJWKSDTO);
  }

  async authenticate(data: AuthenticateDTO, correlationId?: string): Promise<DidAuthenticateDTO> {
    return (await this.sendActionViaTransport(AuthAction.Authenticate, data, correlationId) as DidAuthenticateDTO);
  }

  async createToken(data: CreateTokenDTO | CreateMFATokenDTO, request?: IncomingMessage, correlationId?: string): Promise<DidCreateTokenDTO> {
    if (request) {
      const fingerprints = [
        this.getClientIpFromRequest(request),
        this.getUserAgentFromRequest(request)
      ].filter(Boolean);
      data.fingerprints = fingerprints;
    }

    return (await this.sendActionViaTransport(AuthAction.CreateToken, data, correlationId) as DidCreateTokenDTO);
  }

  async changePassword(data: ChangePasswordDTO, request?: IncomingMessage, correlationId?: string): Promise<DidIssueTokensDTO> {
    if (request) {
      data.fingerprints = this.getFingerprintsFromRequest(request);
    }

    return (await this.sendActionViaTransport(AuthAction.ChangePassword, data, correlationId) as DidIssueTokensDTO);
  }

  async startExternalSignIn(data: StartExternalSignInDTO, correlationId?: string): Promise<DidStartExternalSignInDTO> {
    return (await this.sendActionViaTransport(AuthAction.StartExternalSignIn, data, correlationId) as DidStartExternalSignInDTO);
  }

  async completeExternalSignIn(data: CompleteExternalSignInDTO, request?: IncomingMessage, correlationId?: string): Promise<DidIssueTokensDTO> {
    if (request) {
      data.fingerprints = this.getFingerprintsFromRequest(request);
    }

    return (await this.sendActionViaTransport(AuthAction.CompleteExternalSignIn, data, correlationId) as DidIssueTokensDTO);
  }

  async refreshToken(data: RefreshTokenDTO, request?: IncomingMessage, correlationId?: string): Promise<DidRefreshTokenDTO> {
    if (request) {
      const fingerprints = [
        this.getClientIpFromRequest(request),
        this.getUserAgentFromRequest(request)
      ].filter(Boolean);
      data.fingerprints = fingerprints;
      data.min_fingerprints_to_match = 2;
    }

    return (await this.sendActionViaTransport(AuthAction.RefreshToken, data, correlationId) as DidRefreshTokenDTO);
  }

  async revokeToken(data: RevokeTokenDTO, correlationId?: string): Promise<void> {
    await this.sendActionViaTransport(AuthAction.RevokeToken, data, correlationId);
  }

  private async sendActionViaTransport(action: AuthAction, data: object, correlationId?: string): Promise<object> {
    const message: CorrelatedMessage = CorrelatedMessage.create(
      correlationId || randomUUID(),
      action,
      this.getActiveTransport(),
      data
    );

    const response: CorrelatedMessage = await this.sendBreaker.exec(message, this.getActiveTransportOptions());
    return response.data;
  }

  private getFingerprintsFromRequest(req: IncomingMessage): string[] {
    return [
      this.getClientIpFromRequest(req),
      this.getUserAgentFromRequest(req)
    ].filter(Boolean);
  }

  private getClientIpFromRequest(req: IncomingMessage): string {
    const xForwardedFor = req.headers['x-forwarded-for'];

    if (typeof xForwardedFor === 'string') {
      const ips = xForwardedFor.split(',').map((ip: string) => ip.trim());
      return ips[0];
    }

    if (Array.isArray(xForwardedFor)) {
      const firstHeader = xForwardedFor[0];
      if (typeof firstHeader === 'string') {
        const ips = firstHeader.split(',').map((ip: string) => ip.trim());
        return ips[0];
      }
    }

    return req.socket?.remoteAddress || '';
  }

  private getUserAgentFromRequest(req: IncomingMessage): string {
    const userAgent = req.headers['user-agent'];

    if (typeof userAgent === 'string') {
      return userAgent;
    }

    if (Array.isArray(userAgent)) {
      const firstAgent = userAgent[0];
      if (typeof firstAgent === 'string') {
        return firstAgent;
      }
    }

    return '';
  }
}

export default new AuthService();
