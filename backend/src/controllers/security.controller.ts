import { Request, Response, NextFunction } from 'express';
import { cryptoService } from '../services/crypto.service';
import { signPayload, verifyPayloadSignature } from '../config/crypto';
import { CustomRequest, UserRole } from '../types';

export class SecurityController {
  public getJwks(req: Request, res: Response) {
    const jwks = cryptoService.getJwks();
    res.setHeader('Content-Type', 'application/json');
    res.status(200).json(jwks);
  }

  public getPublicKey(req: Request, res: Response) {
    const info = cryptoService.getPublicKeyInfo();
    res.status(200).json({
      success: true,
      data: info,
    });
  }

  public signPayload(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const signature = signPayload(req.body.data);
      res.status(200).json({
        success: true,
        data: {
          algorithm: 'RSA-SHA256',
          signature,
          publicKeyFingerprint: cryptoService.getPublicKeyInfo().fingerprint,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public verifyPayload(req: CustomRequest, res: Response, next: NextFunction) {
    try {
      const { data, signature, publicKey } = req.body;
      const isValid = verifyPayloadSignature(data, signature, publicKey);
      res.status(200).json({
        success: true,
        data: {
          isValid,
          verifiedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public getPermissions(req: CustomRequest, res: Response) {
    const role = req.user?.role || UserRole.VIEWER;
    const permissions = {
      role,
      canManageTenants: role === UserRole.SUPER_ADMIN,
      canCreateInvoices: [UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER].includes(role),
      canProcessPayments: [UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE].includes(role),
      canIssueRefunds: [UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN].includes(role),
      canViewLedger: [UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE, UserRole.VIEWER].includes(role),
      canViewAuditLogs: [UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER].includes(role),
      canConfigureSettings: [UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN].includes(role),
    };

    res.status(200).json({
      success: true,
      data: permissions,
    });
  }
}

export const securityController = new SecurityController();
