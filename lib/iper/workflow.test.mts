import assert from "node:assert/strict";
import {
  ALL_IPER_ROLES,
  applyTransition,
  canRun,
  displayStatus,
  expiryInfo,
  headerActions,
  NO_IPER_ROLES,
  versionLabel,
} from "./workflow.ts";

const now = new Date("2026-06-01T12:00:00Z");

// Estados heredados y vencimiento derivado.
assert.equal(displayStatus("Observado"), "Observada");
assert.equal(displayStatus("En modificación"), "En actualización");
assert.equal(displayStatus("vigente", "2026-05-01T00:00:00Z", now), "Vencida");
assert.equal(displayStatus("Vigente", "2026-12-01T00:00:00Z", now), "Vigente");
assert.equal(displayStatus(undefined), "Borrador");

// Roles.
const reviewer = { ...NO_IPER_ROLES, revisar: true };
const approver = { ...NO_IPER_ROLES, aprobar: true };
const elaborator = { ...NO_IPER_ROLES, elaborar: true };
assert.equal(canRun("enviar_revision", "Borrador", reviewer), false);
assert.equal(canRun("enviar_revision", "Borrador", elaborator), true);
assert.equal(canRun("aprobar", "En revisión", ALL_IPER_ROLES), false);
assert.deepEqual(headerActions("En aprobación", approver), ["rechazar", "aprobar"]);
assert.deepEqual(headerActions("En aprobación", reviewer), ["revocar_envio_aprobacion"]);
assert.deepEqual(headerActions("En aprobación", ALL_IPER_ROLES), ["rechazar", "aprobar"]);
assert.deepEqual(headerActions("Vencida", elaborator), ["solicitar_actualizacion"]);
assert.deepEqual(headerActions("Vigente", NO_IPER_ROLES), []);

// Ciclo completo de versiones: Rev 0 -> observada -> Rev 1 -> V 1.0 -> actualización -> Rev 1 -> V 2.0.
let s = { status: "Borrador" as const, versionMajor: 0, revision: 0 } as Parameters<typeof applyTransition>[0];
s = applyTransition(s, "enviar_revision", now)!;
assert.equal(versionLabel(s.status, s.versionMajor, s.revision), "Rev 0");
s = applyTransition(s, "observar", now)!;
s = applyTransition(s, "enviar_revision", now)!;
assert.equal(versionLabel(s.status, s.versionMajor, s.revision), "Rev 1");
s = applyTransition(s, "enviar_aprobacion", now)!;
s = applyTransition(s, "aprobar", now)!;
assert.equal(s.status, "Vigente");
assert.equal(versionLabel(s.status, s.versionMajor, s.revision), "V 1.0");
assert.equal(s.expiresAt, "2027-06-01T12:00:00.000Z");
s = applyTransition(s, "solicitar_actualizacion", now)!;
assert.equal(versionLabel(s.status, s.versionMajor, s.revision), "V 1.0");
s = applyTransition(s, "enviar_revision", now)!;
assert.equal(versionLabel(s.status, s.versionMajor, s.revision), "Rev 1");
s = applyTransition(s, "enviar_aprobacion", now)!;
s = applyTransition(s, "aprobar", now)!;
assert.equal(versionLabel(s.status, s.versionMajor, s.revision), "V 2.0");
assert.equal(applyTransition(s, "aprobar", now), null);

// Vencimiento.
assert.deepEqual(expiryInfo("Borrador", null, now), { label: "Vencimiento: No publicada aún", tone: "neutral" });
assert.deepEqual(expiryInfo("Vigente", "2026-06-21T12:00:00Z", now), { label: "Vence en 20 días", tone: "warning" });
assert.deepEqual(expiryInfo("Vencida", "2026-05-27T12:00:00Z", now), { label: "Venció hace 5 días", tone: "danger" });

console.log("iper workflow: ok");
