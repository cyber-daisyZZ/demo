import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const highResDir = path.join(rootDir, 'public', 'mock-media')
const lowResDir = path.join(
  highResDir,
  'cdn-cgi',
  'image',
  'width=200,fit=contain,quality=15'
)

fs.mkdirSync(highResDir, { recursive: true })
fs.mkdirSync(lowResDir, { recursive: true })

// 24 clean editorial visual artworks (pure visual, zero debug text overlays)
export const MEDIA_PRESETS = [
  { id: 1, w: 900, h: 1600, c1: '#1E1B4B', c2: '#6366F1', accent: '#A5B4FC', shape: 'tower' },
  { id: 2, w: 900, h: 1200, c1: '#0F172A', c2: '#38BDF8', accent: '#F9A8D4', shape: 'peaks' },
  { id: 3, w: 1000, h: 1000, c1: '#4A044E', c2: '#EC4899', accent: '#FDE68A', shape: 'orbit' },
  { id: 4, w: 1200, h: 900, c1: '#9A3412', c2: '#FB923C', accent: '#FEF08A', shape: 'waves' },
  { id: 5, w: 1600, h: 900, c1: '#064E3B', c2: '#10B981', accent: '#A7F3D0', shape: 'horizon' },
  { id: 6, w: 800, h: 1100, c1: '#14532D', c2: '#4ADE80', accent: '#ECFCCB', shape: 'leaves' },
  { id: 7, w: 1080, h: 1350, c1: '#881337', c2: '#F43F5E', accent: '#FECDD3', shape: 'arch' },
  { id: 8, w: 1200, h: 800, c1: '#0C4A6E', c2: '#0EA5E9', accent: '#E0F2FE', shape: 'peaks' },
  { id: 9, w: 720, h: 1280, c1: '#172554', c2: '#3B82F6', accent: '#C4B5FD', shape: 'tower' },
  { id: 10, w: 960, h: 1080, c1: '#78350F', c2: '#F59E0B', accent: '#FEF3C7', shape: 'orbit' },
  { id: 11, w: 1300, h: 920, c1: '#115E59', c2: '#2DD4BF', accent: '#FECDD3', shape: 'waves' },
  { id: 12, w: 840, h: 1120, c1: '#312E81', c2: '#8B5CF6', accent: '#F5D0FE', shape: 'arch' },
  { id: 13, w: 1100, h: 1100, c1: '#27272A', c2: '#71717A', accent: '#FDE047', shape: 'horizon' },
  { id: 14, w: 900, h: 1450, c1: '#701A75', c2: '#E879F9', accent: '#FAE8FF', shape: 'leaves' },
  { id: 15, w: 1500, h: 850, c1: '#1E293B', c2: '#64748B', accent: '#BAE6FD', shape: 'horizon' },
  { id: 16, w: 900, h: 1000, c1: '#365314', c2: '#84CC16', accent: '#ECFCCB', shape: 'orbit' },
  { id: 17, w: 1080, h: 1440, c1: '#1E3A8A', c2: '#60A5FA', accent: '#DBEAFE', shape: 'waves' },
  { id: 18, w: 1200, h: 1050, c1: '#991B1B', c2: '#F87171', accent: '#FFEDD5', shape: 'arch' },
  { id: 19, w: 820, h: 1230, c1: '#134E4A', c2: '#14B8A6', accent: '#CCFBF1', shape: 'peaks' },
  { id: 20, w: 1400, h: 980, c1: '#7C2D12', c2: '#EA580C', accent: '#FEF3C7', shape: 'tower' },
  { id: 21, w: 950, h: 1180, c1: '#4C1D95', c2: '#A78BFA', accent: '#EDE9FE', shape: 'leaves' },
  { id: 22, w: 1150, h: 860, c1: '#164E63', c2: '#22D3EE', accent: '#CFFAFE', shape: 'peaks' },
  { id: 23, w: 880, h: 1320, c1: '#292524', c2: '#A8A29E', accent: '#FDBA74', shape: 'arch' },
  { id: 24, w: 1000, h: 920, c1: '#581C87', c2: '#C084FC', accent: '#A5F3FC', shape: 'orbit' },
]

function renderArtworkShapes(shape, w, h, accent) {
  const cx = w / 2
  const cy = h * 0.46
  const r = Math.min(w, h) * 0.28

  switch (shape) {
    case 'peaks':
      return `
        <circle cx="${w * 0.72}" cy="${h * 0.26}" r="${r * 0.56}" fill="${accent}" opacity="0.88" />
        <polygon points="0,${h} ${w * 0.36},${h * 0.48} ${w * 0.72},${h}" fill="#000000" opacity="0.22" />
        <polygon points="${w * 0.26},${h} ${w * 0.68},${h * 0.38} ${w},${h}" fill="#ffffff" opacity="0.18" />
      `
    case 'orbit':
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}" opacity="0.9" />
        <ellipse cx="${cx}" cy="${cy}" rx="${r * 1.55}" ry="${r * 0.44}" fill="none" stroke="#ffffff" stroke-width="${Math.max(4, w * 0.008)}" opacity="0.55" transform="rotate(-18 ${cx} ${cy})" />
        <circle cx="${cx + r * 1.18}" cy="${cy - r * 0.34}" r="${r * 0.16}" fill="#ffffff" opacity="0.92" />
      `
    case 'waves':
      return `
        <circle cx="${w * 0.28}" cy="${h * 0.26}" r="${r * 0.52}" fill="${accent}" opacity="0.88" />
        <path d="M 0 ${h * 0.58} Q ${w * 0.25} ${h * 0.44} ${w * 0.5} ${h * 0.58} T ${w} ${h * 0.54} L ${w} ${h} L 0 ${h} Z" fill="#ffffff" opacity="0.18" />
        <path d="M 0 ${h * 0.72} Q ${w * 0.3} ${h * 0.6} ${w * 0.6} ${h * 0.72} T ${w} ${h * 0.68} L ${w} ${h} L 0 ${h} Z" fill="#000000" opacity="0.20" />
      `
    case 'horizon':
      return `
        <circle cx="${cx}" cy="${h * 0.56}" r="${r * 0.95}" fill="${accent}" opacity="0.85" />
        <rect x="0" y="${h * 0.56}" width="${w}" height="${h * 0.44}" fill="#000000" opacity="0.26" />
        <line x1="${w * 0.18}" y1="${h * 0.68}" x2="${w * 0.82}" y2="${h * 0.68}" stroke="#ffffff" stroke-width="${Math.max(4, h * 0.006)}" stroke-linecap="round" opacity="0.45" />
        <line x1="${w * 0.28}" y1="${h * 0.78}" x2="${w * 0.72}" y2="${h * 0.78}" stroke="#ffffff" stroke-width="${Math.max(3, h * 0.005)}" stroke-linecap="round" opacity="0.3" />
      `
    case 'arch':
      return `
        <path d="M ${cx - r * 1.05} ${h} L ${cx - r * 1.05} ${cy} A ${r * 1.05} ${r * 1.05} 0 0 1 ${cx + r * 1.05} ${cy} L ${cx + r * 1.05} ${h} Z" fill="#ffffff" opacity="0.18" />
        <circle cx="${cx}" cy="${cy - r * 0.12}" r="${r * 0.48}" fill="${accent}" opacity="0.9" />
      `
    case 'leaves':
      return `
        <ellipse cx="${cx - r * 0.42}" cy="${cy}" rx="${r * 0.46}" ry="${r * 1.08}" fill="${accent}" opacity="0.42" transform="rotate(-24 ${cx} ${cy})" />
        <ellipse cx="${cx + r * 0.42}" cy="${cy + r * 0.12}" rx="${r * 0.46}" ry="${r * 1.08}" fill="#ffffff" opacity="0.22" transform="rotate(24 ${cx} ${cy})" />
        <circle cx="${cx}" cy="${cy - r * 0.3}" r="${r * 0.26}" fill="${accent}" opacity="0.92" />
      `
    default: // tower
      return `
        <rect x="${w * 0.16}" y="${h * 0.36}" width="${w * 0.18}" height="${h * 0.64}" rx="18" fill="#000000" opacity="0.22" />
        <rect x="${w * 0.41}" y="${h * 0.22}" width="${w * 0.22}" height="${h * 0.78}" rx="20" fill="#ffffff" opacity="0.2" />
        <rect x="${w * 0.69}" y="${h * 0.42}" width="${w * 0.15}" height="${h * 0.58}" rx="16" fill="${accent}" opacity="0.35" />
        <circle cx="${w * 0.52}" cy="${h * 0.14}" r="${r * 0.26}" fill="${accent}" opacity="0.94" />
      `
  }
}

for (const preset of MEDIA_PRESETS) {
  const filename = `photo-${String(preset.id).padStart(2, '0')}.svg`

  const highSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${preset.w} ${preset.h}" width="${preset.w}" height="${preset.h}">
  <defs>
    <linearGradient id="bg-${preset.id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${preset.c1}" />
      <stop offset="100%" stop-color="${preset.c2}" />
    </linearGradient>
    <radialGradient id="glow-${preset.id}" cx="30%" cy="25%" r="65%">
      <stop offset="0%" stop-color="${preset.accent}" stop-opacity="0.28" />
      <stop offset="100%" stop-color="${preset.c1}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="${preset.w}" height="${preset.h}" fill="url(#bg-${preset.id})" />
  <rect width="${preset.w}" height="${preset.h}" fill="url(#glow-${preset.id})" />
  ${renderArtworkShapes(preset.shape, preset.w, preset.h, preset.accent)}
</svg>`

  const lowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 ${Math.round((200 * preset.h) / preset.w)}" width="200" height="${Math.round((200 * preset.h) / preset.w)}">
  <defs>
    <linearGradient id="lq-${preset.id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${preset.c1}" />
      <stop offset="100%" stop-color="${preset.c2}" />
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#lq-${preset.id})" />
</svg>`

  fs.writeFileSync(path.join(highResDir, filename), highSvg, 'utf8')
  fs.writeFileSync(path.join(lowResDir, filename), lowSvg, 'utf8')
}

console.log(`Generated ${MEDIA_PRESETS.length} clean artwork SVG pairs`)
