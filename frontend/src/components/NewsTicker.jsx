import { useState, useEffect, useRef } from 'react'

const STATIC = [
  '🏅 Guardian #2948 just unlocked the Hotspot Hunter badge!',
  '✅ Streetlight issue resolved in West Bay by Ashghal',
  '🚨 New high-urgency pothole reported near Al Corniche',
  '👥 12 citizens confirmed the water leak on C-Ring Road',
  '🏆 SwiftScout44 climbed to #2 on the leaderboard!',
  '🌱 New citizen EagleEye17 joined CivicEye today!',
  '✅ Road damage on D-Ring Road patched by Road Authority',
  '🔥 3 SOS reports filed in Al Sadd this week',
]

const CATEGORY_ICONS = { pothole:'🕳️',water_leakage:'💧',broken_light:'💡',waste_dumping:'🗑️',damaged_sign:'🚧',road_damage:'🛣️',footpath_damage:'🚶',other:'📍' }

function timeSince(d) {
  const s=(Date.now()-new Date(d))/1000
  if(s<60) return `${Math.floor(s)}s ago`
  if(s<3600) return `${Math.floor(s/60)}m ago`
  if(s<86400) return `${Math.floor(s/3600)}h ago`
  return `${Math.floor(s/86400)}d ago`
}

export default function NewsTicker({ reports=[] }) {
  const trackRef = useRef(null)

  const msgs = [
    ...reports.slice(0,6).map(r =>
      `${CATEGORY_ICONS[r.category]||'📍'} ${r.category?.replace(/_/g,' ')} reported · Urgency ${r.urgency_score}/5 · ${timeSince(r.created_at)}`
    ),
    ...STATIC,
  ]

  const all = [...msgs, ...msgs]

  return (
    <div style={S.wrap}>
      <span style={S.live}><span style={S.dot}/>LIVE</span>
      <div style={S.track}>
        <div ref={trackRef} style={S.inner}>
          {all.map((m,i)=>(
            <span key={i} style={S.item}>{m}</span>
          ))}
        </div>
      </div>
      <style>{`
        @keyframes ticker {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .ticker-inner {
          animation: ticker 60s linear infinite;
          display: flex;
          width: max-content;
        }
        .ticker-inner:hover { animation-play-state: paused; }
      `}</style>
      <div className="ticker-inner" style={{ display:'flex', width:'max-content', animation:'ticker 60s linear infinite' }}>
        {all.map((m,i)=>(
          <span key={i} style={S.item}>{m}</span>
        ))}
      </div>
    </div>
  )
}

export function NewsTickerBar({ reports=[] }) {
  const msgs = [
    ...reports.slice(0,6).map(r =>
      `${CATEGORY_ICONS[r.category]||'📍'} ${r.category?.replace(/_/g,' ')} reported · Urgency ${r.urgency_score}/5 · ${timeSince(r.created_at)}`
    ),
    ...STATIC,
  ]
  const text = msgs.join('   ·   ')

  return (
    <div style={S.wrap}>
      <span style={S.live}><span style={S.dot}/>LIVE</span>
      <div style={{ flex:1, overflow:'hidden', position:'relative' }}>
        <div style={{ whiteSpace:'nowrap', animation:'tickerScroll 80s linear infinite', display:'inline-block', fontSize:11, color:'var(--muted)', paddingLeft:'100%' }}>
          {text}&nbsp;&nbsp;&nbsp;·&nbsp;&nbsp;&nbsp;{text}
        </div>
      </div>
      <style>{`@keyframes tickerScroll { from{transform:translateX(0)} to{transform:translateX(-50%)} }`}</style>
    </div>
  )
}

const S = {
  wrap:  { display:'flex', alignItems:'center', gap:10, height:32, background:'var(--surface)', borderTop:'1px solid var(--border)', paddingLeft:12, paddingRight:12, flexShrink:0, overflow:'hidden' },
  live:  { display:'flex', alignItems:'center', gap:5, fontSize:10, fontWeight:700, color:'var(--success)', background:'rgba(56,211,159,0.12)', border:'1px solid rgba(56,211,159,0.25)', borderRadius:20, padding:'2px 8px', flexShrink:0 },
  dot:   { width:5, height:5, borderRadius:'50%', background:'var(--success)', animation:'livePulse 2s ease infinite', display:'inline-block' },
  track: { flex:1, overflow:'hidden' },
  inner: { display:'flex', gap:0 },
  item:  { fontSize:11, color:'var(--muted)', whiteSpace:'nowrap', paddingRight:48 },
}
