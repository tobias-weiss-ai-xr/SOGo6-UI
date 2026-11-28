/**
 * For a detailed explanation regarding each configuration property, visit:
 * https://jestjs.io/docs/configuration
 */

// Must run BEFORE the `createJestConfig(config)` call below: evaluating that
// loads next/server.js, which creates Next's AsyncLocalStorage singletons in
// THIS (parent) realm, and they are fakes that throw unless the global is
// already present. See the module header. Switch: JEST_NO_GLOBAL_POLYFILLS=1.
import { GLOBAL_POLYFILLS, installGlobalPolyfills } from './jest.global-polyfills.cjs'
import nextJest from 'next/jest.js'

installGlobalPolyfills()

const createJestConfig = nextJest({
  dir: './',
})
const config = {
  clearMocks: true,
  collectCoverage: true,
  coverageProvider: 'v8',
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{ts,tsx}',
    '!src/**/__mocks__/**',
    '!src/**/node_modules/**',
  ],
  coverageDirectory: 'coverage',
  // Ratchet floors: full-suite v8 coverage measured 2026-10-17 was
  // statements/lines 55.15%, branches 72.46%, functions 52.91%.
  // Floors sit just under that so any regression fails, while normal
  // jitter (node/ts-jest patch bumps) does not. Ratchet upward only.
  coverageThreshold: {
    global: {
      statements: 55,
      branches: 72,
      functions: 52,
      lines: 55,
    },
  },
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^next-intl/navigation$': '<rootDir>/__mocks__/next-intl.ts',
    '^next-intl/routing$': '<rootDir>/__mocks__/next-intl/routing.ts',
  },
  transform: {
    '^.+\\.(ts|tsx)?$': 'ts-jest',
    '^.+\\.(js|jsx)$': 'babel-jest',
  },
  transformIgnorePatterns: ['node_modules/(?!(next-intl)/)'],
  // Performance optimizations
  maxWorkers: '50%', // Use half of available CPU cores
  testTimeout: 20000, // integration tests under parallel pre-commit (findRelatedTests)
  // Cache test results
  cacheDirectory: '<rootDir>/.jest-cache',
  // Faster test discovery
  testMatch: [
    '<rootDir>/src/**/__tests__/**/*.{js,jsx,ts,tsx}',
    '<rootDir>/src/**/*.{test,spec}.{js,jsx,ts,tsx}',
  ],
  workerThreads: true,
}

export default createJestConfig(config)

// Fail loudly instead of producing a run whose parent process dies at teardown
// with "Invariant: AsyncLocalStorage accessed in runtime where it is not available".
// `next/server.js` is evaluated by createJestConfig below; by then the globals
// must be in place, and nothing may have replaced them with a non-function.
for (const { global: name, why } of GLOBAL_POLYFILLS) {
  if (process.env.JEST_NO_GLOBAL_POLYFILLS === '1') break
  if (typeof globalThis[name] !== 'function') {
    throw new Error(`jest.config.mjs: globalThis.${name} is missing before next/jest.js loads — ${why}`)
  }
}
