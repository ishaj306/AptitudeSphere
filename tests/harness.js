// Loads every .gs file into one Node vm context with small in-memory fakes of
// the Google Apps Script services the project uses, so server code can be
// exercised end-to-end without deploying. Only the API surface this project
// touches is implemented.
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

class FakeRange {
  constructor(sheet, row, col, numRows = 1, numCols = 1) {
    Object.assign(this, { sheet, row, col, numRows, numCols })
  }
  getValues() {
    const out = []
    for (let r = 0; r < this.numRows; r++) {
      const src = this.sheet.rows[this.row - 1 + r] || []
      const line = []
      for (let c = 0; c < this.numCols; c++) {
        const v = src[this.col - 1 + c]
        line.push(v === undefined ? '' : v)
      }
      out.push(line)
    }
    return out
  }
  setValues(values) {
    values.forEach((line, r) => {
      const idx = this.row - 1 + r
      while (this.sheet.rows.length <= idx) this.sheet.rows.push([])
      line.forEach((v, c) => (this.sheet.rows[idx][this.col - 1 + c] = v))
    })
    return this
  }
  setValue(v) {
    return this.setValues([[v]])
  }
  setFontWeight() {
    return this
  }
  clearContent() {
    return this
  }
}

class FakeSheet {
  constructor(name) {
    this.name = name
    this.rows = []
  }
  getName() {
    return this.name
  }
  setName(n) {
    this.name = n
    return this
  }
  getLastRow() {
    return this.rows.length
  }
  getLastColumn() {
    return this.rows.reduce((m, r) => Math.max(m, r.length), 0)
  }
  appendRow(row) {
    this.rows.push(row.slice())
    return this
  }
  getRange(row, col, numRows, numCols) {
    return new FakeRange(this, row, col, numRows, numCols)
  }
  getDataRange() {
    return new FakeRange(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn()))
  }
}

class FakeSpreadsheet {
  constructor() {
    this.sheets = {}
  }
  getSheetByName(n) {
    return this.sheets[n] || null
  }
  insertSheet(n) {
    return (this.sheets[n] = new FakeSheet(n))
  }
  getSheets() {
    return Object.values(this.sheets)
  }
  getId() {
    return 'fake-ss'
  }
}

export function loadApp({ adminKey } = {}) {
  const ss = new FakeSpreadsheet()
  const props = adminKey ? { ADMIN_KEY: adminKey } : {}
  const cache = new Map()
  const lock = { waitLock() {}, tryLock: () => true, releaseLock() {} }

  const services = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      openById: () => ss,
      flush() {},
    },
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null) }),
    },
    LockService: { getScriptLock: () => lock },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cache.has(k) ? cache.get(k) : null),
        put: (k, v) => cache.set(k, v),
      }),
    },
    Logger: { log() {} },
    console: { log() {} },
    Session: { getScriptTimeZone: () => 'Asia/Kolkata' },
  }
  const serviceNames = new Set(Object.keys(services))

  const files = readdirSync(ROOT).filter((f) => f.endsWith('.gs')).sort()
  const source = files.map((f) => readFileSync(join(ROOT, f), 'utf8')).join('\n;\n')
  const ctx = vm.createContext({ ...services })
  vm.runInContext(source, ctx, { filename: 'apps-script-bundle.gs' })

  const functions = Object.keys(ctx).filter(
    (k) => typeof ctx[k] === 'function' && !serviceNames.has(k)
  )
  return { app: ctx, ss, functions }
}
