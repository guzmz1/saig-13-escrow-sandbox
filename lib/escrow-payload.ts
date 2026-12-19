import { loadDatabase } from "./db";
import { computeReconciliation, getUserDailyUsedCents } from "./escrow-engine";

export function buildEscrowPayload(db=loadDatabase()) {
  const nowIso = new Date().toISOString();
  const reconciliation = computeReconciliation(db);
  const studentsWithUsage = db.students.map((s) => ({
    ...s,
    dailyUsedCents: getUserDailyUsedCents(db, s.id, nowIso),
  }));

  return {
    updatedAt: db.updatedAt,
    limits: db.limits,
    escrowPoolCents: db.escrowPoolCents,
    students: studentsWithUsage,
    escrowOrders: db.escrowOrders,
    ledger: db.ledger,
    reconciliation,
    historicalSeedCount: db.historicalSeedOrders.length,
  };
}
