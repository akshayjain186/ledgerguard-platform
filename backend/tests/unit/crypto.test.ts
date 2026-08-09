import { cryptoService } from '../../src/services/crypto.service';
import { initializeCryptoKeys, signPayload, verifyPayloadSignature } from '../../src/config/crypto';
import { UserRole } from '../../src/types';

describe('Crypto & RSA-256 Asymmetric Layer Unit Tests', () => {
  beforeAll(() => {
    initializeCryptoKeys();
  });

  it('should generate valid RS256 JWT access and refresh tokens and decode them', () => {
    const payload = {
      userId: 'usr_test123',
      email: 'test@ledgerguard.io',
      role: UserRole.TENANT_ADMIN,
      tenantId: 'ten_test',
      tenantSlug: 'test-org',
    };

    const token = cryptoService.generateAccessToken(payload);
    expect(token).toBeDefined();
    expect(typeof token).toBe('string');

    const decoded = cryptoService.verifyToken(token);
    expect(decoded.userId).toBe(payload.userId);
    expect(decoded.email).toBe(payload.email);
    expect(decoded.role).toBe(payload.role);
    expect(decoded.tenantSlug).toBe(payload.tenantSlug);
  });

  it('should compute and verify asymmetric RSA-256 signatures on payloads', () => {
    const payload = { invoiceId: 'INV-1001', amount: 5000, currency: 'USD' };
    const signature = signPayload(payload);
    expect(signature).toBeDefined();

    const isValid = verifyPayloadSignature(payload, signature);
    expect(isValid).toBe(true);

    const isTampered = verifyPayloadSignature({ ...payload, amount: 999999 }, signature);
    expect(isTampered).toBe(false);
  });

  it('should generate valid JWKS structure with kid and alg RS256', () => {
    const jwks = cryptoService.getJwks();
    expect(jwks.keys).toBeDefined();
    expect(jwks.keys.length).toBeGreaterThan(0);
    expect(jwks.keys[0]!.alg).toBe('RS256');
    expect(jwks.keys[0]!.use).toBe('sig');
    expect(jwks.keys[0]!.kid).toBeDefined();
  });
});
