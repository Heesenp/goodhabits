import React, { useEffect, useState } from 'react'

export default function Stats({ habitId }:{habitId:number}) {
  const [data, setData] = useState({ streak:0, best:0, consistency:0 })
  useEffect(()=>{
    (async()=>{
      const s = await window.api.stats(habitId)
      setData(s)
    })()
  },[habitId])
  return (
    <div className="row" style={{ gap:16 }}>
      <div className="pill">🔥 Streak: {data.streak}</div>
      <div className="pill">🏆 Best: {data.best}</div>
      <div className="pill">📈 30d: {data.consistency}%</div>
    </div>
  )
}
