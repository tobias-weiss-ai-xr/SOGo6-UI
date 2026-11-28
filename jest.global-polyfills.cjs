/**
 * Global polyfills for the jest process, applied in EVERY realm jest uses:
 *
 *   - the parent process, while it evaluates jest.config.mjs (via the import
 *     at the top of that file), and
 *   - each test worker, via jest.setup.ts (which requires this same module).
 *
 * Why the parent matters: `next/jest.js` loads `next/server.js` while the
 * config is evaluated. That creates Next's AsyncLocalStorage singletons with
 * `getOrCreateGlobalAsyncLocalStorage()`, which reads `globalThis.AsyncLocalStorage`
 * ONCE and caches the result on `globalThis[Symbol.for('@next/<name>@<version>')]`.
 * Node has no `AsyncLocalStorage` global (verified: undefined on v20 and
 * v22 — it is only importable from 'async_hooks'), and jsdom's globalThis
 * never has it either, so every parent-process singleton is a
 * `FakeAsyncLocalStorage` whose run()/exit()/enterWith() throw
 *
 *   Invariant: AsyncLocalStorage accessed in runtime where it is not available
 *
 * The throw surfaces only if something touches a store at teardown (jest's
 * exit flush, a late after() callback, RTK's unhandled-rejection logger), which
 * is why it looked like a flaky "all suites green, exit 1/7" crash.
 *
 * The table is the single source of truth. Each entry mirrors what Next's own
 * server does in node-environment-baseline.js and must stay idempotent: only
 * install when the global is missing, never override a real implementation.
 *
 * Switch: set JEST_NO_GLOBAL_POLYFILLS=1 to skip all of them (useful to prove a
 * regression really comes from here, or when a runtime provides them itself).
 *
 * Plain CommonJS on purpose: it must be importable from the ESM jest config
 * (default import) AND requirable from the ts-jest setup file without going
 * through a transform, in both the parent and the worker realm.
 */

/** @type {Array<{ global: string, module: string, name: string, why: string }>} */
const GLOBAL_POLYFILLS = [
  {
    global: 'AsyncLocalStorage',
    module: 'async_hooks',
    name: 'AsyncLocalStorage',
    why: 'next/server.js creates its ALS singletons during jest config load; without it they are throwing fakes (see header)',
  },
]

/**
 * @param {Record<string, any>} [target] - the global object to patch (default: globalThis)
 * @param {boolean} [enabled] - defaults to `process.env.JEST_NO_GLOBAL_POLYFILLS !== '1'`
 * @returns {string[]} names of the globals that were installed (not already present)
 */
function installGlobalPolyfills(target = globalThis, enabled = process.env.JEST_NO_GLOBAL_POLYFILLS !== '1') {
  const installed = []
  if (!enabled) return installed
  for (const entry of GLOBAL_POLYFILLS) {
    if (typeof target[entry.global] === 'function') continue
    const value = require(entry.module)[entry.name]
    if (typeof value !== 'function') continue
    Object.defineProperty(target, entry.global, {
      value,
      enumerable: false,
      configurable: true,
      writable: true,
    })
    installed.push(entry.global)
  }
  return installed
}

module.exports = { GLOBAL_POLYFILLS, installGlobalPolyfills }
