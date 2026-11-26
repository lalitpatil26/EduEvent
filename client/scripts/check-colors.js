import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const srcDir = path.resolve(__dirname, '../src')

// Patterns strictly forbidden in client/src components (raw dark-theme classes or non-variable opacity)
const forbiddenPatterns = [
  { pattern: /\btext-silver(?:\/\d+)?\b/g, name: 'text-silver / text-silver/NN (use text-secondary or text-muted)' },
  { pattern: /\bbg-charcoal(?:-card|-hover)?\b/g, name: 'bg-charcoal* (use bg-[var(--bg-card)] or bg-[var(--bg-card-hover)])' },
  { pattern: /\bborder-silver(?:\/\d+)?\b/g, name: 'border-silver (use border-[var(--border)])' },
  { pattern: /\bborder-white\/\d+\b/g, name: 'border-white/NN (use border-[var(--border)])' },
  { pattern: /#F2F2F2/gi, name: 'raw hex #F2F2F2 (use var(--text-primary))' },
  { pattern: /#C0C0C0/gi, name: 'raw hex #C0C0C0 (use var(--text-secondary))' },
]

// Allowlist exceptions (e.g. intentionally dark camera viewfinder or code comments)
const fileExceptions = ['glass.css']

let totalViolations = 0

function scanDirectory(dir) {
  const files = fs.readdirSync(dir)
  for (const file of files) {
    const fullPath = path.join(dir, file)
    const stat = fs.statSync(fullPath)
    if (stat.isDirectory()) {
      scanDirectory(fullPath)
    } else if (/\.(jsx?|tsx?)$/.test(file) && !fileExceptions.includes(file)) {
      const content = fs.readFileSync(fullPath, 'utf8')
      const lines = content.split('\n')

      lines.forEach((line, index) => {
        // Skip comment lines
        if (line.trim().startsWith('//') || line.trim().startsWith('/*')) return

        for (const { pattern, name } of forbiddenPatterns) {
          if (pattern.test(line)) {
            console.error(`❌ [${file}:${index + 1}] Forbidden: ${name}`)
            console.error(`   Line: ${line.trim()}`)
            totalViolations++
          }
        }
      })
    }
  }
}

console.log('🔍 Running Color & Token Regression Check on client/src...')
scanDirectory(srcDir)

if (totalViolations > 0) {
  console.error(`\n💥 Found ${totalViolations} color token violations. Please fix them to use semantic tokens.`)
  process.exit(1)
} else {
  console.log('\n✅ 0 color violations found. All components strictly adhere to semantic theme tokens!\n')
  process.exit(0)
}

