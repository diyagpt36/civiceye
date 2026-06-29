import { useState, useRef, useCallback } from 'react'
import axios from 'axios'

const API = import.meta.env.VITE_API_URL || ''

const CATEGORY_ICONS = {
  pothole:          '🕳️', water_leakage:   '💧',
  broken_light:     '💡', waste_dumping:    '🗑️',
  damaged_sign:     '🚧', road_damage:      '🛣️',
  footpath_damage:  '🚶', other:            '📍',
}

const SEVERITY_COLOR = { low: '#EAB308', medium: '#F59E0B', high: '#EF4444' }

// ── Toast component ────────────────────────────────────────────────────────
function Toast({ type, onClose, children }) {
  const bg      = type === 'duplicate' ? 'rgba(96,165,250,0.12)' : 'rgba(0,212,170,0.10)'
  const border  = type === 'duplicate' ? 'rgba(96,165,250,0.35)' : 'rgba(0,212,170,0.30)'
  const accent  = type === 'duplicate' ? '#60A5FA' : '#00D4AA'
  return (
    <div style={{
      padding: '14px 16px',
      background: bg,
      border: `1px solid ${border}`,
      borderRadius: 10,
      display: 'flex', flexDirection: 'column', gap: 6,
      animation: 'fadeSlideIn 0.3s ease',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <span style={{ fontSize: 20, flexShrink: 0 }}>
          {type === 'duplicate' ? '🔔' : '✅'}
        </span>
        <div style={{ flex: 1 }}>
          {children}
        </div>
        <button onClick={onClose} style={{
          background: 'none', border: 'none',
          color: 'var(--muted)', fontSize: 14, cursor: 'pointer', lineHeight: 1,
        }}>✕</button>
      </div>
    </div>
  )
}

export default function ReportForm({ onReportSubmitted }) {
  const [image, setImage]         = useState(null)
  const [imagePreview, setPreview]= useState(null)
  const [audio, setAudio]         = useState(null)
  const [coords, setCoords]       = useState(null)
  const [locError, setLocError]   = useState(null)
  const [loading, setLoading]     = useState(false)
  const [recording, setRecording] = useState(false)
  const [result, setResult]       = useState(null)     // last API response
  const [toast, setToast]         = useState(null)     // { type, message, xp }
  const [error, setError]         = useState(null)
  const [dragOver, setDragOver]   = useState(false)

  const mediaRef    = useRef(null)
  const chunksRef   = useRef([])
  const fileInputRef = useRef(null)

  // ── GPS ──────────────────────────────────────────────────────────────────
  const getLocation = () => {
    setLocError(null)
    if (!navigator.geolocation) { setLocError('Geolocation not supported.'); return }
    navigator.geolocation.getCurrentPosition(
      pos => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      ()  => setLocError('Location denied. Please enable GPS.'),
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  // ── Image ─────────────────────────────────────────────────────────────────
  const handleImageFile = file => {
    if (!file) return
    setImage(file); setResult(null); setError(null); setToast(null)
    const reader = new FileReader()
    reader.onloadend = () => setPreview(reader.result)
    reader.readAsDataURL(file)
  }

  const onDrop = useCallback(e => {
    e.preventDefault(); setDragOver(false)
    handleImageFile(e.dataTransfer.files[0])
  }, [])

  // ── Audio ─────────────────────────────────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      mediaRef.current = mr; chunksRef.current = []
      mr.ondataavailable = e => chunksRef.current.push(e.data)
      mr.onstop = () => {
        setAudio(new Blob(chunksRef.current, { type: 'audio/webm' }))
        stream.getTracks().forEach(t => t.stop())
      }
      mr.start(); setRecording(true)
    } catch { setError('Microphone access denied.') }
  }
  const stopRecording = () => { mediaRef.current?.stop(); setRecording(false) }

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!image)  { setError('Please select an image.'); return }
    if (!coords) { setError('Please get your GPS location first.'); return }

    setLoading(true); setError(null); setResult(null); setToast(null)

    const form = new FormData()
    form.append('image', image)
    if (audio) form.append('audio', audio, 'voice.webm')
    form.append('latitude',  coords.lat)
    form.append('longitude', coords.lng)

    try {
      const { data } = await axios.post(`${API}/api/reports/submit`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      setResult(data)
      onReportSubmitted?.(data)

      // Show the appropriate toast
      if (data.is_duplicate) {
        setToast({
          type: 'duplicate',
          title: 'Issue already identified nearby!',
          body:  'Your photo has been added to the evidence thread. The community has been notified.',
          xp:    5,
        })
      } else {
        setToast({
          type: 'new',
          title: 'New issue reported!',
          body:  'Pinned on the map. Authorities have been notified.',
          xp:    10,
        })
      }

      // Reset form inputs
      setImage(null); setPreview(null); setAudio(null)
    } catch (err) {
      const detail = err.response?.data?.detail
      if (detail?.is_verified === false) {
        setError(`AI rejected: ${detail.rejection_reason || 'Not a valid civic issue.'}`)
      } else {
        setError(typeof detail === 'string' ? detail : 'Submission failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div style={styles.header}>
        <span style={styles.logo}>🏙️ CivicEye</span>
        <span style={styles.tagline}>Report. Verify. Resolve.</span>
      </div>

      {/* Toast */}
      {toast && (
        <Toast type={toast.type} onClose={() => setToast(null)}>
          <p style={{ fontWeight: 600, fontSize: 14, margin: 0 }}>{toast.title}</p>
          <p style={{ fontSize: 12, color: 'var(--muted)', margin: '4px 0 0' }}>{toast.body}</p>
          <p style={{
            fontSize: 12, fontWeight: 700, marginTop: 6,
            color: toast.type === 'duplicate' ? '#60A5FA' : 'var(--teal)',
          }}>
            +{toast.xp} XP earned 🏅
          </p>
        </Toast>
      )}

      {/* Image drop zone */}
      <div
        style={{ ...styles.dropzone, ...(dragOver ? styles.dropzoneActive : {}) }}
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        {imagePreview
          ? <img src={imagePreview} alt="preview" style={styles.preview} />
          : (
            <div style={styles.dropPlaceholder}>
              <span style={{ fontSize: 32 }}>📷</span>
              <p style={{ margin: '8px 0 4px', fontWeight: 500 }}>Drop image or click to upload</p>
              <p style={{ fontSize: 12, color: 'var(--muted)' }}>JPEG · PNG · WEBP</p>
            </div>
          )
        }
        <input ref={fileInputRef} type="file" accept="image/*" capture="environment"
          style={{ display: 'none' }} onChange={e => handleImageFile(e.target.files[0])} />
      </div>

      {/* GPS */}
      <button style={styles.gpsBtn} onClick={getLocation}>
        {coords
          ? `📍 ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
          : '📍 Get My Location'}
      </button>
      {locError && <p style={styles.errorSmall}>{locError}</p>}

      {/* Audio */}
      <div style={styles.audioRow}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>Voice note (optional)</span>
        {!recording
          ? <button style={styles.audioBtn} onClick={startRecording}>🎙️ Record</button>
          : <button style={{ ...styles.audioBtn, background: '#EF444420', borderColor: '#EF4444' }} onClick={stopRecording}>⏹ Stop</button>
        }
        {audio && <span style={{ fontSize: 12, color: 'var(--teal)' }}>✓ Recorded</span>}
      </div>

      {/* Submit */}
      <button
        style={{ ...styles.submitBtn, ...(loading ? styles.submitBtnLoading : {}) }}
        onClick={handleSubmit}
        disabled={loading}
      >
        {loading
          ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
              <span style={{ width: 14, height: 14, border: '2px solid var(--navy)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite', display: 'inline-block' }} />
              Analyzing with Gemini AI…
            </span>
          : '🚀 Analyze & Report Issue'
        }
      </button>

      {error && <div style={styles.errorBox}>{error}</div>}

      {/* Result card */}
      {result && (
        <div style={styles.resultCard}>
          <div style={styles.resultHeader}>
            <span style={{ fontSize: 20 }}>{result.is_verified ? '✅' : '❌'}</span>
            <span style={{ fontWeight: 600, fontSize: 15 }}>
              {result.is_duplicate ? 'Confirmed Duplicate' : 'Issue Verified'}
            </span>
            <span style={{
              ...styles.badge,
              background: SEVERITY_COLOR[result.severity] + '22',
              color: SEVERITY_COLOR[result.severity],
              border: `1px solid ${SEVERITY_COLOR[result.severity]}44`,
            }}>
              {result.severity?.toUpperCase()}
            </span>
          </div>

          <div style={styles.resultRow}>
            <span style={styles.resultLabel}>Category</span>
            <span>{CATEGORY_ICONS[result.category] || '📍'} {result.category?.replace(/_/g, ' ')}</span>
          </div>
          <div style={styles.resultRow}>
            <span style={styles.resultLabel}>Community Confirmations</span>
            <span style={{ fontWeight: 700, color: 'var(--teal)', fontSize: 16 }}>
              👥 {result.upvote_count}
              {result.upvote_count > 1 && <span style={{ fontSize: 11, color: 'var(--muted)', marginLeft: 6 }}>people confirmed this</span>}
            </span>
          </div>
          <div style={styles.resultRow}>
            <span style={styles.resultLabel}>Urgency</span>
            <UrgencyBar score={result.urgency_score} />
          </div>
          <div style={styles.resultRow}>
            <span style={styles.resultLabel}>AI Summary</span>
            <span style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>{result.visual_summary}</span>
          </div>

          <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4, textAlign: 'center' }}>
            Report #{result.id} · {result.is_duplicate ? 'evidence added to existing pin' : 'pinned on map →'}
          </p>
        </div>
      )}
    </div>
  )
}

function UrgencyBar({ score }) {
  const colors = ['#22C55E','#84CC16','#EAB308','#F59E0B','#EF4444']
  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
      {[1,2,3,4,5].map(i => (
        <div key={i} style={{
          width: 20, height: 8, borderRadius: 3,
          background: i <= score ? colors[score-1] : 'rgba(255,255,255,0.1)',
        }} />
      ))}
      <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 4 }}>{score}/5</span>
    </div>
  )
}

const styles = {
  container:       { display: 'flex', flexDirection: 'column', gap: 12, padding: '16px 16px 24px', overflowY: 'auto', height: '100%' },
  header:          { display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 4 },
  logo:            { fontSize: 20, fontWeight: 700, color: 'var(--teal)' },
  tagline:         { fontSize: 12, color: 'var(--muted)' },
  dropzone:        { border: '1.5px dashed rgba(0,212,170,0.3)', borderRadius: 'var(--radius)', background: 'rgba(0,212,170,0.03)', minHeight: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', overflow: 'hidden', transition: 'border-color 0.2s, background 0.2s' },
  dropzoneActive:  { borderColor: 'var(--teal)', background: 'rgba(0,212,170,0.08)' },
  dropPlaceholder: { textAlign: 'center', color: 'var(--muted)', padding: 24, pointerEvents: 'none' },
  preview:         { width: '100%', maxHeight: 200, objectFit: 'cover', display: 'block' },
  gpsBtn:          { width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', color: 'var(--text)', fontSize: 13, textAlign: 'left', cursor: 'pointer' },
  errorSmall:      { fontSize: 12, color: '#EF4444', marginTop: -4 },
  audioRow:        { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' },
  audioBtn:        { padding: '4px 12px', fontSize: 12, background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.3)', borderRadius: 6, color: 'var(--teal)', marginLeft: 'auto', cursor: 'pointer' },
  submitBtn:       { width: '100%', padding: '13px', background: 'var(--teal)', color: 'var(--navy)', border: 'none', borderRadius: 'var(--radius)', fontWeight: 700, fontSize: 14, transition: 'opacity 0.2s', marginTop: 4, cursor: 'pointer' },
  submitBtnLoading:{ opacity: 0.7, cursor: 'not-allowed' },
  errorBox:        { padding: '10px 12px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius)', color: '#FCA5A5', fontSize: 13 },
  resultCard:      { padding: '14px', background: 'rgba(0,212,170,0.06)', border: '1px solid rgba(0,212,170,0.2)', borderRadius: 'var(--radius)', display: 'flex', flexDirection: 'column', gap: 10 },
  resultHeader:    { display: 'flex', alignItems: 'center', gap: 10 },
  badge:           { fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 600, marginLeft: 'auto' },
  resultRow:       { display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.06)' },
  resultLabel:     { fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--muted)', textTransform: 'uppercase' },
}
