import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { getKeyPair, getJwksRepresentation } from '../config/crypto';
import { JwtPayload } from '../types';
import { env } from '../config/env';

export class CryptoService {
  /**
   * Generates a signed RS256 JWT access token
   */
  public generateAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    const { privateKey, keyId } = getKeyPair();
    return jwt.sign(payload, privateKey, {
      algorithm: 'RS256',
      expiresIn: env.JWT_ACCESS_EXPIRATION as any,
      keyid: keyId,
      issuer: 'ledgerguard.io',
      audience: 'ledgerguard-clients',
    });
  }

  /**
   * Generates a signed RS256 JWT refresh token
   */
  public generateRefreshToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    const { privateKey, keyId } = getKeyPair();
    return jwt.sign(payload, privateKey, {
      algorithm: 'RS256',
      expiresIn: env.JWT_REFRESH_EXPIRATION as any,
      keyid: keyId,
      issuer: 'ledgerguard.io',
      audience: 'ledgerguard-clients',
    });
  }

  /**
   * Verifies an RS256 JWT token using the public key
   */
  public verifyToken(token: string): JwtPayload {
    const { publicKey } = getKeyPair();
    return jwt.verify(token, publicKey, {
      algorithms: ['RS256'],
      issuer: 'ledgerguard.io',
      audience: 'ledgerguard-clients',
    }) as JwtPayload;
  }

  /**
   * Computes SHA-256 hash of arbitrary content
   */
  public computeSha256(content: string | object): string {
    const str = typeof content === 'string' ? content : JSON.stringify(content);
    return crypto.createHash('sha256').update(str).digest('hex');
  }

  /**
   * Computes HMAC-SHA256 signature for webhooks or API payload verification
   */
  public computeHmac(payload: string | object, secret: string): string {
    const str = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return crypto.createHmac('sha256', secret).update(str).digest('hex');
  }

  /**
   * Verifies an HMAC-SHA256 signature in constant time
   */
  public verifyHmac(payload: string | object, signature: string, secret: string): boolean {
    const expected = this.computeHmac(payload, secret);
    try {
      return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  /**
   * Gets JWKS JSON for public key distribution
   */
  public getJwks() {
    return getJwksRepresentation();
  }

  /**
   * Gets public key metadata for UI inspection
   */
  public getPublicKeyInfo() {
    const keys = getKeyPair();
    return {
      keyId: keys.keyId,
      fingerprint: keys.fingerprint,
      publicKey: keys.publicKey,
      algorithm: 'RS256',
      format: 'SPKI PEM',
    };
  }
}

export const cryptoService = new CryptoService();
