import assert from "node:assert/strict";
import { daysFromToday, dueLabel, effectiveStatus, statusForProgress, todayYmd } from "./activityStatus.ts";

const today = "2026-10-15";

assert.equal(todayYmd(new Date(2026, 0, 5, 23, 30)), "2026-01-05");
assert.equal(daysFromToday("2026-10-20", today), 5);
assert.equal(daysFromToday("2026-09-30", today), -15);

assert.equal(statusForProgress({ endDate: "2026-12-01" }, 100, today), "Cumplida");
assert.equal(statusForProgress({ endDate: "2026-12-01" }, 40, today), "En curso");
assert.equal(statusForProgress({ endDate: "2026-12-01" }, 0, today), "Pendiente");
assert.equal(statusForProgress({ endDate: "2026-10-01" }, 40, today), "Atrasada");

assert.equal(effectiveStatus({ status: "Pendiente", endDate: "2026-10-14" }, today), "Atrasada");
assert.equal(effectiveStatus({ status: "Cumplida", endDate: "2026-10-14" }, today), "Cumplida");
assert.equal(effectiveStatus({ status: "Atrasada", endDate: "2026-11-01" }, today), "En curso");

assert.equal(dueLabel("2026-09-30", today), "Venció hace 15 días");
assert.equal(dueLabel("2026-10-16", today), "Vence en 1 día");
assert.equal(dueLabel(today, today), "Vence hoy");

console.log("activityStatus: ok");
