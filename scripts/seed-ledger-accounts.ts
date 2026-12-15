import '../src/load-env.js';
import { DEFAULT_CURRENCY } from '../src/config/default-currency.js';
import { asNumeric } from '../src/prisma/errors.js';
import { db } from '../src/prisma/db.js';
import { ensureSystemLedgerAccounts } from '../src/ledger/system-accounts.js';
import { requireDevMode } from './require-dev-mode.js';

const DEFAULT_COMPANY_ACCOUNT = {
  name: 'Primary Collections',
  bankName: 'Default Bank',
  accountNumber: 'MWANGA-PRIMARY',
  currency: DEFAULT_CURRENCY,
} as const;

async function main() {
  requireDevMode('seed:ledger-accounts');
  await db.connect({ url: process.env['DATABASE_URL']! });

  const existingCompany = await db.orm.public.CompanyAccount.where({
    accountNumber: DEFAULT_COMPANY_ACCOUNT.accountNumber,
  }).first();

  if (!existingCompany) {
    await db.orm.public.CompanyAccount.create({
      ...DEFAULT_COMPANY_ACCOUNT,
      balance: asNumeric(0),
    });
    console.log('Created default company account:', DEFAULT_COMPANY_ACCOUNT.accountNumber);
  } else {
    console.log('Default company account already exists:', DEFAULT_COMPANY_ACCOUNT.accountNumber);
  }

  const created = await ensureSystemLedgerAccounts(db);
  console.log(created.length ? `Created system ledger accounts: ${created.join(', ')}` : 'System ledger accounts already exist');
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
