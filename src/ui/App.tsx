import React, { useEffect, useMemo, useState } from 'react'
import { addDays, differenceInCalendarISOWeeks, endOfYear, format, getDay, getISOWeek, parseISO, startOfWeek, startOfYear } from 'date-fns'
import Heatmap from './Heatmap'
import Stats from './Stats'
import html2canvas from 'html2canvas'

type Habit = { id:number; name:string; color:string; archived:number }
type Entry = { date:string; value:number }

declare global {
  interface Window {
    api: any
  }
}

const year = new Date().getFullYear()

export default function App() {
  const [habits, setHabits] = useState<Habit[]>([])
  const [active, setActive] = useState<number | null>(null)
  const [entries, setEntries] = useState<Entry[]>([])
  const activeHabit = useMemo(()=> habits.find(h=>h.id===active) || null, [habits, active])
  const [newName, setNewName] = useState('')
  const [color, setColor] = useState('#22c55e')
  const [target, setTarget] = useState(1)
const quotes = [
  "Small habits make a big difference.",
  "You do not rise to the level of your goals. You fall to the level of your systems.",
  "Consistency beats intensity.",
  "Motivation is what gets you started. Habit is what keeps you going."
]
const quote = quotes[new Date().getDate() % quotes.length]

  const fetchHabits = async () => {
    const list = await window.api.listHabits()
    setHabits(list)
    if (list.length && active === null) setActive(list[0].id)
  }
  const fetchEntries = async (habitId:number) => {
    const list = await window.api.getEntriesForYear(habitId, year)
    setEntries(list)
  }

  useEffect(() => { fetchHabits() }, [])
  useEffect(() => { if (active!=null) fetchEntries(active) }, [active])

  const toggle = async (iso:string, explicitCount?:number) => {
    if (active==null) return
    await window.api.toggleEntry({ habitId: active, date: iso, explicitCount })
    fetchEntries(active)
  }

const exportPng = async () => {
  const el = document.getElementById('heatmap')
  if (!el) return
  const canvas = await html2canvas(el as HTMLElement, { useCORS:true, backgroundColor: '#0f172a' })
  const url = canvas.toDataURL('image/png')
  const a = document.createElement('a')
  a.href = url
  a.download = `habitgrid-${year}.png`
  a.click()
}

const exportJson = async () => {
  const data = await window.api.exportAll()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'habitgrid-data.json'
  a.click()
  URL.revokeObjectURL(url)
}

const importJson = async (file:File) => {
  const text = await file.text()
  const data = JSON.parse(text)
  await window.api.importAll(data)
  await fetchHabits()
  if (active!=null) await fetchEntries(active)
}

  const addHabit = async () => {
    if (!newName.trim()) return
    await window.api.createHabit({ name:newName.trim(), color, target_count: target })
    setNewName(''); fetchHabits()
  }

  return (
    <div style={{ padding:"18px" }}>
      <div className="grid">
        <div className="card">
          <div className="title">Habits</div>
          <div style={{ height:8 }} />
          <div className="habits">
            {habits.map(h => (
              <div key={h.id} className={`pill ${h.id===active?'active':''}`} onClick={()=>setActive(h.id)}>
                {h.name}
              </div>
            ))}
          </div>
          <div style={{ height:16 }} />
          <div className="row">
            <input placeholder="New habit" value={newName} onChange={e=>setNewName(e.target.value)} />
            <input type="color" value={color} onChange={e=>setColor(e.target.value)} />
            <input type="number" min={1} value={target} onChange={e=>setTarget(parseInt(e.target.value||"1"))} style={{width:90}} title="Times per day" />
            <button className="btn" onClick={addHabit}>Add</button>
          </div>
          <div style={{ height:24 }} />
          <div className="muted">Tip: click cells to toggle (done → missed → skip → done).</div>
        </div>
        <div className="card">
          {active==null ? <div>Select a habit</div> : (
            <>
              <div className="row" style={{ justifyContent:'space-between' }}>
                <div className="title">Year Heatmap • {year}</div>
                <Stats habitId={active} /><div className="row" style={{ gap:8 }}>
  <button className="btn" onClick={exportPng}>Export PNG</button>
  <button className="btn" onClick={exportJson}>Export JSON</button>
  <label className="btn" style={{ padding:0, overflow:'hidden' }}>
    <input type="file" accept="application/json" style={{ display:'none' }} onChange={e=>{
      const f = e.target.files?.[0]; if (f) importJson(f)
    }} />
    <span style={{ display:'inline-block', padding:'.6rem 1rem' }}>Import JSON</span>
  </label>
</div>

              </div>
              <div style={{ height:12 }} />
              <Heatmap year={year} entries={entries} onToggle={toggle} targetCount={activeHabit?.target_count || 1} color={activeHabit?.color || "#22c55e"} />
            <div style={{ height:12 }} />
<div className="muted">💡 {quote}</div>

            </>
          )}
        </div>
      </div>
    </div>
  )
}
