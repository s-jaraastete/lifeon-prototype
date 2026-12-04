/**
 * Migraciones de Documentación técnica (RLS separado, modelo v2 y flujo de firmas).
 * Uso:
 *   node scripts/apply-technical-docs-migrations.mjs --check   # solo informa el estado, no cambia nada
 *   node scripts/apply-technical-docs-migrations.mjs           # aplica las tres, cada una en su transacción
 */
import { readFileSync } from "fs";
import { join } from "path";
import { connectSupabaseDb, root } from "./lib/pgConnect.mjs";

const MIGRATIONS = [
  "20261013_technical_documents_rls_split.sql",
  "20261014_technical_documents_v2.sql",
  "20261015_technical_document_signatures.sql",
];

async function report(client) {
  const q = async (sql) => (await client.query(sql)).rows;
  const columns = (
    await q(`SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'technical_documents'`)
  ).map((r) => r.column_name);
  const policies = (await q(`SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'technical_documents'`)).map(
    (r) => r.policyname
  );
  const tables = (
    await q(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('technical_document_signatures', 'signature_credentials')`)
  ).map((r) => r.table_name);
  const functions = (
    await q(`SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND proname IN ('sign_technical_document', 'technical_doc_signing_roles', 'set_signature_pin')`)
  ).map((r) => r.proname);
  const statuses = await q(`SELECT status, count(*)::int AS n FROM technical_documents GROUP BY status ORDER BY status`);
  console.log(JSON.stringify({ columns, policies, tables, functions, statuses }, null, 2));
}

const client = await connectSupabaseDb();
try {
  if (process.argv.includes("--check")) {
    await report(client);
  } else {
    for (const file of MIGRATIONS) {
      const sql = readFileSync(join(root, "supabase", "migrations", file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("COMMIT");
        console.log(`✓ ${file}`);
      } catch (error) {
        await client.query("ROLLBACK");
        console.error(`✗ ${file}: ${error.message}`);
        process.exitCode = 1;
        break;
      }
    }
    await report(client);
  }
} finally {
  await client.end();
}
