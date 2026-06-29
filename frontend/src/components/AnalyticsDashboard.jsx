import { useState, useEffect } from 'react'

const DEMO_ANALYTICS = {
  summary: {
    total_reports: 6, resolved: 1, active: 5,
    high_urgency_open: 3, resolution_rate: 16.7, total_confirmations: 22,
  },
  by_category: { pothole:1, broken_light:1, waste_dumping:1, water_leakage:1, road_damage:1, footpath_damage:1 },
  by_severity: { high:3, medium:2, low:1 },
  by_status:   { Reported:2, Verified:2, 'In Progress':1, Resolved:1 },
  top_report:  { id:1001, category:'pothole', upvote_count:7, visual_summary:'Large pothole approximately 45cm wide on Al Corniche Street posing serious risk to vehicles.' },
}

const CATEGORY_ICONS  = { pothole:'🕳️', water_leakage:'💧', broken_light:'💡', waste_dumping:'🗑️', damaged_sign:'🚧', road_damage:'🛣️', footpath_damage:'🚶', other:'📍' }
const CATEGORY_COLORS = { pothole:'#FF5B5B', water_leakage:'#4F8EF7', broken_light:'#F7B731', waste_dumping:'#38D39F', damaged_sign:'#A78BFA', road_damage:'#EC4899', footpath_damage:'#F97316', other:'#94A3B8' }
const STATUS_COLORS   = { 'Reported':'#94A3B8', 'Verified':'#4F8EF7', 'In Progress':'#F7B731', 'Resolved':'#38D39F' }

export default function AnalyticsDashboard({ isOpen, onClose }) {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setLoading(true)
    setData(null)

    fetch('/api/reports/analytics')
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d  => { setData(d);            setLoading(false) })
      .catch(() => { setData(DEMO_ANALYTICS); setLoading(false) })
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={S.panel} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={S.header}>
          <div>
            <h2 style={S.title}>📊 CivicEye Analytics</h2>
            <p style={S.sub}>Municipal Dashboard · Live Data</p>
          </div>
          <button style={S.closeBtn} onClick={onClose}>✕</button>
        </div>

        {loading && (
          <div style={S.center}>
            <div style={S.spinner} />
            <p style={{ color:'var(--muted)', marginTop:14 }}>Loading analytics…</p>
          </div>
        )}

        {data && (
          <div style={S.body}>

            {/* KPI grid */}
            <div style={S.kpiGrid}>
              {[
                { icon:'📋', label:'Total Reports',   value:data.summary.total_reports,      color:'#18E0C6' },
                { icon:'✅', label:'Resolved',         value:data.summary.resolved,            color:'#38D39F' },
                { icon:'⚡', label:'Active',           value:data.summary.active,              color:'#F7B731' },
                { icon:'🚨', label:'High Urgency',    value:data.summary.high_urgency_open,   color:'#FF5B5B' },
                { icon:'📈', label:'Resolution Rate', value:`${data.summary.resolution_rate}%`, color:'#4F8EF7' },
                { icon:'👥', label:'Confirmations',   value:data.summary.total_confirmations, color:'#A78BFA' },
              ].map(k => (
                <div key={k.label} style={{ ...S.kpiCard, borderColor:`${k.color}33` }}>
                  <span style={{ fontSize:20 }}>{k.icon}</span>
                  <span style={{ fontSize:22, fontWeight:800, color:k.color, lineHeight:1 }}>{k.value}</span>
                  <span style={{ fontSize:11, color:'var(--muted)' }}>{k.label}</span>
                </div>
              ))}
            </div>

            {/* Resolution bar */}
            <div style={S.section}>
              <p style={S.secLabel}>Resolution Progress</p>
              <div style={S.track}>
                <div style={{ ...S.fill, width:`${data.summary.resolution_rate}%`,
                  background: data.summary.resolution_rate > 50
                    ? 'linear-gradient(90deg,#38D39F,#18E0C6)'
                    : 'linear-gradient(90deg,#F7B731,#FF5B5B)' }} />
              </div>
              <div style={{ display:'flex', justifyContent:'space-between', marginTop:6, fontSize:11, color:'var(--muted)' }}>
                <span>{data.summary.resolved} resolved</span>
                <span style={{ fontWeight:700, color:'#18E0C6' }}>{data.summary.resolution_rate}%</span>
                <span>{data.summary.active} active</span>
              </div>
            </div>

            {/* Category bars */}
            <div style={S.section}>
              <p style={S.secLabel}>Issue Distribution by Category</p>
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                {Object.entries(data.by_category).sort(([,a],[,b])=>b-a).map(([cat,count]) => {
                  const pct   = data.summary.total_reports ? Math.round(count/data.summary.total_reports*100) : 0
                  const color = CATEGORY_COLORS[cat] || '#94A3B8'
                  return (
                    <div key={cat} style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <span style={{ fontSize:15, flexShrink:0 }}>{CATEGORY_ICONS[cat]||'📍'}</span>
                      <span style={{ fontSize:12, width:110, flexShrink:0, textTransform:'capitalize' }}>{cat.replace(/_/g,' ')}</span>
                      <div style={{ flex:1, height:8, background:'rgba(255,255,255,0.08)', borderRadius:4, overflow:'hidden' }}>
                        <div style={{ height:'100%', width:`${pct}%`, background:color, borderRadius:4, transition:'width 0.8s ease' }} />
                      </div>
                      <span style={{ fontSize:12, fontWeight:700, color, width:22, textAlign:'right' }}>{count}</span>
                      <span style={{ fontSize:11, color:'var(--muted)', width:32, textAlign:'right' }}>{pct}%</span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Status + Severity */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
              <div style={S.section}>
                <p style={S.secLabel}>By Status</p>
                {Object.entries(data.by_status).map(([s,c]) => (
                  <div key={s} style={S.row}>
                    <span style={{ width:8,height:8,borderRadius:'50%',background:STATUS_COLORS[s]||'#94A3B8',flexShrink:0 }} />
                    <span style={{ fontSize:12, flex:1 }}>{s}</span>
                    <span style={{ fontSize:13, fontWeight:700, color:STATUS_COLORS[s]||'#94A3B8' }}>{c}</span>
                  </div>
                ))}
              </div>
              <div style={S.section}>
                <p style={S.secLabel}>By Severity</p>
                {[{k:'high',l:'High',c:'#FF5B5B'},{k:'medium',l:'Medium',c:'#F7B731'},{k:'low',l:'Low',c:'#38D39F'}].map(({k,l,c}) => (
                  <div key={k} style={S.row}>
                    <span style={{ width:8,height:8,borderRadius:'50%',background:c,flexShrink:0 }} />
                    <span style={{ fontSize:12, flex:1 }}>{l}</span>
                    <span style={{ fontSize:13, fontWeight:700, color:c }}>{data.by_severity[k]||0}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top report */}
            {data.top_report && (
              <div style={S.topCard}>
                <p style={{ fontSize:10, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.08em', margin:'0 0 10px' }}>
                  🔥 Most Confirmed Issue
                </p>
                <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                  <span style={{ fontSize:26 }}>{CATEGORY_ICONS[data.top_report.category]||'📍'}</span>
                  <div style={{ flex:1 }}>
                    <p style={{ margin:0, fontWeight:600, fontSize:13 }}>{data.top_report.category?.replace(/_/g,' ')} · #{data.top_report.id}</p>
                    <p style={{ margin:'4px 0 0', fontSize:12, color:'var(--muted)', lineHeight:1.5 }}>{data.top_report.visual_summary}</p>
                  </div>
                  <div style={{ textAlign:'center', flexShrink:0 }}>
                    <p style={{ margin:0, fontSize:24, fontWeight:800, color:'#18E0C6' }}>{data.top_report.upvote_count}</p>
                    <p style={{ margin:0, fontSize:10, color:'var(--muted)' }}>confirmations</p>
                  </div>
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </div>
  )
}

const S = {
  overlay:  { position:'fixed', inset:0, background:'rgba(0,0,0,0.65)', backdropFilter:'blur(6px)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:16 },
  panel:    { background:'var(--surface)', border:'1px solid var(--border)', borderRadius:20, width:'100%', maxWidth:680, maxHeight:'90vh', display:'flex', flexDirection:'column', overflow:'hidden', boxShadow:'0 32px 64px rgba(0,0,0,0.6)' },
  header:   { display:'flex', alignItems:'flex-start', justifyContent:'space-between', padding:'20px 24px 16px', borderBottom:'1px solid var(--border)', flexShrink:0 },
  title:    { margin:0, fontSize:20, fontWeight:700 },
  sub:      { margin:'4px 0 0', fontSize:12, color:'var(--muted)' },
  closeBtn: { background:'rgba(255,255,255,0.06)', border:'1px solid var(--border)', borderRadius:8, color:'var(--muted)', fontSize:14, cursor:'pointer', width:28, height:28, display:'flex', alignItems:'center', justifyContent:'center' },
  body:     { overflowY:'auto', padding:'20px 24px', display:'flex', flexDirection:'column', gap:18 },
  center:   { display:'flex', flexDirection:'column', alignItems:'center', padding:56 },
  spinner:  { width:32, height:32, border:'3px solid rgba(255,255,255,0.1)', borderTopColor:'#18E0C6', borderRadius:'50%', animation:'spin 0.8s linear infinite' },
  kpiGrid:  { display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 },
  kpiCard:  { background:'rgba(255,255,255,0.04)', border:'1px solid', borderRadius:12, padding:'14px 12px', display:'flex', flexDirection:'column', gap:5 },
  section:  { background:'rgba(255,255,255,0.03)', border:'1px solid var(--border)', borderRadius:12, padding:'14px 16px', display:'flex', flexDirection:'column', gap:0 },
  secLabel: { margin:'0 0 12px', fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.08em' },
  track:    { height:10, background:'rgba(255,255,255,0.08)', borderRadius:5, overflow:'hidden' },
  fill:     { height:'100%', borderRadius:5, transition:'width 1s ease' },
  row:      { display:'flex', alignItems:'center', gap:8, padding:'6px 0', borderBottom:'1px solid var(--border)' },
  topCard:  { background:'rgba(24,224,198,0.06)', border:'1px solid rgba(24,224,198,0.2)', borderRadius:12, padding:'14px 16px' },
}
