import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from './env';
import { logger } from './logger';

interface KeyPair {
  publicKey: string;
  privateKey: string;
  keyId: string;
  fingerprint: string;
}

let activeKeyPair: KeyPair;

export function initializeCryptoKeys(): KeyPair {
  if (activeKeyPair) {
    return activeKeyPair;
  }

  // 1. Check environment variables
  if (env.RSA_PRIVATE_KEY && env.RSA_PUBLIC_KEY) {
    const pub = env.RSA_PUBLIC_KEY.replace(/\\n/g, '\n');
    const priv = env.RSA_PRIVATE_KEY.replace(/\\n/g, '\n');
    const fingerprint = crypto.createHash('sha256').update(pub).digest('hex').substring(0, 16);
    activeKeyPair = {
      publicKey: pub,
      privateKey: priv,
      keyId: `lg-key-${fingerprint}`,
      fingerprint,
    };
    logger.info(`🔐 Loaded RSA-256 Asymmetric Keypair from environment (Key ID: ${activeKeyPair.keyId})`);
    return activeKeyPair;
  }

  // 2. Check local persistent keys folder for smooth development reloads
  const keysDir = path.resolve(process.cwd(), '.keys');
  const pubPath = path.join(keysDir, 'public.pem');
  const privPath = path.join(keysDir, 'private.pem');

  if (fs.existsSync(pubPath) && fs.existsSync(privPath)) {
    try {
      const publicKey = fs.readFileSync(pubPath, 'utf8');
      const privateKey = fs.readFileSync(privPath, 'utf8');
      const fingerprint = crypto.createHash('sha256').update(publicKey).digest('hex').substring(0, 16);
      const keyId = `lg-key-${fingerprint}`;
      activeKeyPair = { publicKey, privateKey, keyId, fingerprint };
      logger.info(`🔐 Loaded persistent RSA-256 Keypair from .keys directory [Key ID: ${keyId}]`);
      return activeKeyPair;
    } catch {
      // Fall through to generate
    }
  }

  // 3. Auto-generate 2048-bit RSA key pair
  logger.info('🔐 Generating new 2048-bit RSA-256 Asymmetric Keypair for Zero-Knowledge API Gateway...');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
    },
  });

  try {
    if (!fs.existsSync(keysDir)) {
      fs.mkdirSync(keysDir, { recursive: true });
    }
    fs.writeFileSync(pubPath, publicKey, 'utf8');
    fs.writeFileSync(privPath, privateKey, 'utf8');
  } catch {}

  const fingerprint = crypto.createHash('sha256').update(publicKey).digest('hex').substring(0, 16);
  const keyId = `lg-key-${fingerprint}`;

  activeKeyPair = {
    publicKey,
    privateKey,
    keyId,
    fingerprint,
  };

  logger.info(`✅ RSA-256 Asymmetric Keypair initialized and cached [Key ID: ${keyId}]`);
  return activeKeyPair;
}

export function getKeyPair(): KeyPair {
  if (!activeKeyPair) {
    return initializeCryptoKeys();
  }
  return activeKeyPair;
}

export function getJwksRepresentation() {
  const keys = getKeyPair();
  const pubKeyObject = crypto.createPublicKey(keys.publicKey);
  const jwk = pubKeyObject.export({ format: 'jwk' });

  return {
    keys: [
      {
        ...jwk,
        kid: keys.keyId,
        use: 'sig',
        alg: 'RS256',
      },
    ],
  };
}

export function signPayload(data: object | string, privateKey?: string): string {
  const priv = privateKey || getKeyPair().privateKey;
  const content = typeof data === 'string' ? data : JSON.stringify(data);
  const sign = crypto.createSign('SHA256');
  sign.update(content);
  sign.end();
  return sign.sign(priv, 'base64');
}

export function verifyPayloadSignature(data: object | string, signatureBase64: string, publicKey?: string): boolean {
  try {
    const pub = publicKey || getKeyPair().publicKey;
    const content = typeof data === 'string' ? data : JSON.stringify(data);
    const verify = crypto.createVerify('SHA256');
    verify.update(content);
    verify.end();
    return verify.verify(pub, signatureBase64, 'base64');
  } catch (err) {
    return false;
  }
}
