import React, { useMemo } from 'react'
import { addDays, differenceInCalendarISOWeeks, endOfYear, format, getDay, getISOWeek, parseISO, startOfWeek, startOfYear } from 'date-fns'

type Props = { year:number; entries:{date:string,value?:number,count?:number}[]; onToggle:(iso:string, explicitCount?:number)=>void; targetCount:number; color:string }[]; onToggle:(iso:string)=>void }

export default function Heatmap({ year, entries, onToggle }:Props) {
  const map = useMemo(() => {
    const m = new Map<string, number>()
    entries.forEach(e => m.set(e.date, (typeof e.count === 'number' ? e.count : (typeof e.value==='number'? e.value : -1)) as any))
    return m
  }, [entries])

  // Build weeks x weekdays for the whole year
  const jan1 = new Date(year, 0, 1)
  const start = startOfWeek(jan1, { weekStartsOn: 1 }) // Monday
  const end = endOfYear(jan1)
  const weeks = differenceInCalendarISOWeeks(end, start) + 1
  const cells: { iso:string, value:number }[] = []
  for (let w=0; w<weeks; w++) {
    for (let d=0; d<7; d++) {
      const date = addDays(start, w*7 + d)
      if (date.getFullYear() !== year) continue
      const iso = date.toISOString().slice(0,10)
      const value = map.get(iso) ?? -1
      cells.push({ iso, value })
    }
  }

  return (
  <div id="heatmap" className="heat">
    {cells.map((c,i)=> {
      const val = map.get(c.iso) ?? -1
      if (targetCount > 1) {
        const done = Math.max(0, Math.min(targetCount, typeof val==='number' ? val : 0))
        const slices = Array.from({ length: targetCount }, (_,k) => k < done)
        return (
          <div key={i}
            className="cell"
            title={`${c.iso} • ${done}/${targetCount} complete`}
            onClick={()=>onToggle(c.iso)}
            onContextMenu={(e)=>{ e.preventDefault(); const n = prompt(`Set completions (0-${targetCount})`, String(done)); if (n!=null){ const nn = parseInt(n); if (!isNaN(nn)) onToggle(c.iso, nn) }}}
            style={{ display:'flex', padding:'0px', gap:'1px', background:'#1f2937' }}
          >
            {slices.map((filled, idx)=> (
              <div key={idx} style={{ flex:1, borderRadius: idx===0? '2px 0 0 2px' : idx===targetCount-1? '0 2px 2px 0' : '0', background: filled ? color : 'transparent', border: '1px solid #334155' }} />
            ))}
          </div>
        )
      } else {
        const cls = val===-1?'': ('v'+val)
        const label = val===1?'done':val===0?'missed':val===2?'skip':'unset'
        return (
          <div
            key={i}
            className={`cell ${cls}`}
            title={`${c.iso} • ${label}`}
            onClick={()=>onToggle(c.iso)}
          />
        )
      }
    })}
  </div>
)

}
