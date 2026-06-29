import { useState } from 'react'

export default function VideoModal() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button style={S.fab} onClick={() => setOpen(true)} title="Watch Platform Intro">
        <span style={S.fabDot} />
        🎬
      </button>

      {open && (
        <div style={S.overlay} onClick={() => setOpen(false)}>
          <div style={S.modal} onClick={e => e.stopPropagation()}>
            <div style={S.modalHeader}>
              <p style={S.modalTitle}>🎬 Platform Introduction</p>
              <button style={S.closeBtn} onClick={() => setOpen(false)}>✕</button>
            </div>
            <video
              src="/intro.mp4"
              autoPlay
              controls
              playsInline
              style={S.video}
            />
          </div>
        </div>
      )}
    </>
  )
}

const S = {
  fab: {
    width:44, height:44,
    background:'rgba(8,17,30,0.85)',
    backdropFilter:'blur(10px)',
    border:'1px solid rgba(24,224,198,0.3)',
    borderRadius:'50%',
    fontSize:18, cursor:'pointer',
    display:'flex', alignItems:'center', justifyContent:'center',
    boxShadow:'0 0 16px rgba(24,224,198,0.2)',
    position:'relative',
    transition:'transform 0.2s, box-shadow 0.2s',
  },
  fabDot: {
    position:'absolute', top:4, right:4,
    width:8, height:8, borderRadius:'50%',
    background:'var(--accent)',
    animation:'livePulse 2s ease infinite',
  },
  overlay: {
    position:'fixed', inset:0, zIndex:2000,
    background:'rgba(0,0,0,0.8)',
    backdropFilter:'blur(8px)',
    display:'flex', alignItems:'center', justifyContent:'center',
    padding:20,
  },
  modal: {
    background:'var(--surface)',
    border:'1px solid var(--border)',
    borderRadius:20,
    overflow:'hidden',
    width:'100%', maxWidth:800,
    boxShadow:'0 32px 64px rgba(0,0,0,0.6)',
    animation:'fadeUp 0.3s ease',
  },
  modalHeader: {
    display:'flex', alignItems:'center', justifyContent:'space-between',
    padding:'14px 18px',
    borderBottom:'1px solid var(--border)',
  },
  modalTitle: { margin:0, fontWeight:700, fontSize:15 },
  closeBtn: {
    background:'rgba(255,255,255,0.06)', border:'1px solid var(--border)',
    borderRadius:8, color:'var(--muted)', fontSize:13, cursor:'pointer',
    width:28, height:28, display:'flex', alignItems:'center', justifyContent:'center',
  },
  video: { width:'100%', display:'block', maxHeight:'70vh', background:'#000' },
}
