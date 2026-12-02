import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma.service.js';
import { apiBadRequest } from '../errors/api-error.js';
import { SwapsCodes } from '../errors/codes.js';

/** Only station executives run swaps; back-office roles must not be recorded as the operator. */
const swapOperatorTypes = new Set(['swapper']);

export async function requireSwapper(prisma: PrismaService, swapperId: number) {
  const user = await prisma.db.orm.public.User.first({ id: swapperId });

  if (!user) {
    throw new NotFoundException(`User with id ${swapperId} not found`);
  }

  if (!user.isActive) {
    apiBadRequest(SwapsCodes.operatorInactive);
  }

  if (!swapOperatorTypes.has(user.type)) {
    apiBadRequest(SwapsCodes.operatorNotAllowed);
  }

  return user;
}