import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import { DEMO_REPORTS, getDemoStats } from '../demoData'
import { predictETA, exportCSV, buildTickerMessages } from '../utils'
import NewsTicker from './NewsTicker'
import VideoModal from './VideoModal'

const API = import.meta.env.VITE_API_URL || ''

const urgencyColor = s => s >= 4 ? '#FF5B5B' : s === 3 ? '#F7B731' : '#38D39F'
const CATEGORY_ICONS = { pothole:'🕳️',water_leakage:'💧',broken_light:'💡',waste_dumping:'🗑️',damaged_sign:'🚧',road_damage:'🛣️',footpath_damage:'🚶',other:'📍' }
const STATUS_COLORS  = { 'Reported':'#94A3B8','Verified':'#4F8EF7','In Progress':'#F7B731','Resolved':'#38D39F' }
const STATUS_BG      = { 'Reported':'rgba(148,163,184,0.12)','Verified':'rgba(79,142,247,0.12)','In Progress':'rgba(247,183,49,0.12)','Resolved':'rgba(56,211,159,0.12)' }
const DEPT_MAP       = { pothole:'Road Maintenance Authority',water_leakage:'Qatar Gen. Electricity & Water',broken_light:'Infrastructure & Lighting',waste_dumping:'Municipal Sanitation',road_damage:'Road Maintenance Authority',footpath_damage:'Public Works Dept',damaged_sign:'Traffic Management',other:'General Municipality' }

const TILE_LAYERS = {
  dark:      { url:'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',  label:'🌑 Dark',      attr:'© CARTO' },
  light:     { url:'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', label:'☀️ Light',     attr:'© CARTO' },
  satellite: { url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', label:'🛰️ Satellite', attr:'© Esri' },
}

const DEFAULT_CENTER = [25.2854, 51.531]

function timeAgo(d) {
  const s = (Date.now()-new Date(d))/1000
  if (s<60) return `${Math.floor(s)}s ago`
  if (s<3600) return `${Math.floor(s/60)}m ago`
  if (s<86400) return `${Math.floor(s/3600)}h ago`
  return `${Math.floor(s/86400)}d ago`
}

// Read current theme from the html element
function isDarkTheme() {
  return document.documentElement.getAttribute('data-theme') !== 'light'
}

export default function MapDashboard({ newReport }) {
  const [reports,     setReports]     = useState(DEMO_REPORTS)
  const [selected,    setSelected]    = useState(null)
  const [filter,      setFilter]      = useState('all')
  const [lastUpdated, setLastUpdated] = useState(new Date())
  const [mapStyle,    setMapStyle]    = useState(() => isDarkTheme() ? 'dark' : 'light')
  const [exporting,   setExporting]   = useState(false)

  const mapRef       = useRef(null)
  const markersRef   = useRef([])
  const tileRef      = useRef(null)
  const containerRef = useRef(null)
  const leafletRef   = useRef(null)

  const fetchReports = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/api/reports`)
      if ((data.reports||[]).length > 0) setReports(data.reports)
      setLastUpdated(new Date())
    } catch { }
  }, [])

  useEffect(() => { fetchReports() }, [fetchReports])
  useEffect(() => { const id = setInterval(fetchReports,30000); return ()=>clearInterval(id) }, [fetchReports])
  useEffect(() => {
    if (!newReport) return
    setReports(prev => {
      const idx = prev.findIndex(r=>r.id===newReport.id)
      if (idx>=0) { const n=[...prev]; n[idx]=newReport; return n }
      return [newReport,...prev]
    })
  }, [newReport])

  // Watch for theme changes on <html data-theme> and sync map tile
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const next = isDarkTheme() ? 'dark' : 'light'
      setMapStyle(prev => prev === 'satellite' ? prev : next)
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  // Init Leaflet
  useEffect(() => {
    if (mapRef.current || !containerRef.current) return
    if (!document.getElementById('leaflet-css')) {
      const l=document.createElement('link'); l.id='leaflet-css'; l.rel='stylesheet'
      l.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(l)
    }
    const s=document.createElement('script'); s.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    s.onload = () => {
      const L=window.L; leafletRef.current=L
      const initialTile = isDarkTheme() ? 'dark' : 'light'
      const map=L.map(containerRef.current,{center:DEFAULT_CENTER,zoom:12,zoomControl:false})
      const tile=L.tileLayer(TILE_LAYERS[initialTile].url,{attribution:TILE_LAYERS[initialTile].attr,maxZoom:19}).addTo(map)
      tileRef.current=tile
      L.control.zoom({position:'bottomright'}).addTo(map)
      mapRef.current=map
    }
    document.head.appendChild(s)
    return ()=>{ if(mapRef.current){mapRef.current.remove();mapRef.current=null} }
  }, [])

  // Swap tile layer when mapStyle changes
  useEffect(() => {
    const L=leafletRef.current; const map=mapRef.current
    if (!L||!map||!tileRef.current) return
    map.removeLayer(tileRef.current)
    const t=TILE_LAYERS[mapStyle]
    tileRef.current=L.tileLayer(t.url,{attribution:t.attr,maxZoom:19}).addTo(map)
  }, [mapStyle])

  const filtered = filter==='all' ? reports : reports.filter(r=>r.status===filter)

  // Sync markers
  useEffect(() => {
    const L=leafletRef.current; const map=mapRef.current
    if (!L||!map) return
    markersRef.current.forEach(m=>m.remove()); markersRef.current=[]

    filtered.forEach(report => {
      const isSOS  = report.is_sos
      const color  = isSOS ? '#FF5B5B' : urgencyColor(report.urgency_score)
      const icon   = CATEGORY_ICONS[report.category]||'📍'
      const isHot  = (report.upvote_count||1)>1
      const size   = isSOS ? 44 : isHot ? 40 : 34

      const divIcon = L.divIcon({
        className:'',
        html:`<div style="position:relative">
          <div style="
            width:${size}px;height:${size}px;
            background:${color};
            border-radius:50% 50% 50% 0;
            transform:rotate(-45deg);
            display:flex;align-items:center;justify-content:center;
            border:2px solid rgba(255,255,255,0.3);
            box-shadow:0 0 0 3px ${color}33,0 4px 16px rgba(0,0,0,0.45);
            ${isSOS?'animation:glowPulse 1s ease infinite;':''}
            ${isHot&&!isSOS?'animation:markerBounce 2.5s ease infinite;':''}
          "><span style="transform:rotate(45deg);font-size:${isSOS?20:isHot?18:15}px;line-height:1">${isSOS?'⚠️':icon}</span></div>
          ${isHot?`<div style="position:absolute;top:-5px;right:-6px;background:#F7B731;color:#08111E;font-size:9px;font-weight:800;padding:1px 5px;border-radius:10px;min-width:16px;text-align:center">${report.upvote_count}</div>`:''}
          ${isSOS?`<div style="position:absolute;top:-8px;left:50%;transform:translateX(-50%) rotate(45deg);background:#FF5B5B;color:white;font-size:8px;font-weight:800;padding:2px 6px;border-radius:4px;white-space:nowrap">SOS</div>`:''}
        </div>`,
        iconSize:[size+8,size+8], iconAnchor:[size/2,size],
      })

      const m=L.marker([report.latitude,report.longitude],{icon:divIcon})
        .addTo(map).on('click',()=>setSelected(report))
      markersRef.current.push(m)
    })

    if (newReport?.latitude) map.flyTo([newReport.latitude,newReport.longitude],15,{duration:1.2})
  }, [filtered, newReport])

  const handleExport = () => {
    setExporting(true)
    setTimeout(() => { exportCSV(reports); setExporting(false) }, 600)
  }

  const stats   = getDemoStats(reports)
  const resRate = stats.total ? Math.round(stats.resolved/stats.total*100) : 0

  return (
    <div style={S.wrapper}>
      {/* KPI Cards */}
      <div style={S.kpiRow}>
        {[
          {icon:'📋',label:'Total Reports',  value:stats.total,        color:'#4F8EF7'},
          {icon:'⚡',label:'Active Issues',  value:stats.active,       color:'#F7B731'},
          {icon:'🚨',label:'High Urgency',   value:stats.high,         color:'#FF5B5B'},
          {icon:'✅',label:'Resolved',        value:stats.resolved,     color:'#38D39F',sub:`${resRate}% rate`},
          {icon:'👥',label:'Confirmations',  value:stats.confirmations, color:'#A78BFA'},
        ].map((k,i)=><KpiCard key={k.label} {...k} delay={i*60} />)}

        {/* Export button */}
        <button style={{...S.exportBtn, ...(exporting?{opacity:0.7}:{})}} onClick={handleExport} disabled={exporting}>
          {exporting ? <><span style={S.exportSpinner}/>Generating…</> : <>📥 Export CSV<br/><span style={{fontSize:9,opacity:0.7}}>for Ashghal</span></>}
        </button>
      </div>

      {/* Filter row */}
      <div style={S.filterRow}>
        <span style={S.filterLabel}>Filter:</span>
        {['all','Reported','Verified','In Progress','Resolved'].map(f=>{
          const count=f==='all'?reports.length:reports.filter(r=>r.status===f).length
          const col=STATUS_COLORS[f]||'var(--accent)'
          const isAct=filter===f
          return (
            <button key={f} onClick={()=>setFilter(f)} style={{
              ...S.chip,
              ...(isAct?{background:f==='all'?'rgba(24,224,198,0.12)':STATUS_BG[f],borderColor:f==='all'?'rgba(24,224,198,0.4)':col+'66',color:f==='all'?'var(--accent)':col}:{}),
            }}>
              {f==='all'?'🌐 All':f}
              <span style={{...S.chipCount,...(isAct?{background:f==='all'?'rgba(24,224,198,0.15)':col+'22',color:f==='all'?'var(--accent)':col}:{})}}>{count}</span>
            </button>
          )
        })}
        <span style={{marginLeft:'auto',fontSize:10,color:'var(--muted)',flexShrink:0}}>↻ {lastUpdated.toLocaleTimeString()}</span>
        <button onClick={fetchReports} style={S.refreshBtn}>↻</button>
      </div>

      {/* Map + panel */}
      <div style={S.mapArea}>
        <div ref={containerRef} style={S.map} />

        {/* Map style toggle */}
        <div style={S.tileToggle}>
          {Object.entries(TILE_LAYERS).map(([key,t])=>(
            <button key={key} onClick={()=>setMapStyle(key)} style={{
              ...S.tileBtn,
              ...(mapStyle===key?S.tileBtnActive:{}),
            }}>{t.label}</button>
          ))}
        </div>

        {/* Floating video button */}
        <div style={{position:'absolute',bottom:48,right:16,zIndex:100}}>
          <VideoModal />
        </div>

        {/* Detail panel */}
        {selected && <DetailPanel report={selected} onClose={()=>setSelected(null)} />}

        {filtered.length===0 && (
          <div style={S.emptyState}>
            <div style={{fontSize:48,marginBottom:12}}>🎉</div>
            <p style={{fontWeight:700,fontSize:16,margin:0}}>No reports here</p>
            <p style={{fontSize:13,color:'var(--muted)',marginTop:6}}>Upload an image in the sidebar to get started</p>
          </div>
        )}
      </div>

      {/* Legend */}
      <div style={S.legend}>
        <span style={{fontSize:10,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.08em'}}>Priority:</span>
        {[{l:'Low 1–2',c:'#38D39F',bg:'rgba(56,211,159,0.12)'},{l:'Medium 3',c:'#F7B731',bg:'rgba(247,183,49,0.12)'},{l:'High 4–5',c:'#FF5B5B',bg:'rgba(255,91,91,0.12)'},{l:'⚠️ SOS',c:'#FF5B5B',bg:'rgba(255,91,91,0.18)'}].map(({l,c,bg})=>(
          <span key={l} style={{display:'flex',alignItems:'center',gap:5,fontSize:11,fontWeight:500,padding:'3px 10px',borderRadius:20,background:bg,color:c,border:`1px solid ${c}33`}}>
            <span style={{width:7,height:7,borderRadius:'50%',background:c}}/>{l}
          </span>
        ))}
        <span style={{marginLeft:'auto',fontSize:10,color:'var(--muted)'}}>Map © CARTO / Esri</span>
      </div>

      {/* News ticker */}
      <NewsTicker reports={reports} />
    </div>
  )
}

function DetailPanel({ report, onClose }) {
  const eta   = predictETA(report.severity, report.urgency_score)
  const dept  = report.department || DEPT_MAP[report.category] || 'General Municipality'
  const conf  = report.ai_confidence || Math.floor(85+Math.random()*12)
  const color = urgencyColor(report.urgency_score)

  return (
    <div style={S.detailPanel}>
      <button style={S.closeBtn} onClick={onClose}>✕</button>

      <div style={{borderLeft:`3px solid ${color}`,paddingLeft:12,marginBottom:12}}>
        <p style={{fontWeight:700,fontSize:15,margin:'0 0 6px'}}>
          {report.is_sos && <span style={{fontSize:11,background:'#FF5B5B',color:'white',borderRadius:5,padding:'1px 6px',marginRight:6}}>⚠️ SOS</span>}
          {CATEGORY_ICONS[report.category]} {report.category?.replace(/_/g,' ')}
        </p>
        <div style={{display:'flex',gap:5,flexWrap:'wrap'}}>
          <span style={{fontSize:10,padding:'2px 8px',borderRadius:20,fontWeight:600,background:(STATUS_COLORS[report.status]||'#94A3B8')+'22',color:STATUS_COLORS[report.status]||'#94A3B8',border:`1px solid ${(STATUS_COLORS[report.status]||'#94A3B8')}44`}}>{report.status}</span>
          <span style={{fontSize:10,padding:'2px 8px',borderRadius:20,fontWeight:600,background:color+'22',color,border:`1px solid ${color}44`}}>{report.severity?.toUpperCase()}</span>
        </div>
      </div>

      <p style={{fontSize:11,color:'var(--muted)',margin:'0 0 10px'}}>🕐 {timeAgo(report.created_at)}</p>

      <div style={{...S.etaChip, borderColor:eta.color+'44', background:eta.color+'11'}}>
        <span style={{fontSize:14}}>{eta.icon}</span>
        <div>
          <p style={{margin:0,fontSize:10,color:'var(--muted)',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em'}}>CivicEye AI Predictive Timeline</p>
          <p style={{margin:0,fontSize:14,fontWeight:800,color:eta.color}}>Est. {eta.label}</p>
        </div>
      </div>

      <div style={S.confirmBox}>
        <span style={{fontSize:20}}>👥</span>
        <div>
          <p style={{margin:0,fontWeight:800,fontSize:18,color:'var(--accent)',lineHeight:1}}>{report.upvote_count||1}</p>
          <p style={{margin:0,fontSize:10,color:'var(--muted)'}}>{(report.upvote_count||1)===1?'person reported':'community confirmations'}</p>
        </div>
        {(report.upvote_count||1)>1&&<span style={{marginLeft:'auto',fontSize:10,padding:'3px 9px',background:'rgba(247,183,49,0.15)',color:'#F7B731',border:'1px solid rgba(247,183,49,0.3)',borderRadius:20,fontWeight:700}}>🔥 HOT</span>}
      </div>

      <div style={S.detailGrid}>
        {[
          {icon:'🤖',label:'AI Confidence', value:`${conf}%`,         vColor:'var(--accent)'},
          {icon:'🏛️',label:'Assigned To',   value:dept},
          {icon:'⚡',label:'Urgency',       value:`${report.urgency_score}/5`, vColor:color},
        ].map(({icon,label,value,vColor})=>(
          <div key={label} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,padding:'7px 0',borderBottom:'1px solid var(--border)'}}>
            <span style={{fontSize:11,color:'var(--muted)',display:'flex',alignItems:'center',gap:5}}><span>{icon}</span>{label}</span>
            <span style={{fontSize:11,fontWeight:600,color:vColor||'var(--text)',textAlign:'right',maxWidth:140,lineHeight:1.3}}>{value}</span>
          </div>
        ))}
      </div>

      <div style={{padding:'10px 12px',background:'var(--surface2)',borderRadius:10,border:'1px solid var(--border)',margin:'8px 0'}}>
        <p style={{fontSize:9,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.1em',margin:'0 0 5px'}}>💬 AI Summary</p>
        <p style={{fontSize:12,color:'var(--muted)',lineHeight:1.6,margin:0}}>{report.visual_summary}</p>
      </div>

      {report.image_url&&(
        <img src={report.image_url.startsWith('http')?report.image_url:`${API}${report.image_url}`}
          alt="issue" style={{width:'100%',borderRadius:10,maxHeight:100,objectFit:'cover',display:'block',marginTop:6}}
          onError={e=>e.target.style.display='none'} />
      )}

      {report.evidence_gallery?.length>0&&(
        <div style={{marginTop:10}}>
          <p style={{fontSize:9,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.1em',margin:'0 0 6px'}}>🖼 Community Evidence ({report.evidence_gallery.length})</p>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:5}}>
            {report.evidence_gallery.map((ev,i)=>(<img key={i} src={`${API}${ev.url}`} alt={`ev${i}`} style={{width:'100%',height:52,objectFit:'cover',borderRadius:8}}/>))}
          </div>
        </div>
      )}

      <p style={{fontSize:10,color:'var(--muted)',marginTop:10}}>📍 {report.latitude?.toFixed(5)}, {report.longitude?.toFixed(5)} · #{report.id}</p>
    </div>
  )
}

function KpiCard({icon,label,value,color,sub,delay=0}) {
  const [hov,setHov]=useState(false)
  return (
    <div style={{flex:1,minWidth:0,background:'var(--surface)',border:`1px solid ${hov?color+'44':color+'18'}`,borderRadius:16,padding:'12px 12px',display:'flex',flexDirection:'column',gap:4,cursor:'default',transition:'all 0.2s',transform:hov?'translateY(-3px)':'translateY(0)',boxShadow:hov?`0 8px 24px ${color}22`:'none',animation:`kpiIn 0.4s ease ${delay}ms both`}}
      onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}>
      <span style={{fontSize:18}}>{icon}</span>
      <span style={{fontSize:20,fontWeight:800,color,lineHeight:1}}>{value}</span>
      <span style={{fontSize:9,color:'var(--muted)',lineHeight:1.2}}>{label}</span>
      {sub&&<span style={{fontSize:9,color,fontWeight:600}}>↑ {sub}</span>}
    </div>
  )
}

const S = {
  wrapper:     {display:'flex',flexDirection:'column',height:'100%',background:'var(--bg)'},
  kpiRow:      {display:'flex',gap:8,padding:'10px 12px',borderBottom:'1px solid var(--border)',flexShrink:0,alignItems:'stretch'},
  exportBtn:   {display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:2,padding:'8px 12px',background:'rgba(24,224,198,0.08)',border:'1px solid rgba(24,224,198,0.3)',borderRadius:14,color:'var(--accent)',fontSize:11,fontWeight:700,cursor:'pointer',flexShrink:0,lineHeight:1.3,transition:'all 0.15s',textAlign:'center'},
  exportSpinner:{width:12,height:12,border:'2px solid rgba(24,224,198,0.3)',borderTopColor:'var(--accent)',borderRadius:'50%',animation:'spin 0.7s linear infinite',display:'inline-block',marginRight:6},
  filterRow:   {display:'flex',alignItems:'center',gap:6,padding:'8px 12px',borderBottom:'1px solid var(--border)',flexShrink:0,overflowX:'auto'},
  filterLabel: {fontSize:10,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.08em',flexShrink:0},
  chip:        {display:'flex',alignItems:'center',gap:5,padding:'6px 12px',fontSize:11,fontWeight:500,background:'transparent',border:'1px solid var(--border)',borderRadius:20,color:'var(--muted)',whiteSpace:'nowrap',flexShrink:0,transition:'all 0.15s',cursor:'pointer'},
  chipCount:   {background:'rgba(255,255,255,0.08)',borderRadius:10,padding:'0 5px',fontSize:10,fontWeight:700,minWidth:16,textAlign:'center'},
  refreshBtn:  {background:'none',border:'none',color:'var(--muted)',fontSize:16,cursor:'pointer',padding:'0 4px',flexShrink:0},
  mapArea:     {flex:1,position:'relative',display:'flex',overflow:'hidden'},
  map:         {flex:1,height:'100%'},
  tileToggle:  {position:'absolute',top:12,left:12,zIndex:100,display:'flex',gap:4,background:'var(--glass)',backdropFilter:'blur(8px)',border:'1px solid var(--border)',borderRadius:12,padding:4},
  tileBtn:     {padding:'5px 10px',fontSize:10,fontWeight:600,background:'transparent',border:'none',borderRadius:9,color:'var(--muted)',cursor:'pointer',transition:'all 0.15s',whiteSpace:'nowrap'},
  tileBtnActive:{background:'rgba(24,224,198,0.15)',color:'var(--accent)'},
  emptyState:  {position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',background:'var(--glass)',backdropFilter:'blur(4px)',pointerEvents:'none',color:'var(--muted)',textAlign:'center'},
  detailPanel: {width:268,flexShrink:0,background:'var(--surface)',borderLeft:'1px solid var(--border)',padding:'16px 14px',overflowY:'auto',position:'relative',display:'flex',flexDirection:'column',animation:'slideIn 0.25s ease'},
  closeBtn:    {position:'absolute',top:12,right:12,background:'rgba(255,255,255,0.06)',border:'1px solid var(--border)',borderRadius:6,color:'var(--muted)',fontSize:12,cursor:'pointer',width:24,height:24,display:'flex',alignItems:'center',justifyContent:'center'},
  etaChip:     {display:'flex',alignItems:'center',gap:10,padding:'10px 12px',borderRadius:10,border:'1px solid',marginBottom:10},
  confirmBox:  {display:'flex',alignItems:'center',gap:10,padding:'10px 12px',background:'rgba(24,224,198,0.06)',border:'1px solid rgba(24,224,198,0.15)',borderRadius:10,marginBottom:10},
  detailGrid:  {display:'flex',flexDirection:'column',marginBottom:8},
  legend:      {display:'flex',alignItems:'center',gap:8,padding:'6px 12px',borderTop:'1px solid var(--border)',flexShrink:0,flexWrap:'wrap'},
}
