import { Response, NextFunction } from 'express';
import { CustomRequest } from '../types';
import { verifyPayloadSignature } from '../config/crypto';
import { BadRequestError } from '../errors/AppError';
import { APP_CONSTANTS } from '../constants';

export function enforcePayloadSignature(req: CustomRequest, res: Response, next: NextFunction) {
  const signature = req.headers[APP_CONSTANTS.SIGNATURE_HEADER] as string;
  if (!signature) {
    return next(new BadRequestError(`Missing required cryptographic signature header '${APP_CONSTANTS.SIGNATURE_HEADER}'.`));
  }

  const isValid = verifyPayloadSignature(req.body, signature);
  if (!isValid) {
    return next(new BadRequestError('Cryptographic payload signature verification failed. Tampered or invalid payload.'));
  }

  next();
}
