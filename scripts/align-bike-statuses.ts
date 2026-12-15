/**
 * One-off: set every bike's status from who holds it (see `bikeStatusForAssignment`).
 * Dry run by default; pass --apply to write.
 */
import '../src/load-env.js';
import { bikeStatusForAssignment } from '../src/bikes/bike-status.js';
import { db } from '../src/prisma/db.js';
import { requireDevMode } from './require-dev-mode.js';

async function main() {
  requireDevMode('align:bike-statuses');
  await db.connect({ url: process.env['DATABASE_URL']! });

  const apply = process.argv.includes('--apply');
  const bikes = await db.orm.public.Bike.all();
  let changed = 0;

  for (const bike of bikes) {
    const next = bikeStatusForAssignment(bike);
    if (bike.status === next) {
      continue;
    }
    changed++;
    console.log(`Bike ${bike.id} (${bike.plateNumber}): ${bike.status} → ${next}`);
    if (apply) {
      await db.orm.public.Bike.where({ id: bike.id }).update({ status: next });
    }
  }

  console.log(
    apply
      ? `Updated ${changed} of ${bikes.length} bikes.`
      : `${changed} of ${bikes.length} bikes would change. Re-run with --apply to write.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
