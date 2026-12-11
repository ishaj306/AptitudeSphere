// End-to-end student flow against the in-memory sheets.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadApp } from './harness.js'

function answerKey(ss) {
  const [header, ...rows] = ss.getSheetByName('Questions').rows
  const id = header.indexOf('ID')
  const ans = header.indexOf('Correct Answer')
  return Object.fromEntries(rows.map((r) => [r[id], r[ans]]))
}

test('submissions are rejected for unknown sessions and mismatched students', () => {
  const { app } = loadApp()
  app.setupGoogleSheets()
  const { sessionId } = app.startTest('STU002').data
  assert.equal(app.apiSubmitTest(sessionId, 'STU003', {}, 'NORMAL').error.code, 'STUDENT_MISMATCH')
  assert.equal(app.apiSubmitTest('SESSION-NOPE', 'STU002', {}, 'NORMAL').success, false)
  assert.equal(app.startTest('NOT-A-STUDENT').error.code, 'INVALID_STUDENT')
})
