import { useState, useEffect } from 'react'

const LEVELS = [
  { min:0,   label:'Recruit',       badge:'👋', color:'#94A3B8', next:20  },
  { min:20,  label:'Newcomer',      badge:'🌱', color:'#38D39F', next:50  },
  { min:50,  label:'Reporter',      badge:'🥉', color:'#CD7F32', next:100 },
  { min:100, label:'Civic Scout',   badge:'🥈', color:'#94A3B8', next:200 },
  { min:200, label:'Issue Hunter',  badge:'🥇', color:'#F7B731', next:300 },
  { min:300, label:'Street Hero',   badge:'⭐', color:'#A78BFA', next:500 },
  { min:500, label:'City Guardian', badge:'🏆', color:'#18E0C6', next:null},
]

function getLevel(xp) {
  let lvl = LEVELS[0]
  for (const l of LEVELS) { if (xp >= l.min) lvl = l }
  const pct = lvl.next ? Math.min(100, Math.round((xp-lvl.min)/(lvl.next-lvl.min)*100)) : 100
  return { ...lvl, pct }
}

export default function TopNav({ username, xp, latestGain, onAnalytics, onCitizens, darkMode, onToggleTheme }) {
  const level = getLevel(xp)
  const [focused, setFocused] = useState(false)
  const [tick, setTick] = useState({ today: 24, resolved: 18 })

  useEffect(() => {
    const id = setInterval(() => {
      setTick(t => ({
        today:    t.today    + (Math.random() > 0.85 ? 1 : 0),
        resolved: t.resolved + (Math.random() > 0.90 ? 1 : 0),
      }))
    }, 8000)
    return () => clearInterval(id)
  }, [])

  return (
    <header style={styles.nav}>
      {/* Logo */}
      <div style={styles.logo}>
        <div style={styles.logoIcon}>🏙️</div>
        <div>
          <span style={styles.logoText}>CivicEye</span>
          <span style={styles.logoSub}>Community Intelligence Platform</span>
        </div>
      </div>

      {/* Live ticker */}
      <div style={styles.ticker}>
        <span style={styles.liveDot} />
        <span style={{ fontSize:11, color:'var(--success)', fontWeight:600 }}>Live</span>
        <span style={styles.tickerDivider} />
        <span style={{ fontSize:11, color:'var(--muted)' }}>
          <span style={{ color:'var(--text)', fontWeight:600 }}>{tick.today}</span> reports today
        </span>
        <span style={styles.tickerDivider} />
        <span style={{ fontSize:11, color:'var(--muted)' }}>
          <span style={{ color:'var(--success)', fontWeight:600 }}>{tick.resolved}</span> resolved
        </span>
      </div>

      {/* Search */}
      <div style={{ ...styles.searchWrap, ...(focused ? styles.searchFocused : {}) }}>
        <span style={{ fontSize:12, color:'var(--muted)', flexShrink:0 }}>🔍</span>
        <input
          style={styles.searchInput}
          placeholder="Search issues, locations, categories…"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        <span style={styles.searchKbd}>⌘K</span>
      </div>

      {/* Right */}
      <div style={styles.right}>
        <button style={styles.navBtn} onClick={onAnalytics}>
          📊 <span>Analytics</span>
        </button>
        <button style={styles.navBtn} onClick={onCitizens}>
          🏆 <span>Citizens</span>
        </button>

        {/* XP Block */}
        <div style={styles.xpBlock}>
          <div style={styles.xpTop}>
            <span style={{ fontSize:15 }}>{level.badge}</span>
            <div>
              <p style={{ margin:0, fontSize:11, fontWeight:700, color:level.color, lineHeight:1 }}>{level.label}</p>
              <p style={{ margin:0, fontSize:9, color:'var(--muted)', lineHeight:1.4 }}>
                Level {LEVELS.indexOf(LEVELS.find(l=>l.min===level.min))+1} · {xp} XP
              </p>
            </div>
            <div style={styles.xpBarWrap}>
              <div style={{ ...styles.xpBarFill, width:`${level.pct}%`, background:`linear-gradient(90deg,${level.color},${level.color}99)` }} />
            </div>
            <span style={{ fontSize:10, color:'var(--muted)', flexShrink:0 }}>
              {level.next ? `${level.next-xp} to next` : 'Max! 🏆'}
            </span>
          </div>

          {latestGain && (
            <div style={{
              ...styles.xpFlash,
              background: latestGain.isDuplicate ? '#4F8EF7' : '#18E0C6',
            }}>
              +{latestGain.amount} XP {latestGain.isDuplicate ? '🔔' : '🚀'}
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          onClick={onToggleTheme}
          title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          style={styles.themeBtn}
        >
          {darkMode ? '☀️' : '🌙'}
        </button>

        {/* Avatar */}
        <div style={styles.avatar} title={username}>
          {username.slice(0,2).toUpperCase()}
        </div>
      </div>
    </header>
  )
}

const styles = {
  nav: {
    display:'flex', alignItems:'center', gap:14,
    height:60, padding:'0 18px',
    background:'var(--surface)',
    borderBottom:'1px solid var(--border)',
    flexShrink:0, zIndex:100,
    backdropFilter:'blur(12px)',
  },
  logo:    { display:'flex', alignItems:'center', gap:10, flexShrink:0 },
  logoIcon:{ width:34, height:34, background:'linear-gradient(135deg,#18E0C6,#4F8EF7)', borderRadius:9, display:'flex', alignItems:'center', justifyContent:'center', fontSize:17 },
  logoText:{ display:'block', fontSize:15, fontWeight:800, color:'var(--text)', lineHeight:1 },
  logoSub: { display:'block', fontSize:8.5, color:'var(--muted)', lineHeight:1.6, letterSpacing:'0.04em' },
  ticker:  {
    display:'flex', alignItems:'center', gap:8,
    padding:'5px 12px',
    background:'rgba(56,211,159,0.06)',
    border:'1px solid rgba(56,211,159,0.15)',
    borderRadius:20, flexShrink:0,
  },
  liveDot: { width:6, height:6, borderRadius:'50%', background:'var(--success)', animation:'livePulse 2s ease infinite' },
  tickerDivider: { width:1, height:12, background:'var(--border)', flexShrink:0 },
  searchWrap: {
    flex:1, maxWidth:380,
    display:'flex', alignItems:'center', gap:8,
    background:'var(--surface2)',
    border:'1px solid var(--border)',
    borderRadius:11, padding:'0 12px', height:36,
    transition:'border-color 0.2s, box-shadow 0.2s',
  },
  searchFocused: {
    borderColor:'rgba(24,224,198,0.4)',
    boxShadow:'0 0 0 3px rgba(24,224,198,0.08)',
  },
  searchInput: {
    flex:1, background:'none', border:'none', outline:'none',
    color:'var(--text)', fontSize:12,
  },
  searchKbd: {
    fontSize:10, color:'var(--muted)',
    background:'rgba(255,255,255,0.06)',
    border:'1px solid var(--border)',
    borderRadius:5, padding:'1px 5px', flexShrink:0,
  },
  right: { display:'flex', alignItems:'center', gap:10, marginLeft:'auto', flexShrink:0 },
  navBtn: {
    display:'flex', alignItems:'center', gap:6,
    padding:'6px 12px',
    background:'var(--surface2)',
    border:'1px solid var(--border)',
    borderRadius:9, color:'var(--text)',
    fontSize:12, fontWeight:500,
    transition:'all 0.15s', flexShrink:0,
  },
  xpBlock: {
    display:'flex', flexDirection:'column', gap:0,
    position:'relative', flexShrink:0,
    minWidth:200,
  },
  xpTop: { display:'flex', alignItems:'center', gap:8 },
  xpBarWrap: { flex:1, height:4, background:'rgba(255,255,255,0.08)', borderRadius:2, overflow:'hidden', minWidth:60 },
  xpBarFill: { height:'100%', borderRadius:2, transition:'width 0.7s ease' },
  xpFlash: {
    position:'absolute', top:-26, right:0,
    fontSize:11, fontWeight:700, color:'#08111E',
    padding:'2px 10px', borderRadius:20,
    animation:'xpPop 2.5s ease forwards',
    whiteSpace:'nowrap', zIndex:10,
  },
  themeBtn: {
    width:34, height:34,
    background:'var(--surface2)',
    border:'1px solid var(--border)',
    borderRadius:9,
    display:'flex', alignItems:'center', justifyContent:'center',
    fontSize:16, flexShrink:0,
    transition:'all 0.15s',
    color:'var(--text)',
  },
  avatar: {
    width:32, height:32,
    background:'linear-gradient(135deg,#4F8EF7,#A78BFA)',
    borderRadius:'50%',
    display:'flex', alignItems:'center', justifyContent:'center',
    fontSize:11, fontWeight:700, color:'white',
    cursor:'pointer', flexShrink:0,
    border:'2px solid rgba(255,255,255,0.1)',
  },
}
