// In Apps Script, every top-level function whose name does not end in "_" can
// be invoked by any visitor via google.script.run, regardless of what the UI
// calls. This test pins the public surface to the intended API.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadApp } from './harness.js'

const PUBLIC_API = [
  'apiExportResultsXlsx',
  'apiGetAdminDashboard',
  'apiGetSettings',
  'apiGetStudents',
  'apiImportExcel',
  'apiRecordViolation',
  'apiSaveSettings',
  'apiSubmitTest',
  'apiValidateSession',
  'apiVerifyAdmin',
  'doGet',
  'setupGoogleSheets', // run once from the editor; idempotent (only fills empty tabs)
  'startTest',
].sort()

test('only the intended API is callable via google.script.run', () => {
  const { functions } = loadApp()
  const exposed = functions.filter((n) => !n.endsWith('_')).sort()
  assert.deepEqual(exposed, PUBLIC_API)
})

test('internal helpers that return answer keys or bypass auth are private', () => {
  const { app } = loadApp()
  for (const name of ['getFullQuestionBank', 'getAdminDashboardData', 'saveAdminSettings', 'saveResponseRecord', 'updateSessionStatus', 'generate100SampleQuestions']) {
    assert.equal(typeof app[name], 'undefined', `${name} must not be public`)
    assert.equal(typeof app[name + '_'], 'function', `${name}_ should exist`)
  }
})
