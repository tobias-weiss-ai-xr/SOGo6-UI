#!/usr/bin/env node
/**
 * af acceptance gate for the uiux-hunt-r1 campaign (sogo6-ui).
 *
 * Usage:         node scripts/gates/uiux-gate.mjs <TASK_ID>
 * Run from:      the af worktree (cwd), base branch = main
 * Contract:      exit 0 = pass. Hard-fail list printed to stdout.
 *
 * Hard checks (block the merge):
 *   1. every changed file is inside the task's declared scope
 *      (source file + companion test + per-task message files)
 *   2. no forbidden shared/config files are touched
 *      (package.json, lockfiles, next/tailwind/eslint configs, globals.css)
 *   3. no added console.* / debugger / TODO / FIXME / HACK / XXX lines
 *   4. every modified source (non-test) file has a companion <stem>.test.tsx
 *      added or updated by this task
 *   5. the task produced at least one change (no empty merges)
 *
 * Advisory checks (WARN only, never fail):
 *   - newly added hardcoded English UI strings (should use next-intl keys)
 *   - icon-only buttons without aria-label
 *
 * Replay-safe: pure git + fs reads, no side effects.
 */
import { execSync } from 'node:child_process'
import path from 'node:path'

const TASK = process.argv[2]

// ---------------------------------------------------------------- scope map
const SOURCES = {
  'uiux-seconds-input': ['src/components/seconds-input.tsx'],
  'uiux-task-checkbox': ['src/features/tasks/components/task-complete-checkbox.tsx'],
  'uiux-mail-confirm-dialog': ['src/features/mails/components/mail/mail-action-confirm-dialog.tsx'],
  'uiux-compose-recipient': ['src/features/mails/components/compose/compose-recipient-field.tsx'],
  'uiux-attendee-input': ['src/features/calendars/components/event-form/attendee-input.tsx'],
  'uiux-calendar-day-picker': ['src/features/calendars/components/calendar-day-date-picker.tsx'],
  'uiux-app-header': ['src/components/app-header.tsx'],
}

// message files a task may touch (en + de), all disjoint across tasks
const MESSAGES = {
  'uiux-seconds-input': [
    'src/messages/en/components/components.json',
    'src/messages/de/components/components.json',
  ],
  'uiux-task-checkbox': [],
  'uiux-mail-confirm-dialog': [
    'src/messages/en/mails/commons.json',
    'src/messages/de/mails/commons.json',
  ],
  'uiux-compose-recipient': [
    'src/messages/en/mails/compose.json',
    'src/messages/de/mails/compose.json',
  ],
  'uiux-attendee-input': [
    'src/messages/en/calendars.json',
    'src/messages/de/calendars.json',
  ],
  'uiux-calendar-day-picker': [],
  'uiux-app-header': [
    'src/messages/en/header.json',
    'src/messages/de/header.json',
  ],
}

const FORBIDDEN = [
  'package.json',
  'package-lock.json',
  'next.config.mjs',
  'tailwind.config.ts',
  'postcss.config.mjs',
  'components.json',
  'jest.config.mjs',
  'jest.setup.ts',
  'tsconfig.json',
  'eslint.config.mjs',
  'src/app/globals.css',
  '.gitignore',
]

const isTest = (f) => /\.(test|spec)\.(tsx|ts)$/.test(f)
const isSource = (f) => /\.(tsx|ts)$/.test(f) && !isTest(f)

function sh(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch {
    return ''
  }
}

// ------------------------------------------------------------------- gather
if (!SOURCES[TASK]) {
  console.error(`FAIL: unknown task '${TASK}'`)
  process.exit(1)
}
const sources = SOURCES[TASK]
const messages = MESSAGES[TASK] || []
const stems = sources.map((f) => path.basename(f).replace(/\.(tsx|ts)$/, ''))

const changedCommitted = sh('git diff --name-only --diff-filter=ACMRT main...HEAD')
  .split('\n')
  .filter(Boolean)
const changedUntracked = sh('git ls-files --others --exclude-standard')
  .split('\n')
  .filter(Boolean)
const changed = [...new Set([...changedCommitted, ...changedUntracked])]

const addedLines = sh('git diff -U0 main...HEAD')
  .split('\n')
  .filter((l) => l.startsWith('+') && !l.startsWith('+++'))

// ------------------------------------------------------------------- checks
const fails = []
const warns = []

if (changed.length === 0) {
  fails.push('no changes produced (nothing committed and no new files)')
}

for (const f of changed) {
  if (FORBIDDEN.includes(f)) fails.push(`forbidden shared/config file changed: ${f}`)
}

const testForScope = (f) => stems.some((s) => f.includes(`${s}.test`) || f.includes(`${s}.spec`))

for (const f of changed) {
  if (f === 'scripts/gates/uiux-gate.mjs') continue
  if (sources.includes(f)) continue
  if (messages.includes(f)) continue
  if (isTest(f) && testForScope(f)) continue
  fails.push(`out-of-scope file changed: ${f}`)
}

const hygiene = addedLines.filter((l) =>
  /console\.(log|error|warn|debug)\b|debugger\b|\bTODO\b|\bFIXME\b|\bHACK\b|\bXXX\b/.test(l)
)
if (hygiene.length) fails.push(`hygiene violation (added): ${hygiene[0].trim().slice(0, 120)}`)

const srcChanged = changed.filter((f) => isSource(f) && !messages.includes(f))
for (const f of srcChanged) {
  const s = path.basename(f).replace(/\.(tsx|ts)$/, '')
  const hasTest = changed.some((t) => isTest(t) && t.includes(`${s}.test`) || t.includes(`${s}.spec`))
  if (!hasTest) fails.push(`no test added/updated for modified source: ${f}`)
}

const hardcoded = addedLines.filter((l) =>
  /(placeholder|title)=\"[A-Z][a-z]+ /.test(l) ||
  />[A-Z][a-z]+ [a-z]+[^<]*<\/[a-zA-Z-]+>/.test(l)
)
if (hardcoded.length) warns.push(`possible hardcoded UI string (use next-intl): ${hardcoded[0].trim().slice(0, 120)}`)

const iconBtn = addedLines.filter((l) => /size=\"icon\"/.test(l) && !/aria-label/.test(l))
if (iconBtn.length) warns.push(`icon button without aria-label: ${iconBtn[0].trim().slice(0, 120)}`)

// ------------------------------------------------------------------- report
for (const w of warns) console.log(`WARN: ${w}`)
if (fails.length) {
  for (const fn of fails) console.log(`FAIL: ${fn}`)
  console.log(`GATE RESULT: FAIL (${fails.length}) for ${TASK}`)
  process.exit(1)
}
console.log(`GATE RESULT: PASS for ${TASK} (${changed.length} file(s) changed, ${warns.length} warning(s))`)
process.exit(0)
