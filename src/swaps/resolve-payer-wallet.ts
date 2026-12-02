import { apiBadRequest } from '../errors/api-error.js';
import { SwapsCodes } from '../errors/codes.js';
import type { LedgerTx } from '../ledger/ledger.service.js';

/**
 * Single source of truth for "whose wallet pays for this swap":
 * - rider  -> personal wallet (`Wallet.userId`)
 * - owner  -> fleet wallet (`Wallet.ownerId` of the owner linked to that portal user)
 */
export async function resolvePayerWallet(tx: LedgerTx, payer: { id: number; type: string }) {
  if (payer.type === 'owner') {
    const owner = await tx.orm.public.Owner.first({ userId: payer.id });
    const wallet = owner ? await tx.orm.public.Wallet.first({ ownerId: owner.id }) : null;
    if (!wallet) {
      apiBadRequest(SwapsCodes.ownerWalletMissing);
    }
    return wallet;
  }

  const wallet = await tx.orm.public.Wallet.first({ userId: payer.id });
  if (!wallet) {
    apiBadRequest(SwapsCodes.riderWalletMissing);
  }
  return wallet;
}
