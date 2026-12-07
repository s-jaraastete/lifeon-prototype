import assert from "node:assert/strict";
import { recordState, riskCode, splitProcess, splitTask } from "./records.ts";

assert.deepEqual(splitProcess({ process: "Bodega › Recepción", area: undefined }), { area: "Bodega", process: "Recepción" });
assert.deepEqual(splitProcess({ process: "Recepción", area: "Bodega" }), { area: "Bodega", process: "Recepción" });
assert.deepEqual(splitTask("[Descarga] Mover pallets"), { subprocess: "Descarga", task: "Mover pallets" });
assert.deepEqual(splitTask("Mover pallets"), { subprocess: "", task: "Mover pallets" });
assert.equal(riskCode("[R-05] Caída (Seguridad)"), "R-05");
assert.equal(riskCode("Caída"), "Caída");

const full = { probInitial: 3, sevInitial: 4, probResidual: 1, sevResidual: 2, controls: "Arnés" };
assert.equal(recordState(full), "Evaluado");
assert.equal(recordState({ ...full, controls: " " }), "Borrador");
assert.equal(recordState({ ...full, probInitial: 0 }), "No iniciado");
console.log("iper records: ok");
