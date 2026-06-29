import { useState, useEffect } from 'react'

const LEVELS = [
  { min: 0,   label: 'Recruit',      badge: '👋', color: '#94A3B8' },
  { min: 20,  label: 'Newcomer',     badge: '🌱', color: '#22C55E' },
  { min: 50,  label: 'Reporter',     badge: '🥉', color: '#A16207' },
  { min: 100, label: 'Civic Scout',  badge: '🥈', color: '#6B7280' },
  { min: 200, label: 'Issue Hunter', badge: '🥇', color: '#D97706' },
  { min: 300, label: 'Street Hero',  badge: '⭐', color: '#7C3AED' },
  { min: 500, label: 'City Guardian',badge: '🏆', color: '#00D4AA' },
]

function getLevel(xp) {
  let current = LEVELS[0]
  for (const l of LEVELS) {
    if (xp >= l.min) current = l
    else break
  }
  const idx  = LEVELS.indexOf(current)
  const next = LEVELS[idx + 1] || null
  const pct  = next
    ? Math.round(((xp - current.min) / (next.min - current.min)) * 100)
    : 100
  return { ...current, next, pct, idx }
}

export default function XPWidget({ xp, latestAction }) {
  const [animating, setAnimating] = useState(false)
  const [prevXp, setPrevXp]       = useState(xp)
  const level                     = getLevel(xp)

  useEffect(() => {
    if (xp !== prevXp) {
      setAnimating(true)
      setTimeout(() => setAnimating(false), 1800)
      setPrevXp(xp)
    }
  }, [xp])

  return (
    <div style={styles.widget}>
      {/* Badge + level */}
      <div style={styles.badgeRow}>
        <span style={{ fontSize: 20 }}>{level.badge}</span>
        <div>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: level.color, lineHeight: 1 }}>
            {level.label}
          </p>
          <p style={{ margin: 0, fontSize: 10, color: 'var(--muted)', lineHeight: 1.4 }}>
            Level {level.idx + 1}
          </p>
        </div>
        <div style={styles.xpPill}>
          <span style={{
            fontWeight: 800, fontSize: 13, color: 'var(--teal)',
            transition: 'transform 0.3s',
            display: 'inline-block',
            transform: animating ? 'scale(1.3)' : 'scale(1)',
          }}>
            {xp} XP
          </span>
        </div>
      </div>

      {/* Progress bar to next level */}
      <div style={styles.progressTrack}>
        <div style={{
          ...styles.progressFill,
          width: `${level.pct}%`,
          background: level.color,
        }} />
      </div>
      <p style={styles.progressLabel}>
        {level.next
          ? `${level.next.min - xp} XP to ${level.next.label} ${level.next.badge}`
          : '🏆 Max level reached!'}
      </p>

      {/* XP gain flash */}
      {animating && latestAction && (
        <div style={styles.xpFlash}>
          {latestAction}
        </div>
      )}
    </div>
  )
}

const styles = {
  widget: {
    display: 'flex', flexDirection: 'column', gap: 6,
    padding: '10px 14px',
    background: 'rgba(0,212,170,0.06)',
    border: '1px solid rgba(0,212,170,0.2)',
    borderRadius: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  badgeRow: { display: 'flex', alignItems: 'center', gap: 8 },
  xpPill: {
    marginLeft: 'auto',
    background: 'rgba(0,212,170,0.12)',
    border: '1px solid rgba(0,212,170,0.3)',
    borderRadius: 20, padding: '2px 10px',
  },
  progressTrack: {
    height: 6, background: 'rgba(255,255,255,0.08)',
    borderRadius: 3, overflow: 'hidden',
  },
  progressFill: {
    height: '100%', borderRadius: 3,
    transition: 'width 0.8s ease',
  },
  progressLabel: {
    margin: 0, fontSize: 10, color: 'var(--muted)',
  },
  xpFlash: {
    position: 'absolute', top: 8, right: 8,
    background: 'var(--teal)', color: 'var(--navy)',
    fontWeight: 700, fontSize: 12,
    padding: '3px 10px', borderRadius: 20,
    animation: 'xpPop 1.8s ease forwards',
  },
}
