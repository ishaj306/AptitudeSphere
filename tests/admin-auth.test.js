import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadApp } from './harness.js'

test('without ADMIN_KEY configured, admin access fails closed', () => {
  const { app } = loadApp()
  app.setupGoogleSheets()
  for (const key of ['changeme-admin', '', 'anything']) {
    assert.equal(app.apiVerifyAdmin(key).success, false)
    assert.equal(app.apiGetAdminDashboard(key).success, false)
    assert.equal(app.apiSaveSettings({ 'Total Questions': 5 }, key).success, false)
  }
  assert.equal(app.apiVerifyAdmin('changeme-admin').error.code, 'ADMIN_NOT_CONFIGURED')
})

test('with ADMIN_KEY configured, only the exact key is accepted', () => {
  const { app } = loadApp({ adminKey: 'Falcon-2026' })
  app.setupGoogleSheets()
  assert.equal(app.apiVerifyAdmin('Falcon-2026').success, true)
  assert.equal(app.apiVerifyAdmin('falcon-2026').error.code, 'UNAUTHORIZED')
  assert.equal(app.apiVerifyAdmin('changeme-admin').success, false)

  assert.equal(app.apiGetAdminDashboard('wrong').error.code, 'UNAUTHORIZED')
  const dash = app.apiGetAdminDashboard('Falcon-2026')
  assert.equal(dash.success, true, JSON.stringify(dash.error))
})

test('settings can only be changed with the admin key', () => {
  const { app } = loadApp({ adminKey: 'Falcon-2026' })
  app.setupGoogleSheets()
  const valid = {
    'Total Questions': 10,
    'Test Duration (minutes)': 15,
    'Max Warnings': 2,
    'Marks Per Question': 2,
    'Negative Marking': 0,
  }
  assert.equal(app.apiSaveSettings(valid, 'nope').success, false)
  assert.equal(app.apiGetSettings().data['Total Questions'], 20)
  assert.equal(app.apiSaveSettings(valid, 'Falcon-2026').success, true)
  assert.equal(app.apiGetSettings().data['Total Questions'], 10)
})
