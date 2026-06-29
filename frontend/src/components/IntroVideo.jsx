import { useState, useEffect, useRef } from 'react'

export default function IntroVideo({ onFinish }) {
  const [showSkip, setShowSkip] = useState(false)
  const [fadeOut,  setFadeOut]  = useState(false)
  const [isDone,   setIsDone]   = useState(false)
  const [progress, setProgress] = useState(0)
  const videoRef = useRef(null)

  const finish = () => {
    if (fadeOut) return
    setFadeOut(true)
    setTimeout(() => {
      setIsDone(true)
      if (typeof onFinish === 'function') onFinish()
    }, 650)
  }

  useEffect(() => {
    if (isDone) return

    const skipTimer    = setTimeout(() => setShowSkip(true), 3000)
    const bailoutTimer = setTimeout(() => finish(), 12000)

    const video = videoRef.current
    if (!video) return

    const onTime  = () => { if (video.duration) setProgress(video.currentTime / video.duration * 100) }
    const onEnd   = () => finish()
    const onError = () => finish()

    video.addEventListener('timeupdate', onTime)
    video.addEventListener('ended', onEnd)
    video.addEventListener('error', onError)

    video.play().catch(() => finish())

    return () => {
      clearTimeout(skipTimer)
      clearTimeout(bailoutTimer)
      video.removeEventListener('timeupdate', onTime)
      video.removeEventListener('ended', onEnd)
      video.removeEventListener('error', onError)
    }
  }, [isDone])

  if (isDone) return null

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 99999, background: '#000',
      opacity: fadeOut ? 0 : 1,
      transition: fadeOut ? 'opacity 0.65s ease' : 'none',
      pointerEvents: fadeOut ? 'none' : 'auto',
    }}>
      <video
        ref={videoRef}
        src="/intro.mp4"
        autoPlay
        muted
        playsInline
        style={S.video}
      />

      <div style={S.vignette} />

      {showSkip && (
        <button style={S.skipBtn} onClick={finish}>
          <svg style={S.ring} viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="2.5" />
            <circle cx="18" cy="18" r="15" fill="none" stroke="#18E0C6" strokeWidth="2.5"
              strokeDasharray={`${progress * 0.942} 94.2`} strokeLinecap="round"
              transform="rotate(-90 18 18)" style={{ transition: 'stroke-dasharray 0.1s linear' }} />
          </svg>
          <span style={S.skipLabel}>SKIP</span>
        </button>
      )}

      <style>{`@keyframes fadeIn { from{opacity:0} to{opacity:1} }`}</style>
    </div>
  )
}

const S = {
  video:     { position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover' },
  vignette:  { position:'absolute', inset:0, background:'linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, transparent 20%, transparent 80%, rgba(0,0,0,0.4) 100%)', pointerEvents:'none' },
  skipBtn:   { position:'absolute', top:20, right:20, width:64, height:64, background:'rgba(0,0,0,0.55)', backdropFilter:'blur(10px)', border:'1px solid rgba(255,255,255,0.15)', borderRadius:'50%', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', animation:'fadeIn 0.5s ease', zIndex:100000 },
  ring:      { position:'absolute', inset:0, width:'100%', height:'100%' },
  skipLabel: { fontSize:10, fontWeight:700, color:'#fff', letterSpacing:'0.08em', textTransform:'uppercase', position:'relative', zIndex:1, fontFamily:'Inter,-apple-system,sans-serif' },
}
