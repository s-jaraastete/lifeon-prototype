import assert from "node:assert/strict";
import { mergeIperMatrixLists } from "./iperMatrixPersistence.ts";

const base = { code: "MA-1", name: "M", workCenter: "", responsible: "", totalRecords: 0, intolerableRisks: 0, expiryText: "" };

// Copia local más nueva pero con estado viejo: el flujo de la base de datos manda.
const local = [{ ...base, id: "org_a_m-1", status: "Borrador", updatedAt: "2026-12-02T00:00:00Z", responsible: "Local" }];
const remote = [{ ...base, id: "org_a_m-1", status: "Vigente", versionMajor: 1, revision: 0, expiresAt: "2027-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" }];
const [merged] = mergeIperMatrixLists(local as never, remote as never, "org_a");
assert.equal(merged.status, "Vigente");
assert.equal(merged.versionMajor, 1);
assert.equal(merged.responsible, "Local");

// Sin migración (versionMajor undefined) se conserva la regla por fecha.
const [legacy] = mergeIperMatrixLists(local as never, [{ ...remote[0], versionMajor: undefined }] as never, "org_a");
assert.equal(legacy.status, "Borrador");

console.log("iper persistence merge: ok");
