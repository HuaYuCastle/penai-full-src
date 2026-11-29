// 立体化学测试：手性楔形 + 双键顺反
//
// 这两项都属于"画错比不画更糟"的范畴：楔形画反等于把 R 标成 S，
// 顺反画成同一个样子则会让"顺-2-丁烯"和"反-2-丁烯"的答案图完全一样。
// 因此断言分两类：几何必须真的不同（不是只多了一个标记），以及已知构型的 R/S 必须对。
//
// 用法：node penai/tools/tests/stereo_test.mjs
import { buildPrimitives, inspectSmiles } from '../../src/utils/mol.js'

let bad = 0
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL  ' + m) } }
const BS = String.fromCharCode(92)

function geoOf(smi) {
  const geo = buildPrimitives(smi, { color: '#eef2fa' })
  if (!geo) throw new Error('buildPrimitives 失败：' + smi)
  return geo
}

// 双键两侧各取一个取代基，返回它们相对双键轴的有符号侧号
function sideSigns(geo) {
  const g = geo.graph
  const bi = g.bonds.findIndex((b) => b.order === 2 && !b.closure)
  if (bi < 0) return null
  const b = g.bonds[bi]
  const pa = g.pos[b.a]
  const pb = g.pos[b.b]
  let ux = pb.x - pa.x
  let uy = pb.y - pa.y
  const l = Math.hypot(ux, uy) || 1
  ux /= l
  uy /= l
  const pick = (end, other) => {
    for (const nb of g.atoms[end].nbr) {
      if (nb.to === other) continue
      const p = g.pos[nb.to]
      const o = end === b.a ? pa : pb
      return ux * (p.y - o.y) - uy * (p.x - o.x)
    }
    return null
  }
  return [pick(b.a, b.b), pick(b.b, b.a)]
}

const wedgeCount = (geo) => geo.prims.filter((p) => p.t === 'w' || p.t === 'ml').length
const wedgeType = (geo) => {
  const p = geo.prims.find((x) => x.t === 'w' || x.t === 'ml')
  return p ? p.t : ''
}

// ---------- 1. 顺反：几何必须真的分得开 ----------
const trans = geoOf('C/C=C/C')
const cis = geoOf('C/C=C' + BS + 'C')
const st = sideSigns(trans)
const sc = sideSigns(cis)
ok(st && Math.sign(st[0]) !== Math.sign(st[1]), '反-2-丁烯：两个甲基应在双键异侧，实得 ' + JSON.stringify(st))
ok(sc && Math.sign(sc[0]) === Math.sign(sc[1]), '顺-2-丁烯：两个甲基应在双键同侧，实得 ' + JSON.stringify(sc))
ok(trans.graph.ez.length === 1 && trans.graph.ez[0].cis === false && trans.graph.ez[0].ok,
  '反-2-丁烯的 E/Z 记录应为反式且已达成')
ok(cis.graph.ez.length === 1 && cis.graph.ez[0].cis === true && cis.graph.ez[0].ok,
  '顺-2-丁烯的 E/Z 记录应为顺式且已达成')

// 无标注时不该凭空造顺反
const plain = geoOf('CC=CC')
ok(plain.graph.ez.length === 0, '未写 / 与 \\ 时不应推断顺反')
ok(plain.atoms === 4, '未标注样本仍应正常布局，实得 ' + plain.atoms + ' 个重原子')

// 顺反两版必须产生不同的图，而不只是内部标记不同
const t2 = geoOf('Cl/C=C/Cl')
const c2 = geoOf('Cl/C=C' + BS + 'Cl')
const s2t = sideSigns(t2)
const s2c = sideSigns(c2)
ok(s2t && Math.sign(s2t[0]) !== Math.sign(s2t[1]), '反-1,2-二氯乙烯应为异侧')
ok(s2c && Math.sign(s2c[0]) === Math.sign(s2c[1]), '顺-1,2-二氯乙烯应为同侧')

// 环内双键：形状由闭环约束，不翻转，也不应报错
const ring = geoOf('C1=CCCCC1')
ok(ring.graph.ez.length === 0, '环内双键不做顺反翻转')
ok(ring.atoms === 6, '环己烯仍应有 6 个重原子')

// ---------- 2. 手性楔形：已知构型的 R/S 必须对 ----------
const known = [
  ['C[C@@H](C(=O)O)N', 'S', '(S)-丙氨酸'],
  ['C[C@H](C(=O)O)N', 'R', '(R)-丙氨酸'],
  ['C[C@H](O)C(=O)O', 'S', '(S)-乳酸'],
  ['C[C@@H](O)C(=O)O', 'R', '(R)-乳酸'],
]
for (const [smi, want, name] of known) {
  const geo = geoOf(smi)
  const ch = geo.stereo.chiral
  ok(ch.length === 1 && ch[0].rs === want, name + ' 的 R/S 应为 ' + want + '，实得 ' + JSON.stringify(ch))
  ok(wedgeCount(geo) === 1, name + ' 应恰好有一根楔形键，实得 ' + wedgeCount(geo))
}

// 一对对映体必须画成相反的楔形（一个实心三角、一个虚线）
const sLac = geoOf('C[C@H](O)C(=O)O')
const rLac = geoOf('C[C@@H](O)C(=O)O')
ok(wedgeType(sLac) !== wedgeType(rLac),
  '对映体的楔形类型应相反，实得 ' + wedgeType(sLac) + ' / ' + wedgeType(rLac))

// 隐式 H 的手性中心：楔形画到虚拟第四个顶点
ok(sLac.graph.hWedges.length === 1, '(S)-乳酸 的 H 应以虚拟楔形表达')
ok(sLac.graph.hWedges[0].val === 1 || sLac.graph.hWedges[0].val === 2,
  '虚拟楔形应带实/虚标记')

// 楔形必须够宽才看得出"三角"。按字号缩时只有 0.14 键长，196px 图卡里像一根普通键。
const wp = sLac.prims.find((p) => p.t === 'w')
const baseW = wp ? Math.hypot(wp.x1 - wp.x2, wp.y1 - wp.y2) : 0
ok(baseW >= 0.18, '实楔底边应 ≥0.18 键长（可辨认），实得 ' + baseW.toFixed(3))

// 没有手性中心的分子不应出现楔形
const flat = geoOf('CC(=O)O')
ok(wedgeCount(flat) === 0, '乙酸不应出现楔形键')
ok(flat.stereo.chiral.length === 0, '乙酸不应有手性中心')

// ---------- 3. 顺反与楔形可以共存 ----------
const both = geoOf('C/C=C/[C@H](C)O')
ok(both.graph.ez.length === 1, '含手性中心与顺反的分子都应保留 E/Z 记录')
ok(both.stereo.chiral.length === 1, '该分子应识别出 1 个手性中心')

// ---------- 4. inspectSmiles 的键向不应影响既有解析 ----------
const chk = inspectSmiles('C/C=C/C')
ok(chk.ok && chk.graph.bonds.filter((b) => b.dir).length === 2,
  '/ 应记录为两根定向键，实得 ' + (chk.ok ? chk.graph.bonds.filter((b) => b.dir).length : '解析失败'))

console.log(bad === 0 ? 'OK  stereo_test 全部通过' : 'FAIL stereo_test 共 ' + bad + ' 处失败')
process.exit(bad ? 1 : 0)
