export function predictETA(severity, urgencyScore) {
  if (urgencyScore === 5)                       return { label:'6–12 Hours',  color:'#FF5B5B', icon:'🚨' }
  if (urgencyScore === 4 || severity==='high')  return { label:'24–48 Hours', color:'#FF5B5B', icon:'⚡' }
  if (urgencyScore === 3 || severity==='medium')return { label:'2–4 Days',    color:'#F7B731', icon:'🕐' }
  return                                               { label:'5–7 Days',    color:'#38D39F', icon:'📅' }
}

export function exportCSV(reports) {
  const headers = ['ID','Category','Severity','Urgency','Status','Latitude','Longitude','Upvotes','Summary','ETA','Reported At']
  const rows = reports.map(r => [
    r.id, r.category?.replace(/_/g,' '), r.severity, r.urgency_score, r.status,
    r.latitude, r.longitude, r.upvote_count||1,
    `"${(r.visual_summary||'').replace(/"/g,"'")}"`,
    predictETA(r.severity, r.urgency_score).label,
    new Date(r.created_at).toLocaleString(),
  ])
  const csv  = [headers,...rows].map(r=>r.join(',')).join('\n')
  const blob = new Blob([csv],{type:'text/csv;charset=utf-8;'})
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href=url; a.download=`CivicEye_Ashghal_${new Date().toISOString().slice(0,10)}.csv`; a.click()
  URL.revokeObjectURL(url)
}

export function buildTickerMessages(reports) {
  const icons = {pothole:'🕳️',water_leakage:'💧',broken_light:'💡',waste_dumping:'🗑️',road_damage:'🛣️',footpath_damage:'🚶',other:'📍'}
  const ago = d => { const s=(Date.now()-new Date(d))/1000; if(s<60) return `${Math.floor(s)}s ago`; if(s<3600) return `${Math.floor(s/60)}m ago`; return `${Math.floor(s/3600)}h ago` }
  return reports.slice(0,6).map(r => `${icons[r.category]||'📍'} ${r.category?.replace(/_/g,' ')} reported · Urgency ${r.urgency_score}/5 · ${ago(r.created_at)}`)
}
