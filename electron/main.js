import { app, BrowserWindow, ipcMain, Notification, nativeImage }
 from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import isDev from 'electron-is-dev'
import Database from 'better-sqlite3'
import fs from 'node:fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let mainWindow
let db

function getDbPath() {
  const userData = app.getPath('userData')
  const dbPath = path.join(userData, 'habitgrid.sqlite')
  return dbPath
}

function initDb() {
  const dbPath = getDbPath()
  const firstTime = !fs.existsSync(dbPath)
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.exec(`
    
    CREATE TABLE IF NOT EXISTS habits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color TEXT DEFAULT '#16a34a',
      target_count INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      archived INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      habit_id INTEGER NOT NULL,
      date TEXT NOT NULL, -- ISO yyyy-MM-dd
      value INTEGER, -- legacy: 0 missed, 1 done, 2 skip (for target_count=1)
      count INTEGER, -- new: number of check-ins for multi-target habits
      UNIQUE(habit_id, date),
      FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      habit_id INTEGER NOT NULL,
      time TEXT NOT NULL, -- HH:mm
      days TEXT NOT NULL, -- csv 0-6
      enabled INTEGER DEFAULT 1,
      FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
    );
  `)
// Migrations to add new columns if they don't exist
try { db.prepare("ALTER TABLE habits ADD COLUMN target_count INTEGER DEFAULT 1").run() } catch {}
try { db.prepare("ALTER TABLE entries ADD COLUMN count INTEGER").run() } catch {}
`)
  return firstTime
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
    }
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

app.whenReady().then(() => {
  initDb()
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit()
})

// IPC handlers
ipcMain.handle('db:listHabits', () => {
  return db.prepare('SELECT * FROM habits WHERE archived=0 ORDER BY id DESC').all()
})

ipcMain.handle('db:createHabit', (e, payload) => {
  const stmt = db.prepare('INSERT INTO habits (name, color, target_count) VALUES (?, ?, ?)')
  const info = stmt.run(payload.name, payload.color || '#16a34a', payload.target_count || 1)
  return { id: info.lastInsertRowid }
})

ipcMain.handle('db:updateHabit', (e, payload) => {
  const stmt = db.prepare('UPDATE habits SET name=?, color=?, target_count=? WHERE id=?')
  stmt.run(payload.name, payload.color, payload.target_count || 1, payload.id)
  return { ok: true }
})

ipcMain.handle('db:archiveHabit', (e, id) => {
  const stmt = db.prepare('UPDATE habits SET archived=1 WHERE id=?')
  stmt.run(id)
  return { ok: true }
})

ipcMain.handle('db:getEntriesForYear', (e, habitId, year) => {
  const start = `${year}-01-01`
  const end = `${year}-12-31`
  const rows = db.prepare('SELECT date, value FROM entries WHERE habit_id=? AND date BETWEEN ? AND ?').all(habitId, start, end)
  return rows
})

ipcMain.handle('db:toggleEntry', (e, payload) => {
  // cycle values: -1 (unset) -> 1 -> 0 -> 2 -> 1 ...
  const { habitId, date } = payload
  const row = db.prepare('SELECT value FROM entries WHERE habit_id=? AND date=?').get(habitId, date)
  let next = 1
  if (row) {
    if (row.value === 1) next = 0
    else if (row.value === 0) next = 2
    else next = 1
    db.prepare('UPDATE entries SET value=? WHERE habit_id=? AND date=?').run(next, habitId, date)
  } else {
    db.prepare('INSERT INTO entries (habit_id, date, value) VALUES (?, ?, 1)').run(habitId, date)
    next = 1
  }
  return { value: next }
})

ipcMain.handle('db:stats', (e, habitId) => {
  const rows = db.prepare('SELECT date, value FROM entries WHERE habit_id=?').all(habitId)
  let streak = 0, best = 0
  const today = new Date().toISOString().slice(0,10)
  // compute current streak
  let cur = new Date()
  while (true) {
    const d = cur.toISOString().slice(0,10)
    const r = rows.find(x => x.date === d)
    if (r && r.value === 1) { streak += 1 }
    else break
    cur.setDate(cur.getDate() - 1)
  }
  // best streak
  let map = new Map(rows.map(r => [r.date, r.value]))
  let run = 0
  for (let i=0;i<10000;i++) { // iterate over past ~27 years max
    const d = new Date()
    d.setDate(d.getDate() - i)
    const iso = d.toISOString().slice(0,10)
    const val = map.get(iso)
    if (val === 1) { run += 1; if (run>best) best = run }
    else run = 0
    if (i>rows.length+365) break
  }
  // consistency: percent of done over last 30 days
  let done = 0; let total = 0
  for (let i=0;i<30;i++) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const iso = d.toISOString().slice(0,10)
    const val = map.get(iso)
    if (val !== 2) {  # skip doesn't count
      total += 1
      if (val === 1) { done += 1
  }
  const consistency = total ? Math.round((done/total)*100) : 0
  return { streak, best, consistency }
})

// Export all data
ipcMain.handle('db:exportAll', () => {
  const habits = db.prepare('SELECT * FROM habits').all()
  const entries = db.prepare('SELECT * FROM entries').all()
  const reminders = db.prepare('SELECT * FROM reminders').all()
  return { habits, entries, reminders }
})

// Import all data (overwrite)
ipcMain.handle('db:importAll', (e, payload) => {
  const { habits, entries, reminders } = payload
  const tx = db.transaction(() => {
    db.exec('DELETE FROM reminders; DELETE FROM entries; DELETE FROM habits;')
    const h = db.prepare('INSERT INTO habits (id, name, color, created_at, archived) VALUES (@id, @name, @color, @created_at, @archived)')
    const e2 = db.prepare('INSERT INTO entries (id, habit_id, date, value) VALUES (@id, @habit_id, @date, @value)')
    const r = db.prepare('INSERT INTO reminders (id, habit_id, time, days, enabled) VALUES (@id, @habit_id, @time, @days, @enabled)')
    for (const row of habits) h.run(row)
    for (const row of entries) e2.run(row)
    for (const row of reminders) r.run(row)
  })
  tx()
  return { ok: true }
})

// Reminders -> simple hourly tick check
setInterval(() => {
  const now = new Date()
  const hh = now.getHours().toString().padStart(2,'0')
  const mm = now.getMinutes().toString().padStart(2,'0')
  const wd = now.getDay() // 0-6
  const time = `${hh}:${mm}`
  const rows = db.prepare('SELECT r.id, r.habit_id, r.time, r.days, h.name FROM reminders r JOIN habits h ON r.habit_id=h.id WHERE r.enabled=1').all()
  for (const r of rows) {
    const days = r.days.split(',').map(x=>Number(x))
    if (days.includes(wd) && r.time === time) {
      new Notification({ title: 'Habit Reminder', body: `Time for: ${r.name}` }).show()
    }
  }
}, 30000) // check twice a minute


ipcMain.handle('db:setCount', (e, payload) => {
  const { habitId, date, count } = payload
  const habit = db.prepare('SELECT target_count FROM habits WHERE id=?').get(habitId)
  if (!habit) return { ok:false }
  const target = habit.target_count
  const n = Math.max(0, Math.min(target, Number(count)||0))
  const row = db.prepare('SELECT id FROM entries WHERE habit_id=? AND date=?').get(habitId, date)
  if (row) {
    db.prepare('UPDATE entries SET count=?, value=NULL WHERE id=?').run(n, row.id)
  } else {
    db.prepare('INSERT INTO entries (habit_id, date, value, count) VALUES (?, ?, NULL, ?)').run(habitId, date, n)
  }
  return { ok:true, count:n, target }
})
