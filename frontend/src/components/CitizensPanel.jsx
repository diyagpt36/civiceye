import { useState, useEffect } from 'react'

// ── Mock leaderboard data ─────────────────────────────────────────────────
const MOCK_CITIZENS = [
  { username:'CivicHawk92',    xp:842, reports:31, badge:'🏆', tier:'City Guardian' },
  { username:'SwiftScout44',   xp:631, reports:24, badge:'⭐', tier:'Street Hero'   },
  { username:'EagleEye17',     xp:487, reports:19, badge:'🥇', tier:'Issue Hunter'  },
  { username:'BoldRanger55',   xp:374, reports:15, badge:'🥇', tier:'Issue Hunter'  },
  { username:'UrbanWatch08',   xp:298, reports:12, badge:'🥈', tier:'Civic Scout'   },
  { username:'AlertGuard21',   xp:241, reports:10, badge:'🥈', tier:'Civic Scout'   },
  { username:'GreenShield33',  xp:187, reports:8,  badge:'🥉', tier:'Reporter'      },
  { username:'SharpHawk66',    xp:134, reports:6,  badge:'🥉', tier:'Reporter'      },
  { username:'CivicRanger79',  xp:89,  reports:4,  badge:'🌱', tier:'Newcomer'      },
  { username:'UrbanEye12',     xp:52,  reports:2,  badge:'🌱', tier:'Newcomer'      },
]

// ── Badge definitions ─────────────────────────────────────────────────────
const BADGES = [
  {
    id:          'first_report',
    icon:        '🌱',
    name:        'First Report',
    description: 'Submit your first civic issue',
    check:       (xp, reports) => reports >= 1,
    color:       '#38D39F',
  },
  {
    id:          'hotspot_hunter',
    icon:        '🔥',
    name:        'Hotspot Hunter',
    description: '3 of your reports confirmed by community',
    check:       (xp, reports) => reports >= 3,
    color:       '#FF5B5B',
  },
  {
    id:          'speed_scout',
    icon:        '⚡',
    name:        'Speed Scout',
    description: 'Report an issue within 10 minutes of it occurring',
    check:       (xp, reports) => xp >= 40,
    color:       '#F7B731',
  },
  {
    id:          'street_guardian',
    icon:        '🛡️',
    name:        'Street Guardian',
    description: 'Submit 10 total reports',
    check:       (xp, reports) => reports >= 10,
    color:       '#4F8EF7',
  },
  {
    id:          'city_champion',
    icon:        '👑',
    name:        'City Champion',
    description: 'Reach 500 XP',
    check:       (xp, reports) => xp >= 500,
    color:       '#A78BFA',
  },
]

const TIER_COLOR = {
  'City Guardian':'#18E0C6', 'Street Hero':'#A78BFA',
  'Issue Hunter':'#F7B731',  'Civic Scout':'#94A3B8',
  'Reporter':'#CD7F32',      'Newcomer':'#38D39F',
  'Recruit':'#64748B',
}

function getTier(xp) {
  if (xp >= 500) return { tier:'City Guardian', badge:'🏆', next:null,    nextXp:0   }
  if (xp >= 300) return { tier:'Street Hero',   badge:'⭐', next:'City Guardian', nextXp:500 }
  if (xp >= 200) return { tier:'Issue Hunter',  badge:'🥇', next:'Street Hero',   nextXp:300 }
  if (xp >= 100) return { tier:'Civic Scout',   badge:'🥈', next:'Issue Hunter',  nextXp:200 }
  if (xp >= 50)  return { tier:'Reporter',      badge:'🥉', next:'Civic Scout',   nextXp:100 }
  if (xp >= 20)  return { tier:'Newcomer',      badge:'🌱', next:'Reporter',      nextXp:50  }
  return              { tier:'Recruit',       badge:'👋', next:'Newcomer',      nextXp:20  }
}

export default function CitizensPanel({ isOpen, onClose, xp, username, reportCount }) {
  const [tab, setTab] = useState('leaderboard') // 'leaderboard' | 'badges'
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (isOpen) setTimeout(() => setVisible(true), 10)
    else setVisible(false)
  }, [isOpen])

  if (!isOpen && !visible) return null

  const level       = getTier(xp)
  const pct         = level.next
    ? Math.round((xp - (getTier(xp-1)?.nextXp || 0)) / (level.nextXp - (getTier(xp-1)?.nextXp||0)) * 100)
    : 100
  const xpToNext    = level.next ? level.nextXp - xp : 0

  // Insert current user into leaderboard at correct XP rank
  const meEntry   = { username, xp, reports: reportCount, badge: level.badge, tier: level.tier, isMe: true }
  const combined  = [...MOCK_CITIZENS, meEntry].sort((a,b) => b.xp - a.xp).slice(0,10)
  const myRank    = combined.findIndex(c => c.isMe) + 1

  return (
    <>
      {/* Backdrop */}
      <div
        style={{ position:'fixed', inset:0, zIndex:998, background:'rgba(0,0,0,0.4)', backdropFilter:'blur(2px)',
          opacity: visible ? 1 : 0, transition:'opacity 0.3s ease' }}
        onClick={onClose}
      />

      {/* Panel */}
      <div style={{
        position:'fixed', top:0, right:0, bottom:0,
        width:380, zIndex:999,
        background:'var(--surface)',
        borderLeft:'1px solid var(--border)',
        display:'flex', flexDirection:'column',
        boxShadow:'-8px 0 40px rgba(0,0,0,0.5)',
        transform: visible ? 'translateX(0)' : 'translateX(100%)',
        transition:'transform 0.35s cubic-bezier(0.4,0,0.2,1)',
      }}>

        {/* Header */}
        <div style={S.header}>
          <div>
            <h2 style={S.title}>🏆 Citizens</h2>
            <p style={S.sub}>Community heroes of CivicEye</p>
          </div>
          <button style={S.closeBtn} onClick={onClose}>✕</button>
        </div>

        {/* My Profile Card */}
        <div style={S.profileCard}>
          <div style={S.avatarBig}>{username.slice(0,2).toUpperCase()}</div>
          <div style={{ flex:1 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <p style={{ margin:0, fontWeight:700, fontSize:15 }}>{username}</p>
              <span style={{ fontSize:12 }}>{level.badge}</span>
              {myRank <= 10 && (
                <span style={{ marginLeft:'auto', fontSize:11, fontWeight:700,
                  background:'rgba(24,224,198,0.15)', color:'var(--accent)',
                  border:'1px solid rgba(24,224,198,0.3)', borderRadius:20, padding:'2px 8px' }}>
                  #{myRank} Ranked
                </span>
              )}
            </div>
            <p style={{ margin:'2px 0 6px', fontSize:11, color: TIER_COLOR[level.tier]||'var(--muted)', fontWeight:600 }}>
              {level.tier}
            </p>
            <div style={S.xpRow}>
              <div style={S.xpTrack}>
                <div style={{ height:'100%', width:`${Math.min(pct,100)}%`,
                  background:`linear-gradient(90deg,${TIER_COLOR[level.tier]||'#18E0C6'},${TIER_COLOR[level.tier]||'#18E0C6'}99)`,
                  borderRadius:3, transition:'width 0.6s ease' }} />
              </div>
              <span style={{ fontSize:11, fontWeight:700, color:'var(--accent)', flexShrink:0 }}>{xp} XP</span>
            </div>
            {level.next && (
              <p style={{ margin:'3px 0 0', fontSize:10, color:'var(--muted)' }}>
                {xpToNext} XP to {level.next}
              </p>
            )}
          </div>
        </div>

        {/* Stats row */}
        <div style={S.statsRow}>
          {[
            { label:'Reports',     value: reportCount },
            { label:'XP Earned',   value: xp          },
            { label:'Rank',        value: myRank <= 10 ? `#${myRank}` : 'Unranked' },
            { label:'Badges',      value: BADGES.filter(b=>b.check(xp,reportCount)).length + '/' + BADGES.length },
          ].map(({label,value}) => (
            <div key={label} style={S.statBox}>
              <span style={{ fontSize:16, fontWeight:800, color:'var(--accent)' }}>{value}</span>
              <span style={{ fontSize:9, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.06em' }}>{label}</span>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={S.tabs}>
          {[['leaderboard','🏆 Leaderboard'],['badges','🏅 Badges']].map(([id,label]) => (
            <button key={id} onClick={()=>setTab(id)} style={{
              ...S.tab, ...(tab===id ? S.tabActive : {}),
            }}>{label}</button>
          ))}
        </div>

        {/* Content */}
        <div style={S.content}>
          {tab === 'leaderboard' && (
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {combined.map((c, i) => (
                <div key={c.username} style={{
                  ...S.row,
                  ...(c.isMe ? S.rowMe : {}),
                  animation:`fadeUp 0.3s ease ${i*40}ms both`,
                }}>
                  {/* Rank */}
                  <div style={S.rankBadge}>
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (
                      <span style={{ fontSize:12, fontWeight:700, color:'var(--muted)' }}>#{i+1}</span>
                    )}
                  </div>

                  {/* Avatar */}
                  <div style={{
                    ...S.avatarSm,
                    background: c.isMe
                      ? 'linear-gradient(135deg,#18E0C6,#4F8EF7)'
                      : 'linear-gradient(135deg,#4F8EF7,#A78BFA)',
                  }}>
                    {c.username.slice(0,2).toUpperCase()}
                  </div>

                  {/* Name + tier */}
                  <div style={{ flex:1, minWidth:0 }}>
                    <p style={{ margin:0, fontSize:13, fontWeight:c.isMe?700:500, color: c.isMe?'var(--accent)':'var(--text)',
                      overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {c.username} {c.isMe && <span style={{ fontSize:10, color:'var(--accent)' }}>← you</span>}
                    </p>
                    <p style={{ margin:0, fontSize:10, color: TIER_COLOR[c.tier]||'var(--muted)', fontWeight:600 }}>
                      {c.badge} {c.tier}
                    </p>
                  </div>

                  {/* XP + reports */}
                  <div style={{ textAlign:'right', flexShrink:0 }}>
                    <p style={{ margin:0, fontSize:13, fontWeight:700, color: c.isMe?'var(--accent)':'var(--text)' }}>
                      {c.xp.toLocaleString()} XP
                    </p>
                    <p style={{ margin:0, fontSize:10, color:'var(--muted)' }}>
                      {c.reports} reports
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'badges' && (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              <p style={{ fontSize:11, color:'var(--muted)', margin:'0 0 4px' }}>
                {BADGES.filter(b=>b.check(xp,reportCount)).length} of {BADGES.length} badges unlocked
              </p>

              {/* Progress bar for badge completion */}
              <div style={{ height:6, background:'rgba(255,255,255,0.08)', borderRadius:3, overflow:'hidden', marginBottom:4 }}>
                <div style={{
                  height:'100%', borderRadius:3,
                  width:`${BADGES.filter(b=>b.check(xp,reportCount)).length/BADGES.length*100}%`,
                  background:'linear-gradient(90deg,#18E0C6,#4F8EF7)',
                  transition:'width 0.8s ease',
                }} />
              </div>

              {BADGES.map((badge, i) => {
                const unlocked = badge.check(xp, reportCount)
                return (
                  <div key={badge.id} style={{
                    ...S.badgeCard,
                    ...(unlocked ? S.badgeCardUnlocked : {}),
                    borderColor: unlocked ? badge.color+'44' : 'var(--border)',
                    animation:`fadeUp 0.3s ease ${i*60}ms both`,
                  }}>
                    <div style={{
                      ...S.badgeIcon,
                      background: unlocked ? badge.color+'22' : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${unlocked ? badge.color+'44' : 'rgba(255,255,255,0.08)'}`,
                      filter: unlocked ? 'none' : 'grayscale(1) opacity(0.35)',
                    }}>
                      <span style={{ fontSize:24 }}>{badge.icon}</span>
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <p style={{ margin:0, fontSize:13, fontWeight:600, color: unlocked ? 'var(--text)' : 'var(--muted)' }}>
                          {badge.name}
                        </p>
                        {unlocked ? (
                          <span style={{ fontSize:10, fontWeight:700, padding:'1px 7px', borderRadius:20,
                            background:badge.color+'22', color:badge.color, border:`1px solid ${badge.color}44` }}>
                            Unlocked ✓
                          </span>
                        ) : (
                          <span style={{ fontSize:10, color:'var(--muted)', padding:'1px 7px', borderRadius:20,
                            background:'rgba(255,255,255,0.04)', border:'1px solid var(--border)' }}>
                            Locked 🔒
                          </span>
                        )}
                      </div>
                      <p style={{ margin:'3px 0 0', fontSize:11, color:'var(--muted)', lineHeight:1.4 }}>
                        {badge.description}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

const S = {
  header:    { display:'flex', alignItems:'flex-start', justifyContent:'space-between', padding:'20px 20px 14px', borderBottom:'1px solid var(--border)', flexShrink:0 },
  title:     { margin:0, fontSize:18, fontWeight:700 },
  sub:       { margin:'3px 0 0', fontSize:11, color:'var(--muted)' },
  closeBtn:  { background:'rgba(255,255,255,0.06)', border:'1px solid var(--border)', borderRadius:8, color:'var(--muted)', fontSize:13, cursor:'pointer', width:28, height:28, display:'flex', alignItems:'center', justifyContent:'center' },
  profileCard: { display:'flex', gap:12, alignItems:'flex-start', padding:'14px 20px', borderBottom:'1px solid var(--border)', flexShrink:0 },
  avatarBig: { width:44, height:44, background:'linear-gradient(135deg,#18E0C6,#4F8EF7)', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, fontWeight:700, color:'white', flexShrink:0, border:'2px solid rgba(24,224,198,0.3)' },
  xpRow:     { display:'flex', alignItems:'center', gap:8 },
  xpTrack:   { flex:1, height:5, background:'rgba(255,255,255,0.08)', borderRadius:3, overflow:'hidden' },
  statsRow:  { display:'flex', borderBottom:'1px solid var(--border)', flexShrink:0 },
  statBox:   { flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:2, padding:'10px 0', borderRight:'1px solid var(--border)' },
  tabs:      { display:'flex', padding:'10px 20px', gap:8, borderBottom:'1px solid var(--border)', flexShrink:0 },
  tab:       { flex:1, padding:'8px', fontSize:12, fontWeight:600, background:'transparent', border:'1px solid var(--border)', borderRadius:10, color:'var(--muted)', cursor:'pointer', transition:'all 0.15s' },
  tabActive: { background:'rgba(24,224,198,0.1)', borderColor:'rgba(24,224,198,0.35)', color:'var(--accent)' },
  content:   { flex:1, overflowY:'auto', padding:'14px 20px' },
  row:       { display:'flex', alignItems:'center', gap:10, padding:'10px 12px', background:'var(--surface2)', borderRadius:12, border:'1px solid var(--border)', transition:'all 0.15s' },
  rowMe:     { background:'rgba(24,224,198,0.07)', borderColor:'rgba(24,224,198,0.25)', boxShadow:'0 0 16px rgba(24,224,198,0.1)' },
  rankBadge: { width:28, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0 },
  avatarSm:  { width:34, height:34, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color:'white', flexShrink:0 },
  badgeCard: { display:'flex', alignItems:'center', gap:12, padding:'12px 14px', background:'var(--surface2)', borderRadius:14, border:'1px solid', transition:'all 0.2s' },
  badgeCardUnlocked: { background:'rgba(255,255,255,0.04)' },
  badgeIcon: { width:52, height:52, borderRadius:14, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, transition:'all 0.2s' },
}
