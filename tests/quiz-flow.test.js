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

test('start -> submit scores server-side and never sends answers early', () => {
  const { app, ss } = loadApp()
  app.setupGoogleSheets()

  const students = app.apiGetStudents()
  assert.equal(students.success, true)
  assert.equal(students.data.length, 60)

  const start = app.startTest('STU001')
  assert.equal(start.success, true, JSON.stringify(start.error))
  const { sessionId, questions } = start.data
  assert.equal(questions.length, 20)
  for (const q of questions) assert.equal('correctAnswer' in q, false)

  const key = answerKey(ss)
  const answers = Object.fromEntries(questions.map((q) => [q.id, key[q.id]]))
  const res = app.apiSubmitTest(sessionId, 'STU001', answers, 'NORMAL')
  assert.equal(res.success, true, JSON.stringify(res.error))
  assert.equal(res.data.score, 20)
  assert.equal(res.data.percentage, 100)

  const again = app.apiSubmitTest(sessionId, 'STU001', answers, 'NORMAL')
  assert.equal(again.error.code, 'ALREADY_SUBMITTED')
  assert.equal(ss.getSheetByName('Responses').rows.length, 2) // header + one result
})

test('submissions are rejected for unknown sessions and mismatched students', () => {
  const { app } = loadApp()
  app.setupGoogleSheets()
  const { sessionId } = app.startTest('STU002').data
  assert.equal(app.apiSubmitTest(sessionId, 'STU003', {}, 'NORMAL').error.code, 'STUDENT_MISMATCH')
  assert.equal(app.apiSubmitTest('SESSION-NOPE', 'STU002', {}, 'NORMAL').success, false)
  assert.equal(app.startTest('NOT-A-STUDENT').error.code, 'INVALID_STUDENT')
})

test('tab-switch violations auto-submit at the limit and the result is recorded', () => {
  const { app, ss } = loadApp()
  app.setupGoogleSheets()
  const { sessionId } = app.startTest('STU004').data
  assert.equal(app.apiRecordViolation(sessionId).data.shouldAutoSubmit, false)
  assert.equal(app.apiRecordViolation(sessionId).data.shouldAutoSubmit, false)
  assert.equal(app.apiRecordViolation(sessionId).data.shouldAutoSubmit, true)

  // The client then auto-submits; that final submission must be accepted.
  const res = app.apiSubmitTest(sessionId, 'STU004', {}, 'MAX_VIOLATIONS')
  assert.equal(res.success, true, JSON.stringify(res.error))
  assert.equal(res.data.status, 'Auto Submitted')
  assert.equal(ss.getSheetByName('Responses').rows.length, 2)

  assert.equal(app.apiValidateSession(sessionId).data.reason, 'ALREADY_SUBMITTED')
  assert.equal(app.apiSubmitTest(sessionId, 'STU004', {}, 'NORMAL').error.code, 'ALREADY_SUBMITTED')
})

test('a client that ignores the violation limit is still recorded as auto-submitted', () => {
  const { app } = loadApp()
  app.setupGoogleSheets()
  const { sessionId } = app.startTest('STU005').data
  for (let i = 0; i < 3; i++) app.apiRecordViolation(sessionId)
  const res = app.apiSubmitTest(sessionId, 'STU005', {}, 'NORMAL')
  assert.equal(res.success, true, JSON.stringify(res.error))
  assert.equal(res.data.submissionReason, 'MAX_VIOLATIONS')
  assert.equal(res.data.status, 'Auto Submitted')
})
