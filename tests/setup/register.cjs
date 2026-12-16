/**
 * Minimal TypeScript loader for the backend tests (no extra dependencies):
 *  - transpiles src/**\/*.ts with the project's own `typescript` package (CommonJS output),
 *  - resolves the "@/..." path alias to src/,
 *  - gives every test run its own empty data folder (LK_DATA_DIR) so no real file is touched,
 * Usage: node --require ./tests/setup/register.cjs --test tests/*.test.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const Module = require("module");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");

// Each test file runs in its own child process (NODE_TEST_CONTEXT is set there): give each its own folder.
// (The runner process also loads this file and exports LK_DATA_DIR, which children inherit: always make a fresh folder in a child.)
if (!process.env.LK_DATA_DIR || process.env.NODE_TEST_CONTEXT) {
  process.env.LK_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "lk-test-data-"));
}
// Never talk to a real database or send real messages from tests.
for (const k of ["DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL", "DB_PASSWORD", "SMTP_HOST", "SMTP_USER", "SMTP_PASS",
  "WHATSAPP_TOKEN", "DIGITECHZO_API_KEY", "META_CAPI_TOKEN", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"]) {
  if (!process.env.LK_TEST_KEEP_ENV) delete process.env[k];
}
process.env.AUTOMATION_TICKER = "off";
process.env.WHATSAPP_DRY_RUN = "true";

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  if (request.startsWith("@/")) request = path.join(SRC, request.slice(2));
  try {
    return origResolve.call(this, request, parent, ...rest);
  } catch (err) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      try {
        return origResolve.call(this, request + ext, parent, ...rest);
      } catch {}
    }
    throw err;
  }
};

function compile(module, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const out = ts.transpileModule(source, {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
      resolveJsonModule: true,
      sourceMap: false,
    },
  });
  module._compile(out.outputText, filename);
}
require.extensions[".ts"] = compile;
require.extensions[".tsx"] = compile;
