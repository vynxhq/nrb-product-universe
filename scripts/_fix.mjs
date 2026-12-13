// throwaway: two empty cells shown to visitors
import { readFileSync, writeFileSync } from 'node:fs'
const edit = (file, pairs) => {
  let t = readFileSync(file, 'utf8')
  const crlf = t.includes('\r\n')
  t = t.replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) {
    if (!t.includes(a)) throw new Error(file + ' missing: ' + a.slice(0, 70))
    t = t.replace(a, () => b)
  }
  writeFileSync(file, crlf ? t.replace(/\n/g, '\r\n') : t)
}
edit('src/pages/ReferencePage.tsx', [[`            {rows.map((t) => (`, `            {/* a key that is neither a thread nor a series (a ferrule type) has no line in a thread chart */}
            {rows
              .filter((t) => t.tpi || t.series)
              .map((t) => (`]])
edit('src/pages/FamilyPage.tsx', [
  [
    `v={sizes.length ? sizes.map((s) => inchTextOfDash(s)).join(' · ') : endSizes.map((s) => \`\${inchTextOfDash(Math.round(Number(s) * 16))}\`).join(' · ')}`,
    `v={sizes.length ? sizes.map((s) => inchTextOfDash(s)).join(' · ') : endSizes.length ? endSizes.map((s) => \`\${inchTextOfDash(Math.round(Number(s) * 16))}\`).join(' · ') : unique(list.map((p) => p.size)).join(' · ')}`,
  ],
])
console.log('ok')
