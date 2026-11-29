import { parseEquationLine, parseCounts } from '../src/utils/balance.js'

function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t } return a }
function fr(n, d) { if (!d) return null; if (d < 0) { n = -n; d = -d } var g = gcd(n, d) || 1; return [n / g, d / g] }
function fSub(a, b) { return fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]) }
function fMul(a, b) { return fr(a[0] * b[0], a[1] * b[1]) }
function fDiv(a, b) { return fr(a[0] * b[1], a[1] * b[0]) }

var eq = parseEquationLine('CH₄ + O₂ → CO₂ + H₂O')
var subs = { left: eq.left, right: eq.right }
var all = eq.left.concat(eq.right)
var counts = []
var elements = []
for (var i = 0; i < all.length; i++) {
  var c = parseCounts(all[i])
  counts.push(c)
  for (var k in c) if (elements.indexOf(k) < 0) elements.push(k)
}
console.log('elements:', elements)
console.log('counts:', JSON.stringify(counts))

var m = elements.length
var n = all.length
var rows = []
for (var i2 = 0; i2 < m; i2++) {
  var row = []
  for (var j = 0; j < n; j++) {
    var cc = counts[j][elements[i2]] || 0
    row.push(fr(j < subs.left.length ? cc : -cc, 1))
  }
  rows.push(row)
}
console.log('初始矩阵:', JSON.stringify(rows))

var pivots = []
var r = 0
for (var col = 0; col < n && r < rows.length; col++) {
  var pr = -1
  for (var rr = r; rr < rows.length; rr++) {
    if (rows[rr][col][0] !== 0) { pr = rr; break }
  }
  if (pr < 0) continue
  var tmp = rows[r]; rows[r] = rows[pr]; rows[pr] = tmp
  var pv = rows[r][col]
  for (var c1 = 0; c1 < n; c1++) rows[r][c1] = fDiv(rows[r][c1], pv)
  for (var r2 = 0; r2 < rows.length; r2++) {
    if (r2 === r) continue
    var f = rows[r2][col]
    if (f[0] === 0) continue
    for (var c2 = 0; c2 < n; c2++) rows[r2][c2] = fSub(rows[r2][c2], fMul(f, rows[r][c2]))
  }
  pivots.push(col)
  r++
  console.log('col', col, 'RREF 后:', JSON.stringify(rows), 'pivots:', pivots)
}
var free = []
for (var fc = 0; fc < n; fc++) if (pivots.indexOf(fc) < 0) free.push(fc)
console.log('free:', free)
var fv = free[0]
var sol = []
for (var s0 = 0; s0 < n; s0++) sol.push(fr(0, 1))
sol[fv] = fr(1, 1)
for (var p = 0; p < pivots.length; p++) sol[pivots[p]] = fMul(fr(-1, 1), rows[p][fv])
console.log('sol:', JSON.stringify(sol))
var lcm = 1
for (var s1 = 0; s1 < n; s1++) { var d = sol[s1][1]; lcm = lcm / gcd(lcm, d) * d }
var ints = []
var g = 0
for (var s2 = 0; s2 < n; s2++) { var v = sol[s2][0] * (lcm / sol[s2][1]); ints.push(v); g = gcd(g, Math.abs(v)) }
for (var s3 = 0; s3 < n; s3++) ints[s3] = ints[s3] / g
console.log('ints:', JSON.stringify(ints))