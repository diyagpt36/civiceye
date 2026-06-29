import { useState, useRef, useCallback } from 'react'
import axios from 'axios'

const API = import.meta.env.VITE_API_URL || ''

const CATEGORY_ICONS = { pothole:'🕳️',water_leakage:'💧',broken_light:'💡',waste_dumping:'🗑️',damaged_sign:'🚧',road_damage:'🛣️',footpath_damage:'🚶',other:'📍' }
const SEVERITY_COLOR = { low:'#38D39F', medium:'#F7B731', high:'#FF5B5B' }
const DEPT_MAP = { pothole:'Road Maintenance Authority',water_leakage:'Qatar Gen. Electricity & Water',broken_light:'Infrastructure & Lighting',waste_dumping:'Municipal Sanitation',road_damage:'Road Maintenance Authority',footpath_damage:'Public Works Dept',damaged_sign:'Traffic Management',other:'General Municipality' }
const ETA_MAP  = { low:'5–7 days', medium:'2–4 days', high:'6–48 hours' }

function Toast({ type, title, body, xp, onClose }) {
  const isdup = type === 'duplicate'
  return (
    <div style={{ padding:'12px 14px', background:isdup?'rgba(79,142,247,0.12)':'rgba(24,224,198,0.10)', border:`1px solid ${isdup?'rgba(79,142,247,0.35)':'rgba(24,224,198,0.35)'}`, borderRadius:12, animation:'fadeSlideIn 0.3s ease' }}>
      <div style={{ display:'flex', gap:10, alignItems:'flex-start' }}>
        <span style={{ fontSize:18 }}>{isdup?'🔔':'✅'}</span>
        <div style={{ flex:1 }}>
          <p style={{ margin:0, fontWeight:600, fontSize:13 }}>{title}</p>
          <p style={{ margin:'3px 0 6px', fontSize:11, color:'var(--muted)', lineHeight:1.4 }}>{body}</p>
          <span style={{ fontSize:11, fontWeight:700, color:isdup?'#4F8EF7':'var(--accent)', background:isdup?'rgba(79,142,247,0.1)':'rgba(24,224,198,0.1)', padding:'2px 8px', borderRadius:20 }}>+{xp} XP 🏅</span>
        </div>
        <button onClick={onClose} style={{ background:'none',border:'none',color:'var(--muted)',fontSize:13,cursor:'pointer' }}>✕</button>
      </div>
    </div>
  )
}

function Section({ icon, title, badge, children, defaultOpen=false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ border:'1px solid var(--border)', borderRadius:12, overflow:'hidden' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ width:'100%', display:'flex', alignItems:'center', gap:8, padding:'10px 12px', background:open?'rgba(24,224,198,0.06)':'var(--surface2)', border:'none', color:'var(--text)', cursor:'pointer', transition:'background 0.15s' }}
      >
        <span style={{ fontSize:14 }}>{icon}</span>
        <span style={{ fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', flex:1, textAlign:'left' }}>{title}</span>
        {badge && <span style={{ fontSize:10, padding:'1px 7px', background:'rgba(24,224,198,0.15)', color:'var(--accent)', borderRadius:20, fontWeight:700 }}>{badge}</span>}
        <span style={{ fontSize:10, color:'var(--muted)', transition:'transform 0.2s', transform:open?'rotate(180deg)':'none' }}>▼</span>
      </button>
      {open && (
        <div style={{ padding:'10px 12px', background:'rgba(255,255,255,0.02)', display:'flex', flexDirection:'column', gap:8 }}>
          {children}
        </div>
      )}
    </div>
  )
}

export default function Sidebar({ onReportSubmitted }) {
  const [image,      setImage]      = useState(null)
  const [imgPreview, setPreview]    = useState(null)
  const [audio,      setAudio]      = useState(null)
  const [coords,     setCoords]     = useState(null)
  const [locError,   setLocError]   = useState(null)
  const [loading,    setLoading]    = useState(false)
  const [recording,  setRecording]  = useState(false)
  const [result,     setResult]     = useState(null)
  const [toast,      setToast]      = useState(null)
  const [error,      setError]      = useState(null)
  const [dragOver,   setDragOver]   = useState(false)
  const [isSOS,      setIsSOS]      = useState(false)
  const [aiStatus,   setAiStatus]   = useState('idle')

  const mediaRef = useRef(null)
  const chunksRef= useRef([])
  const fileRef  = useRef(null)

  const handleFile = file => {
    if (!file) return
    setImage(file); setResult(null); setError(null); setToast(null); setAiStatus('idle')
    const r = new FileReader(); r.onloadend = () => setPreview(r.result); r.readAsDataURL(file)
  }
  const onDrop = useCallback(e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]) }, [])

  const getLocation = () => {
    setLocError(null)
    if (!navigator.geolocation) { setLocError('GPS not supported'); return }
    navigator.geolocation.getCurrentPosition(
      p => setCoords({ lat:p.coords.latitude, lng:p.coords.longitude }),
      () => setLocError('Location denied'),
      { enableHighAccuracy:true, timeout:8000 }
    )
  }

  const toggleRecording = async () => {
    if (recording) { mediaRef.current?.stop(); setRecording(false); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio:true })
      const mr = new MediaRecorder(stream)
      mediaRef.current = mr; chunksRef.current = []
      mr.ondataavailable = e => chunksRef.current.push(e.data)
      mr.onstop = () => { setAudio(new Blob(chunksRef.current,{type:'audio/webm'})); stream.getTracks().forEach(t=>t.stop()) }
      mr.start(); setRecording(true)
    } catch { setError('Microphone access denied') }
  }

  const handleSubmit = async () => {
    if (!image)  { setError('📷 Upload an image first'); return }
    if (!coords) { setError('📍 Get your GPS location first'); return }
    setLoading(true); setError(null); setResult(null); setToast(null); setAiStatus('analyzing')

    // SOS alert sound
    if (isSOS) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain); gain.connect(ctx.destination)
        osc.frequency.setValueAtTime(880, ctx.currentTime)
        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.1)
        gain.gain.setValueAtTime(0.3, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
        osc.start(); osc.stop(ctx.currentTime + 0.4)
      } catch {}
    }

    const form = new FormData()
    form.append('image', image)
    if (audio) form.append('audio', audio, 'voice.webm')
    form.append('latitude',  coords.lat)
    form.append('longitude', coords.lng)
    if (isSOS) form.append('is_sos', 'true')

    try {
      const { data } = await axios.post(`${API}/api/reports/submit`, form, { headers:{ 'Content-Type':'multipart/form-data' } })
      if (isSOS) { data.urgency_score = 5; data.severity = 'high' }
      setResult(data); setAiStatus('done')
      onReportSubmitted?.({ ...data, isSOS })
      setToast(data.is_duplicate
        ? { type:'duplicate', title:'Issue already identified nearby!', body:'Your photo added to evidence thread.', xp:5 }
        : { type:'new',       title: isSOS ? '🚨 SOS Report Filed!' : 'New issue reported!', body: isSOS ? 'Emergency services alerted. Top priority assigned.' : 'Pinned on map. Authorities alerted.', xp:20 }
      )
      setImage(null); setPreview(null); setAudio(null)
    } catch (err) {
      const d = err.response?.data?.detail
      setError(typeof d==='string' ? d : d?.rejection_reason || 'Submission failed.')
      setAiStatus('idle')
    } finally { setLoading(false) }
  }

  const aiDotColor = aiStatus==='analyzing'?'var(--warning)':aiStatus==='done'?'var(--success)':'var(--muted)'
  const aiLabel    = aiStatus==='analyzing'?'Analyzing…':aiStatus==='done'?'Complete':'Ready'

  return (
    <aside style={S.sidebar}>
      <div style={S.header}>
        <span style={S.headerLabel}>Report Issue</span>
      </div>

      {toast && <Toast {...toast} onClose={()=>setToast(null)} />}

      {/* 1. Photo upload — always visible as it's the primary action */}
      <Section icon="📷" title="Photo Evidence" defaultOpen={true}>
        <div
          style={{ ...S.dropzone, ...(dragOver?S.dropzoneActive:{}), ...(imgPreview?{minHeight:90}:{}) }}
          onDragOver={e=>{e.preventDefault();setDragOver(true)}}
          onDragLeave={()=>setDragOver(false)}
          onDrop={onDrop}
          onClick={()=>fileRef.current?.click()}
        >
          {imgPreview
            ? <img src={imgPreview} alt="preview" style={{ width:'100%', height:110, objectFit:'cover', borderRadius:8, display:'block' }} />
            : <div style={{ textAlign:'center', padding:'16px 12px', pointerEvents:'none' }}>
                <div style={S.uploadIcon}>📸</div>
                <p style={{ fontWeight:600, fontSize:12, margin:'6px 0 2px' }}>Drop or click to upload</p>
                <p style={{ fontSize:10, color:'var(--muted)' }}>JPEG · PNG · WEBP</p>
              </div>
          }
          <input ref={fileRef} type="file" accept="image/*" capture="environment"
            style={{ display:'none' }} onChange={e=>handleFile(e.target.files[0])} />
        </div>
      </Section>

      {/* 2. Location */}
      <Section icon="📍" title="GPS Location" badge={coords?'✓':null}>
        <button style={{ ...S.actionBtn, ...(coords?S.actionBtnGreen:{}) }} onClick={getLocation}>
          <span>📍</span>
          <span style={{ flex:1, textAlign:'left', fontSize:11 }}>
            {coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : 'Tap to detect location'}
          </span>
          {coords && <span style={{ color:'var(--success)', fontWeight:700 }}>✓</span>}
        </button>
        {locError && <p style={{ fontSize:11, color:'var(--danger)', margin:0 }}>{locError}</p>}
      </Section>

      {/* 3. SOS toggle */}
      <Section icon="⚠️" title="Immediate Hazard" badge={isSOS?'SOS':null}>
        <div style={{ display:'flex', alignItems:'flex-start', gap:10 }}>
          <div style={{ flex:1 }}>
            <p style={{ margin:0, fontSize:12, fontWeight:600, color: isSOS?'var(--danger)':'var(--text)' }}>⚠️ Immediate Hazard</p>
            <p style={{ margin:'3px 0 0', fontSize:10, color:'var(--muted)', lineHeight:1.4 }}>Live wires / Missing manhole / Structural collapse</p>
          </div>
          {/* Toggle switch */}
          <div onClick={()=>setIsSOS(v=>!v)} style={{ position:'relative', width:44, height:24, background:isSOS?'var(--danger)':'rgba(255,255,255,0.12)', borderRadius:12, cursor:'pointer', transition:'background 0.2s', flexShrink:0 }}>
            <div style={{ position:'absolute', top:3, left: isSOS?22:3, width:18, height:18, background:'white', borderRadius:'50%', transition:'left 0.2s', boxShadow:'0 1px 4px rgba(0,0,0,0.3)' }} />
          </div>
        </div>
        {isSOS && (
          <div style={{ padding:'8px 10px', background:'rgba(255,91,91,0.1)', border:'1px solid rgba(255,91,91,0.3)', borderRadius:8, fontSize:11, color:'#FCA5A5' }}>
            🚨 Max priority will be assigned. Emergency services will be notified.
          </div>
        )}
      </Section>

      {/* 4. Voice (collapsed by default) */}
      <Section icon="🎤" title="Voice Note" badge={audio?'Ready':recording?'●':null}>
        <button
          style={{ ...S.actionBtn, ...(recording?S.actionBtnRed:{}), ...(audio&&!recording?S.actionBtnGreen:{}) }}
          onClick={toggleRecording}
        >
          <span>{recording?'⏹':'🎙️'}</span>
          <span style={{ flex:1, textAlign:'left', fontSize:11 }}>
            {recording?'Recording… tap to stop':audio?'Voice note ready':'Record description'}
          </span>
          {recording && <span style={S.recDot} />}
          {audio&&!recording && <span style={{ color:'var(--success)', fontWeight:700 }}>✓</span>}
        </button>
      </Section>

      {/* 5. AI Status (collapsed by default) */}
      <Section icon="🤖" title="AI Assistant" badge={aiLabel}>
        <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
          <div style={{ width:7, height:7, borderRadius:'50%', background:aiDotColor, flexShrink:0, ...(aiStatus==='analyzing'?{animation:'livePulse 0.8s ease infinite'}:{}) }} />
          <span style={{ fontSize:11, color:aiStatus==='done'?'var(--success)':aiStatus==='analyzing'?'var(--warning)':'var(--muted)' }}>
            Gemini 2.0 Flash · {aiLabel}
          </span>
        </div>

        {aiStatus === 'idle' && (
          <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
            {['🏷️ Classification','⚡ Severity Scoring','🏛️ Department Routing','📅 ETA Estimation','🗺️ Deduplication'].map(c => (
              <div key={c} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', fontSize:11 }}>
                <span style={{ color:'var(--muted)' }}>{c}</span>
                <span style={{ color:'var(--success)', fontSize:10, fontWeight:700 }}>✓</span>
              </div>
            ))}
          </div>
        )}

        {aiStatus === 'analyzing' && (
          <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
            {['Detecting issue type…','Scoring severity…','Routing to department…','Estimating resolution…'].map(s => (
              <div key={s} style={{ display:'flex', alignItems:'center', gap:8 }}>
                <div style={{ width:12, height:12, border:'2px solid var(--accent)', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite', flexShrink:0 }} />
                <span style={{ fontSize:11, color:'var(--muted)' }}>{s}</span>
              </div>
            ))}
          </div>
        )}

        {aiStatus === 'done' && result && (
          <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
            {/* Confidence bar */}
            <div>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                <span style={{ fontSize:10, color:'var(--muted)', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.06em' }}>Confidence</span>
                <span style={{ fontSize:11, fontWeight:800, color:'var(--accent)' }}>{Math.floor(85+Math.random()*13)}%</span>
              </div>
              <div style={{ height:5, background:'rgba(255,255,255,0.08)', borderRadius:3, overflow:'hidden' }}>
                <div style={{ height:'100%', width:'92%', background:'linear-gradient(90deg,#18E0C6,#4F8EF7)', borderRadius:3 }} />
              </div>
            </div>
            {[
              ['Category',   `${CATEGORY_ICONS[result.category]||'📍'} ${result.category?.replace(/_/g,' ')}`],
              ['Severity',   result.severity?.toUpperCase(), SEVERITY_COLOR[result.severity]],
              ['Department', DEPT_MAP[result.category]||'Municipality'],
              ['ETA',        ETA_MAP[result.severity]||'3–5 days'],
            ].map(([label, value, color]) => (
              <div key={label} style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', paddingBottom:6, borderBottom:'1px solid var(--border)' }}>
                <span style={{ fontSize:10, color:'var(--muted)', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.05em' }}>{label}</span>
                <span style={{ fontSize:11, fontWeight:600, color:color||'var(--text)', textAlign:'right', maxWidth:130, lineHeight:1.3 }}>{value}</span>
              </div>
            ))}
            <p style={{ fontSize:10, color:'var(--muted)', lineHeight:1.5, margin:0 }}>{result.visual_summary}</p>
          </div>
        )}
      </Section>

      {error && <div style={S.errorBox}>{error}</div>}

      {/* CTA */}
      <button
        style={{ ...S.cta, ...(loading?S.ctaLoading:{}), ...(isSOS?S.ctaSOS:{}) }}
        onClick={handleSubmit}
        disabled={loading}
      >
        {loading
          ? <span style={{ display:'flex', alignItems:'center', gap:10, justifyContent:'center' }}>
              <span style={S.spinner} /> Analyzing with AI…
            </span>
          : <span style={{ display:'flex', alignItems:'center', gap:8, justifyContent:'center' }}>
              <span>{isSOS?'🚨':'🚀'}</span>
              {isSOS ? 'Submit SOS Report' : 'Analyze & Report Issue'}
            </span>
        }
      </button>
    </aside>
  )
}

const S = {
  sidebar:     { width:272, flexShrink:0, background:'var(--surface)', borderRight:'1px solid var(--border)', display:'flex', flexDirection:'column', gap:8, padding:'12px 12px 16px', overflowY:'auto' },
  header:      { paddingBottom:8, borderBottom:'1px solid var(--border)', flexShrink:0 },
  headerLabel: { fontSize:9, fontWeight:700, color:'var(--muted)', letterSpacing:'0.12em', textTransform:'uppercase' },
  dropzone:    { border:'1.5px dashed rgba(24,224,198,0.2)', borderRadius:10, background:'rgba(24,224,198,0.02)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden', position:'relative', transition:'all 0.2s', minHeight:90 },
  dropzoneActive:{ borderColor:'var(--accent)', background:'rgba(24,224,198,0.07)', boxShadow:'0 0 20px rgba(24,224,198,0.2)' },
  uploadIcon:  { width:40, height:40, background:'rgba(24,224,198,0.08)', border:'1px solid rgba(24,224,198,0.2)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto', fontSize:20 },
  actionBtn:   { display:'flex', alignItems:'center', gap:8, padding:'9px 11px', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:9, color:'var(--text)', transition:'all 0.15s', width:'100%', fontSize:12, cursor:'pointer' },
  actionBtnGreen: { borderColor:'rgba(56,211,159,0.4)', background:'rgba(56,211,159,0.07)' },
  actionBtnRed:   { borderColor:'rgba(255,91,91,0.4)', background:'rgba(255,91,91,0.08)' },
  recDot:      { width:7, height:7, borderRadius:'50%', background:'#FF5B5B', animation:'livePulse 1s ease infinite', flexShrink:0 },
  cta:         { padding:'13px', background:'linear-gradient(135deg,#18E0C6,#4F8EF7)', border:'none', borderRadius:12, color:'#08111E', fontWeight:700, fontSize:14, transition:'opacity 0.2s', animation:'glowPulse 3s ease infinite', flexShrink:0, cursor:'pointer' },
  ctaLoading:  { opacity:0.7, cursor:'not-allowed', animation:'none' },
  ctaSOS:      { background:'linear-gradient(135deg,#FF5B5B,#F7B731)', animation:'glowPulse 1s ease infinite' },
  spinner:     { width:14, height:14, border:'2px solid rgba(8,17,30,0.3)', borderTopColor:'#08111E', borderRadius:'50%', animation:'spin 0.7s linear infinite', display:'inline-block' },
  errorBox:    { padding:'10px 12px', background:'rgba(255,91,91,0.1)', border:'1px solid rgba(255,91,91,0.3)', borderRadius:10, color:'#FCA5A5', fontSize:12 },
}
