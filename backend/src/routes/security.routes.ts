import { Router } from 'express';
import { securityController } from '../controllers/security.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

// Public JWKS for asymmetric verification
router.get('/jwks.json', securityController.getJwks);
router.get('/public-key', securityController.getPublicKey);

// Authenticated cryptographic endpoints
router.post('/sign-payload', authenticate, securityController.signPayload);
router.post('/verify-signature', authenticate, securityController.verifyPayload);
router.get('/permissions', authenticate, securityController.getPermissions);

export default router;
