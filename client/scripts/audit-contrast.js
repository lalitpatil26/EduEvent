// WCAG 2.1 AA Contrast Ratio and Token Verification Engine
const themes = {
  light: {
    bgPage: '#FAF7F2',
    bgCard: '#FFFFFF',
    bgCardHover: '#F5F0E8',
    bgSubtle: '#F1EDE4',
    textPrimary: '#2A2A2A',
    textSecondary: '#5C574E',
    textMuted: '#726C62',
    accent: '#E10600',
    onAccent: '#FFFFFF',
    border: '#E2DCCF',
  },
  dark: {
    bgPage: '#1E1E1E',
    bgCard: '#2A2A2A',
    bgCardHover: '#333333',
    bgSubtle: '#333333',
    textPrimary: '#F2F2F2',
    textSecondary: '#C0C0C0',
    textMuted: '#9A9A9A',
    accent: '#E10600',
    onAccent: '#FFFFFF',
    border: 'rgba(192,192,192,0.18)',
  }
}

// Convert hex to relative luminance
function getLuminance(hex) {
  let c = hex.replace('#', '')
  if (c.length === 3) c = c.split('').map(x => x + x).join('')
  const rgb = [
    parseInt(c.substr(0, 2), 16) / 255,
    parseInt(c.substr(2, 2), 16) / 255,
    parseInt(c.substr(4, 2), 16) / 255,
  ].map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))

  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

function getContrast(hex1, hex2) {
  const l1 = getLuminance(hex1)
  const l2 = getLuminance(hex2)
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  return Math.round(ratio * 100) / 100
}

console.log('════════════════════════════════════════════════════════════════════════')
console.log('        WCAG 2.1 AA COLOR CONTRAST AUDIT (MIN 4.5:1 FOR NORMAL TEXT)     ')
console.log('════════════════════════════════════════════════════════════════════════\n')

const pairsToAudit = [
  // Light Mode Surfaces
  { mode: 'Light', surface: 'Page (#FAF7F2)', fg: 'textPrimary (#2A2A2A)', bgHex: themes.light.bgPage, fgHex: themes.light.textPrimary },
  { mode: 'Light', surface: 'Page (#FAF7F2)', fg: 'textSecondary (#5C574E)', bgHex: themes.light.bgPage, fgHex: themes.light.textSecondary },
  { mode: 'Light', surface: 'Page (#FAF7F2)', fg: 'textMuted (#7A746A)', bgHex: themes.light.bgPage, fgHex: themes.light.textMuted },
  { mode: 'Light', surface: 'White Card (#FFFFFF)', fg: 'textPrimary (#2A2A2A)', bgHex: themes.light.bgCard, fgHex: themes.light.textPrimary },
  { mode: 'Light', surface: 'White Card (#FFFFFF)', fg: 'textSecondary (#5C574E)', bgHex: themes.light.bgCard, fgHex: themes.light.textSecondary },
  { mode: 'Light', surface: 'White Card (#FFFFFF)', fg: 'textMuted (#7A746A)', bgHex: themes.light.bgCard, fgHex: themes.light.textMuted },
  { mode: 'Light', surface: 'Card Hover (#F5F0E8)', fg: 'textPrimary (#2A2A2A)', bgHex: themes.light.bgCardHover, fgHex: themes.light.textPrimary },
  { mode: 'Light', surface: 'Subtle Chip (#F1EDE4)', fg: 'textPrimary (#2A2A2A)', bgHex: themes.light.bgSubtle, fgHex: themes.light.textPrimary },
  { mode: 'Light', surface: 'Red Accent (#E10600)', fg: 'onAccent (#FFFFFF)', bgHex: themes.light.accent, fgHex: themes.light.onAccent, note: 'Buttons/Pills' },

  // Dark Mode Surfaces
  { mode: 'Dark', surface: 'Page (#1E1E1E)', fg: 'textPrimary (#F2F2F2)', bgHex: themes.dark.bgPage, fgHex: themes.dark.textPrimary },
  { mode: 'Dark', surface: 'Page (#1E1E1E)', fg: 'textSecondary (#C0C0C0)', bgHex: themes.dark.bgPage, fgHex: themes.dark.textSecondary },
  { mode: 'Dark', surface: 'Card (#2A2A2A)', fg: 'textPrimary (#F2F2F2)', bgHex: themes.dark.bgCard, fgHex: themes.dark.textPrimary },
  { mode: 'Dark', surface: 'Card (#2A2A2A)', fg: 'textSecondary (#C0C0C0)', bgHex: themes.dark.bgCard, fgHex: themes.dark.textSecondary },
  { mode: 'Dark', surface: 'Card (#2A2A2A)', fg: 'textMuted (#9A9A9A)', bgHex: themes.dark.bgCard, fgHex: themes.dark.textMuted },
  { mode: 'Dark', surface: 'Red Accent (#E10600)', fg: 'onAccent (#FFFFFF)', bgHex: themes.dark.accent, fgHex: themes.dark.onAccent, note: 'Buttons/Pills' },
]

let passed = true
pairsToAudit.forEach(pair => {
  const ratio = getContrast(pair.bgHex, pair.fgHex)
  const meetsMin = ratio >= 4.5
  const status = meetsMin ? '✅ PASS' : '❌ FAIL'
  if (!meetsMin) passed = false
  console.log(`${status} [${pair.mode}] ${pair.fg} on ${pair.surface} -> Ratio: ${ratio}:1 ${ratio >= 7.0 ? '(AAA)' : ratio >= 4.5 ? '(AA)' : ''}`)
})

console.log('\n════════════════════════════════════════════════════════════════════════')
if (passed) {
  console.log('✅ ALL THEME TEXT COLOR COMBINATIONS MEET OR EXCEED WCAG 2.1 AA (4.5:1)!')
} else {
  console.log('❌ SOME COMBINATIONS FAILED CONTRAST CHECKS.')
  process.exit(1)
}
console.log('════════════════════════════════════════════════════════════════════════\n')
