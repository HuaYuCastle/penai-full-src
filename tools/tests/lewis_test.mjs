// 电子式（Lewis 结构）测试
//
// 这条链路的失败模式有两种：算错孤对电子（画出来的点数是错的，但看起来很像真的），
// 以及把不该画的画出来（芳香环、大分子）。所以用例一半是"点数必须对"，一半是"必须拒画"。
//
// 用法：node penai/tools/tests/lewis_test.mjs
import { lewisInfo, lewisReason, lewisPositions } from '../../src/utils/lewis.js'

let bad = 0
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL  ' + m) } }

function svgOf(info) {
  return Buffer.from(info.uri.split(',')[1], 'base64').toString('utf8')
}
const dots = (info) => (svgOf(info).match(/<circle/g) || []).length

// [SMILES, 期望分子式, 期望电荷, 期望圆点数]
const cases = [
  ['O', 'H2O', 0, 8],
  ['C', 'CH4', 0, 8],
  ['N', 'H3N', 0, 0],       // 占位，下面单独算
  ['O=C=O', 'CO2', 0, 16],
  ['N#N', 'N2', 0, 10],
  ['Cl', 'HCl', 0, 8],
  ['OO', 'H2O2', 0, 14],
  ['[NH4+]', 'H4N', 1, 8],
  ['[OH-]', 'HO', -1, 8],
  ['[Na+].[Cl-]', 'ClNa', 0, 8]
]

for (const [smi, wantF, wantQ, wantDots] of cases) {
  const info = lewisInfo(smi, '#eef2fa', 300, 100)
  if (!info) { ok(false, smi + ' 应能渲染，实际 null（' + lewisReason(smi) + '）'); continue }
  ok(info.formula === wantF, smi + ' 分子式应为 ' + wantF + '，实际 ' + info.formula)
  ok(info.charge === wantQ, smi + ' 电荷应为 ' + wantQ + '，实际 ' + info.charge)
  if (wantDots) ok(dots(info) === wantDots, smi + ' 圆点数应为 ' + wantDots + '，实际 ' + dots(info))
  const svg = svgOf(info)
  ok(svg.indexOf('<text') < 0, smi + ' SVG 不得使用 <text>（设备不支持，文字走字形路径）')
  ok(svg.indexOf('<path') >= 0, smi + ' 应当用字形路径画出元素符号')
}

// 氨气单独算：3 个 N-H 键（6 点）+ 1 对孤对（2 点）
const nh3 = lewisInfo('N', '#eef2fa', 300, 100)
ok(nh3 && dots(nh3) === 8, 'NH3 圆点数应为 8，实际 ' + (nh3 ? dots(nh3) : 'null'))

// ---- 教材高频分子回归（v1.16：这批都是高中电子式题的常客，改渲染层时不得退化） ----
const textbook = [
  ['[Na+].[Na+].[O-][O-]', 'Na2O2', 0, 14],   // 过氧化钠：O-O 共用 1 对，各 3 对孤对
  ['[Na+].[OH-]', 'HNaO', 0, 8],              // 氢氧化钠
  ['[Mg+2].[Cl-].[Cl-]', 'Cl2Mg', 0, 16],     // 氯化镁
  ['OCl', 'HClO', 0, 14],                     // 次氯酸
  ['[O-]Cl', 'ClO', -1, 14],                  // 次氯酸根
  ['NC(=O)N', 'CH4N2O', 0, 24],               // 尿素
  ['Br', 'HBr', 0, 8],
  ['I', 'HI', 0, 8]
]
for (const [smi, wantF, wantQ, wantDots] of textbook) {
  const info = lewisInfo(smi, '#eef2fa', 300, 100)
  if (!info) { ok(false, smi + ' 教材分子应能渲染，实际 null（' + lewisReason(smi) + '）'); continue }
  ok(info.formula === wantF, smi + ' 分子式应为 ' + wantF + '，实际 ' + info.formula)
  ok(info.charge === wantQ, smi + ' 电荷应为 ' + wantQ + '，实际 ' + info.charge)
  ok(dots(info) === wantDots, smi + ' 圆点数应为 ' + wantDots + '，实际 ' + dots(info))
}

// ---- 必须拒画的 ----
const reject = [
  ['c1ccccc1', '苯（芳香环电子离域）'],
  ['C1CCCCC1', '环己烷（环状）'],
  ['CCCCCCCC', '辛烷（重原子超过 6）']
]
for (const [smi, note] of reject) {
  ok(lewisInfo(smi, '#eef2fa', 300, 100) === null, note + ' 必须拒画')
  ok(lewisReason(smi).length > 0, note + ' 拒画必须给出可读原因')
}

// 价态异常：五价碳
ok(lewisInfo('C(C)(C)(C)(C)C', '#eef2fa', 300, 100) === null, '五价碳不画电子式')

// ---- 几何：教科书网格布局（v1.17.1，客户投诉 H2O2 电子式"乱七八糟不整齐"） ----
// 网格布局：重原子主链水平 y=0，H/支链在 90° 方向槽上；任意两原子不重叠。
function atomsOf(smi) {
  const ps = lewisPositions(smi)
  if (!ps) return null
  return ps[0]
}
function ysOf(arr) { return arr.map(a => a.y) }
function minDist(arr) {
  let m = 1e9
  for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
    const d = Math.hypot(arr[i].x - arr[j].x, arr[i].y - arr[j].y)
    if (d < m) m = d
  }
  return m
}

{
  const a = atomsOf('OO')
  ok(a && a.length === 4, 'H2O2 应有 4 个原子')
  if (a) {
    ok(ysOf(a).every(y => Math.abs(y) < 1e-9), 'H2O2 四个原子应同一水平线（H-O-O-H 一字排开），实得 y=' + ysOf(a).join(','))
    const byX = a.slice().sort((u, v) => u.x - v.x)
    ok(byX[0].sym === 'H' && byX[1].sym === 'O' && byX[2].sym === 'O' && byX[3].sym === 'H', 'H2O2 从左到右应为 H-O-O-H，实得 ' + byX.map(v => v.sym).join(''))
  }
}
{
  const a = atomsOf('O')
  ok(a && ysOf(a).every(y => Math.abs(y) < 1e-9), 'H2O 三个原子应同一水平线（H-O-H），实得 ' + (a && ysOf(a).join(',')))
}
{
  const a = atomsOf('O=C=O')
  ok(a && ysOf(a).every(y => Math.abs(y) < 1e-9), 'CO2 三个原子应同一水平线')
}
{
  const a = atomsOf('CCO')
  ok(a && a.length === 9, '乙醇应展开成 9 个原子')
  if (a) {
    // 主链 H-C-C-O-H 五原子同线
    const line = a.filter(v => Math.abs(v.y) < 1e-9)
    ok(line.length === 5, '乙醇主链应 5 原子同线（H-C-C-O-H），实得 ' + line.length)
    ok(minDist(a) > 1.29, '乙醇任意两原子不重叠（≥LEN），实得 ' + minDist(a).toFixed(3))
  }
}
{
  const a = atomsOf('CC(=O)O')
  if (a) {
    // 羧基 C=O 应竖直朝上：双键 O 与羧基 C 同 x、y 更小
    const carbonyl = a.find(v => v.sym === 'O' && v.y < -0.1)
    const carboxylC = a.find(v => v.sym === 'C' && Math.abs(v.y) < 1e-9 && a.some(w => w.sym === 'O' && w !== carbonyl && Math.abs(w.y) < 1e-9 && Math.abs(w.x - v.x) < 1e-9 && Math.abs(w.x - v.x) < 1e-9 && w.x < v.x))
    ok(!!carbonyl, '乙酸应有一个竖直朝上的羰基 O')
    if (carbonyl && carboxylC) ok(Math.abs(carbonyl.x - carboxylC.x) < 1e-9, '羰基 O 应正对羧基 C 的正上方')
    ok(minDist(a) > 1.29, '乙酸任意两原子不重叠，实得 ' + minDist(a).toFixed(3))
  }
}
{
  // 全语料无重叠（含支链：异丙醇的分支 O 的 H 与链端 C 的上 H 曾抢同一格，minDist=0）
  const all = ['OO', 'O', 'N', 'C', 'O=C=O', 'CCO', 'CC(=O)O', '[NH4+]', '[OH-]', '[Na+].[Na+].[O-][O-]', 'OCl', 'NC(=O)N', 'N#N', 'Cl', 'Br', 'I', '[O-][O-]',
    'CC(O)C', 'CC(C)O', 'COC', 'COC(C)O', 'NCC(=O)O', 'CC=CC', 'C=C', 'C#C', 'CC#CC', 'OCCO', 'CC(=O)OC', 'CCC']
  let worst = 1e9
  for (const smi of all) {
    const ps = lewisPositions(smi)
    if (!ps) continue
    for (const comp of ps) {
      const d = minDist(comp)
      if (d < worst) worst = d
    }
  }
  ok(worst > 1.29, '全部电子式语料原子间距 ≥LEN（无重叠），最差 ' + worst.toFixed(3))
}

{
  // 支链分子：异丙醇。主链 H-C-C-C 水平，-OH 的 H 不得与链端 C 的上 H 同格
  const a = atomsOf('CC(O)C')
  ok(a && a.length === 12, '异丙醇应展开成 12 个原子')
  if (a) {
    const seen = {}
    let collided = false
    for (const v of a) {
      const k = v.x.toFixed(1) + ':' + v.y.toFixed(1)
      if (seen[k]) collided = true
      seen[k] = 1
    }
    ok(!collided, '异丙醇不得有两原子落进同一格')
    ok(minDist(a) > 1.29, '异丙醇原子间距 ≥LEN，实得 ' + minDist(a).toFixed(3))
    // 全部落在 90° 网格上：任意两原子的连线要么水平/垂直，要么是格子对角
    const base = a[0]
    let offGrid = false
    for (const v of a) {
      const dx = Math.abs(v.x - 0), dy = Math.abs(v.y - 0)
      const rx = Math.round(dx / 1.3 * 10) / 10, ry = Math.round(dy / 1.3 * 10) / 10
      const gx = Math.abs(dx / 1.3 - Math.round(dx / 1.3)) > 1e-6
      const gy = Math.abs(dy / 1.3 - Math.round(dy / 1.3)) > 1e-6
      if (gx || gy) offGrid = true
    }
    ok(!offGrid, '异丙醇全部原子落在网格上（无斜线阶梯）')
  }
}

// ---- 尺寸：不能超过卡片 ----
const h2o = lewisInfo('O', '#eef2fa', 300, 100)
ok(h2o && h2o.w <= 300 && h2o.h <= 100, 'H2O 图不超过 300x100，实际 ' + (h2o && h2o.w + 'x' + h2o.h))

console.log(bad === 0 ? 'OK  lewis_test 全部通过' : 'FAIL lewis_test 共 ' + bad + ' 处失败')
process.exit(bad ? 1 : 0)
