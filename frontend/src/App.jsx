import { useState, useEffect } from 'react'
import Sidebar from './components/Sidebar'
import TopNav from './components/TopNav'
import MapDashboard from './components/MapDashboard'
import AnalyticsDashboard from './components/AnalyticsDashboard'
import IntroVideo from './components/IntroVideo'
import CitizensPanel from './components/CitizensPanel'

const XP_KEY  = 'civiceye_xp'
const USER_KEY = 'civiceye_username'

function generateUsername() {
  const a = ['Swift','Civic','Urban','Alert','Eagle','Bold','Sharp','Green']
  const n = ['Scout','Guard','Hawk','Watch','Hero','Ranger','Eye','Shield']
  return a[Math.floor(Math.random()*a.length)] + n[Math.floor(Math.random()*n.length)] + Math.floor(Math.random()*99+1)
}

export default function App() {
  const [newReport,     setNewReport]     = useState(null)
  const [showAnalytics, setShowAnalytics] = useState(false)
  const [showCitizens,  setShowCitizens]  = useState(false)
  const [reportCount,   setReportCount]   = useState(() => parseInt(localStorage.getItem('civiceye_reports') || '0'))
  const [xp,            setXp]            = useState(() => parseInt(localStorage.getItem(XP_KEY) || '0'))
  const [latestGain,    setLatestGain]    = useState(null)
  const [darkMode,      setDarkMode]      = useState(() => {
    const saved = localStorage.getItem('civiceye_theme')
    return saved ? saved === 'dark' : true
  })
  const [username] = useState(() => {
    let u = localStorage.getItem(USER_KEY)
    if (!u) { u = generateUsername(); localStorage.setItem(USER_KEY, u) }
    return u
  })

  // Apply theme to root element whenever darkMode changes
  useEffect(() => {
    const theme = darkMode ? 'dark' : 'light'
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('civiceye_theme', theme)
  }, [darkMode])

  const handleReportSubmitted = report => {
    setNewReport(report)
    const gained = report.is_duplicate ? 5 : 20
    const next   = xp + gained
    setXp(next)
    localStorage.setItem(XP_KEY, next)
    setLatestGain({ amount: gained, isDuplicate: report.is_duplicate })
    setTimeout(() => setLatestGain(null), 3000)

    if (!report.is_duplicate) {
      const newCount = reportCount + 1
      setReportCount(newCount)
      localStorage.setItem('civiceye_reports', newCount)
    }
  }

  const [showIntro, setShowIntro] = useState(() => {
    return !sessionStorage.getItem('civiceye_intro_seen')
  })

  const handleIntroFinish = () => {
    sessionStorage.setItem('civiceye_intro_seen', '1')
    setShowIntro(false)
  }

  return (
    <div style={styles.root}>
      <style>{`
        @keyframes fadeUp     { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        @keyframes fadeIn     { from{opacity:0} to{opacity:1} }
        @keyframes xpPop      { 0%{opacity:0;transform:translateY(4px) scale(0.8)} 20%{opacity:1;transform:translateY(0) scale(1.1)} 80%{opacity:1} 100%{opacity:0;transform:translateY(-14px)} }
        @keyframes glowPulse  { 0%,100%{box-shadow:0 0 16px rgba(24,224,198,0.3),0 4px 20px rgba(0,0,0,0.3)} 50%{box-shadow:0 0 32px rgba(24,224,198,0.55),0 4px 20px rgba(0,0,0,0.3)} }
        @keyframes livePulse  { 0%,100%{opacity:1} 50%{opacity:0.35} }
        @keyframes spin       { to{transform:rotate(360deg)} }
        @keyframes slideIn    { from{transform:translateX(20px);opacity:0} to{transform:translateX(0);opacity:1} }
        @keyframes kpiIn      { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes markerBounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
        @keyframes fadeSlideIn { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
      `}</style>

      {showIntro && <IntroVideo onFinish={handleIntroFinish} />}

      <TopNav
        username={username}
        xp={xp}
        latestGain={latestGain}
        onAnalytics={() => setShowAnalytics(true)}
        onCitizens={() => setShowCitizens(true)}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode(d => !d)}
      />
      <div style={styles.body}>
        <Sidebar onReportSubmitted={handleReportSubmitted} />
        <main style={styles.main}>
          <MapDashboard newReport={newReport} />
        </main>
      </div>
      <AnalyticsDashboard isOpen={showAnalytics} onClose={() => setShowAnalytics(false)} />
      <CitizensPanel
        isOpen={showCitizens}
        onClose={() => setShowCitizens(false)}
        xp={xp}
        username={username}
        reportCount={reportCount}
      />
    </div>
  )
}

const styles = {
  root: { display:'flex', flexDirection:'column', height:'100dvh', overflow:'hidden', background:'var(--bg)' },
  body: { display:'flex', flex:1, overflow:'hidden' },
  main: { flex:1, display:'flex', flexDirection:'column', overflow:'hidden', position:'relative' },
}
