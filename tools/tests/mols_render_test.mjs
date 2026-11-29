// 结构式渲染共用层回归：SMILES 提取、大分子单列放大、历史页清洗
// 用法：node tools/tests/mols_render_test.mjs
//
// 背景（用户实拍报障 2026-11-20）：
//   1) 复杂有机物（阿莫西林克拉维酸钾）结构图显示很小 —— 旧策略两列 300x108
//      把 25 原子的阿莫西林压到 4.5px 标签字高
//   2) 历史对话里结构简式直接显示成 SMILES 代码 —— 历史页只走 plainify，
//      plainify 按设计原样保留 @smiles 行
import { extractMols, buildMolRows } from '../../src/utils/molsRender.js'
import { buildPrimitives, molInfo, molarMass, unsaturationOf, primsToSvg } from '../../src/utils/mol.js'
import { plainify } from '../../src/utils/api.js'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

// 阿莫西林 / 克拉维酸（用户询问的两种药）
const AMOX = 'CC1(C)S[C@@H]2[C@H](NC(=O)[C@H](N)c3ccc(O)cc3)C(=O)N2[C@H]1C(=O)O'
const CLAV = 'CC1(C)[C@H]2CC(=O)N2[C@@H]1C(=O)O'

// ---- 1. 提示词格式提取 ----
const answer = [
  '阿莫西林克拉维酸钾是复方制剂，两个成分的结构如下。',
  '@//smiles/ ' + AMOX + ' 阿莫西林',
  '@//smiles/ ' + CLAV + ' 克拉维酸',
  '两者联用可扩大抗菌谱。'
].join('\n')
const ex = extractMols(answer)
ok(ex.mols.length === 2, '提取出 2 个结构，实际 ' + ex.mols.length)
ok(ex.mols[0].smiles === AMOX, '第一个结构是阿莫西林 SMILES')
ok(ex.mols[0].label === '阿莫西林', '标签取到中文名，实际 "' + ex.mols[0].label + '"')
ok(ex.text.indexOf('smiles') < 0, '正文里不再残留 @smiles 标记')
ok(ex.text.indexOf('CC1(C)S') < 0, '正文里不再残留 SMILES 代码')
ok(ex.text.indexOf('复方制剂') > 0, '正文说明文字保留')

// ---- 2. 历史页路径：extractMols 后再 plainify，不能还原出 SMILES ----
const hist = plainify(ex.text)
ok(hist.indexOf('CC1') < 0 && hist.indexOf('smiles') < 0, '历史页清洗后无 SMILES 代码/标记')

// ---- 3. 大分子走单列放大，标签像素达可读下限 ----
const rows = buildMolRows(ex.mols, 3)
ok(rows.cols === 1, '大分子单列渲染（旧版两列 300x108）')
// 高度硬约束：936x280 屏上顶栏58 + AI头25 + 输入栏60，消息区仅剩约 135px。
// 旧版 860x230 把分子下半（苯环）推到输入栏下方，看起来像「环丢失」。
ok(rows.boxW === 860 && rows.boxH <= 112, '复杂分子框宽 860、高不超 112（实际 ' + rows.boxW + 'x' + rows.boxH + '）')
ok(rows.rows.length === 2 && rows.rows[0].length === 1, '一行一个分子')
// 标签像素 = fs * 缩放比。用 molInfo 同参数反推屏幕上的标签高度
const geoA = buildPrimitives(AMOX, { color: '#fff' })
const infoA = molInfo(AMOX, '#fff', rows.boxW, rows.boxH)
const scaleA = Math.min(rows.boxW / (geoA.bbox.w + 0.56), rows.boxH / (geoA.bbox.h + 0.56))
const labelPx = geoA.fs * scaleA
ok(labelPx >= 8, '阿莫西林标签字高 ' + labelPx.toFixed(1) + 'px >= 8px（旧版 4.5px）')
ok(infoA && infoA.w <= rows.boxW && infoA.h <= rows.boxH, '结构图不超框')
ok(infoA.atoms === 25, '阿莫西林解析出 25 个原子，实际 ' + infoA.atoms)

// ---- 4. 简单分子不撑满屏宽 ----
const small = buildMolRows([{ smiles: 'c1ccccc1O', label: '苯酚' }], 3)
ok(small.boxW === 420 && small.boxH <= 110, '单个小分子用 420x<=110 中等框，实际 ' + small.boxW + 'x' + small.boxH)
const three = buildMolRows([
  { smiles: 'c1ccccc1O', label: '苯酚' },
  { smiles: 'CCO', label: '乙醇' },
  { smiles: 'CC(=O)O', label: '乙酸' }
], 3)
ok(three.cols === 3, '三个小分子仍走三列小图')

// ---- 4b. 所有分级高度都在 280px 屏可视区内 ----
// 顶栏 58 + AI 头 25 + 输入栏 60 = 143，消息区 137px；再留分子名 16px → 图卡 <=120px
const cases4b = [
  ['阿莫西林(>20原子)', buildMolRows([{ smiles: AMOX, label: '阿莫西林' }], 3)],
  ['胆固醇(>14原子)', buildMolRows([{ smiles: 'CC(C)CCCC(C)C1CCC2C3CC=C4CC(O)CCC4(C)C3CCC12C', label: '胆固醇' }], 3)],
  ['苯酚(小分子)', small],
  ['三分子', three],
  ['两分子', buildMolRows([{ smiles: 'CCO', label: '乙醇' }, { smiles: 'CC(=O)O', label: '乙酸' }], 3)]
]
for (const [nm, g] of cases4b) {
  ok(g.boxH <= 120, nm + ' 图卡高 ' + g.boxH + ' <= 120（可视区上限）')
  for (const row of g.rows) for (const cell of row) {
    const m = /height:\s*(\d+)px/.exec(cell.st || '')
    ok(m && parseInt(m[1], 10) <= 120, nm + ' 实际 image 高度不超可视区')
  }
}

// ---- 5. 兼容旧标记 ----
const legacy = extractMols('说明\n@SMILES c1ccccc1 苯\n结束')
ok(legacy.mols.length === 1 && legacy.mols[0].label === '苯', '旧 @SMILES 标记仍然识别')

// ---- 6. 放大入口：每个图格必须带 smiles，点击才能打开单分子大图页 ----
const zs = buildMolRows(extractMols('@//smiles/ CC(=O)O 乙酸 C2H4O2').mols, 1)
ok(!!(zs.rows[0] && zs.rows[0][0] && zs.rows[0][0].smiles), '图格带 smiles（放大按钮的数据来源）')
ok(zs.rows[0][0].smiles === zs.valid[0].smiles, '图格 smiles 与 valid 一致，放大后画的是同一结构')

// ---- 7. 环烷烃：环闭合编号不能被当成原子计数 ----
// 2026-11-28 实测缺陷：C1CCCCC1 被 normalizeFormula 解析成 C6，于是整行被当分子式
// 丢弃——连中文名一起消失，且不进 failed，界面无任何痕迹。molLib 里环己烷/环戊烷
// 存的正是这种写法，模型照库输出时 100% 命中。
const rings = [
  ['C1CCCCC1', '环己烷', 'C6H12'],
  ['C1CCCC1', '环戊烷', 'C5H10'],
  ['C1CC1', '环丙烷', 'C3H6']
]
for (const [smi, name, formula] of rings) {
  const r = extractMols('@//smiles/ ' + smi + ' ' + name + ' ' + formula)
  ok(r.mols.length === 1, name + ' 应提取 1 个结构，实际 ' + r.mols.length)
  ok(r.mols[0] && r.mols[0].smiles === smi, name + ' 的 SMILES 应完整保留')
  ok(r.mols[0] && r.mols[0].label === name, name + ' 的中文名应保留，实际 "' + (r.mols[0] && r.mols[0].label) + '"')
  ok(r.mols[0] && r.mols[0].formula === formula, name + ' 的分子式应单独取出，实际 "' + (r.mols[0] && r.mols[0].formula) + '"')
  const g = buildMolRows(r.mols, 1)
  ok(g.total === 1 && g.failed.length === 0, name + ' 应能绘制，未绘制 ' + JSON.stringify(g.failed))
}

// 真分子式仍然不能当结构画（回归：别把修复放大成误伤）
for (const f of ['C6H12', 'C2H6O', 'C2H4O2', 'H2O', 'O2']) {
  const r = extractMols('@//smiles/ ' + f + ' 某物质')
  ok(r.mols.length === 0, f + ' 是分子式，不应被当结构，实际 ' + r.mols.length)
}

// 结构简式属于标签，不能截断成第二个结构（equation_test 第 8 项的同类场景）
const shrunk = extractMols('@//smiles/ CCO 乙醇 C2H5OH')
ok(shrunk.mols.length === 1, 'C2H5OH 不应另起一个结构，实际 ' + shrunk.mols.length)
ok(shrunk.mols[0] && shrunk.mols[0].formula === '', '结构简式不作分子式比对，formula 应为空')

// 同一行带方程式时，尾部 H2O 不能挂到结构上
const mixed = extractMols('@//smiles/ CCO 乙醇 C2H6O CH3CH2OH + CH3COOH → CH3COOC2H5 + H2O')
ok(mixed.mols.length === 1 && mixed.mols[0].formula === '', '方程式同行的 H2O 不应被当分子式')

// v1.12.0：数学行不得被裸行兜底当成 SMILES
// 真机实测：分式方程那行会被抽成结构，解析失败后挂一行「未绘制：…（SMILES 无法解析）」
const mathLines = [
  '(2x+1)/(x-1) - 3/(x+2) = 1',
  '1/R = 1/R₁ + 1/R₂',
  'x = (-b±√(b²-4ac))/(2a)',
  'S = (a+b)h/2',
  'V = (1/3)πr²h'
]
for (const t of mathLines) {
  const r = extractMols(t)
  ok(r.mols.length === 0, '数学行不当作结构式：' + t + '（抽到 ' + r.mols.length + ' 个）')
}
// 正对照：带 @//smiles/ 的结构照常提取
const still = extractMols('@//smiles/ CCO 乙醇 C2H6O')
ok(still.mols.length === 1 && still.mols[0].smiles === 'CCO', '数学行判定不影响正常结构提取')

// v1.15：尺寸常量只能来自 molStyle.js。
// 以前 molsRender 一套数字、mols.vue 再存一个 K=45，改一处漏一处会让
// 同一分子在对话页与大图页大小不一致。
import fs from 'fs'
import { BOX, BIG_K } from '../../src/utils/molStyle.js'

const boxOne = buildMolRows([{ smiles: 'CCO', label: '乙醇' }], 3)
ok(boxOne.boxW === BOX.mid.w && boxOne.boxH === BOX.mid.h,
  '单列小分子应使用 BOX.mid（' + BOX.mid.w + 'x' + BOX.mid.h + '），实得 ' + boxOne.boxW + 'x' + boxOne.boxH)

const boxTwo = buildMolRows([{ smiles: 'CCO', label: '乙醇' }, { smiles: 'CC(=O)O', label: '乙酸' }], 3)
ok(boxTwo.boxW === BOX.two.w && boxTwo.boxH === BOX.two.h,
  '两列应使用 BOX.two（' + BOX.two.w + 'x' + BOX.two.h + '），实得 ' + boxTwo.boxW + 'x' + boxTwo.boxH)

const boxThree = buildMolRows([
  { smiles: 'CCO', label: '乙醇' },
  { smiles: 'CC(=O)O', label: '乙酸' },
  { smiles: 'c1ccccc1', label: '苯' }
], 3)
ok(boxThree.boxW === BOX.small.w && boxThree.boxH === BOX.small.h,
  '三列应使用 BOX.small（' + BOX.small.w + 'x' + BOX.small.h + '），实得 ' + boxThree.boxW + 'x' + boxThree.boxH)

const molsSrc = fs.readFileSync(new URL('../../src/pages/mols/mols.vue', import.meta.url), 'utf8')
ok(molsSrc.indexOf("from '../../utils/molStyle.js'") >= 0, '大图页应从 molStyle.js 取倍率')
ok(!/var K = 45/.test(molsSrc), '大图页不应再自存一份 K=45')
ok(molsSrc.indexOf('zoomIn') >= 0 && molsSrc.indexOf('zoomOut') >= 0, '大图页应有缩放入口')
ok(BIG_K >= 28 && BIG_K <= 76, '默认倍率应在可读区间内，实得 ' + BIG_K)

// v1.16：大图页信息行的分子量。宁可不给数，不给错数——认不出的元素必须返回 null。
ok(molarMass('C2H6O') === 46.07, '乙醇分子量应为 46.07，实际 ' + molarMass('C2H6O'))
ok(molarMass('H2O') === 18.02, '水的分子量应为 18.02，实际 ' + molarMass('H2O'))
ok(molarMass('NaCl') === 58.44, '氯化钠分子量应为 58.44，实际 ' + molarMass('NaCl'))
ok(molarMass('CO2') === 44.01, '二氧化碳分子量应为 44.01，实际 ' + molarMass('CO2'))
ok(molarMass('C6H12') === 84.16, '环己烷分子量应为 84.16，实际 ' + molarMass('C6H12'))
ok(molarMass('H4N') === 18.04, '铵根（H4N）分子量应为 18.04，实际 ' + molarMass('H4N'))
ok(molarMass('XxY2') === null, '未知元素必须返回 null')
ok(molarMass('12C3') === null, '以数字开头不是分子式')
ok(molarMass('') === null, '空串返回 null')
const molsPage = molsSrc
ok(molsPage.indexOf('molarMass') >= 0 && molsPage.indexOf('分子量') >= 0, '大图页信息行应显示分子量')

// ---- v1.18.5：不饱和度 Ω = (2C+2−H−X+N)/2 ----
// 与 mols.vue 同口径：传 buildPrimitives 的 geo.graph
function om(smiles) {
  var geo = buildPrimitives(smiles, { color: '#eef2fa' })
  return geo ? unsaturationOf(geo.graph) : 'parse-fail'
}
ok(om('CCO') === 0, '乙醇 Ω=0，实际 ' + om('CCO'))
ok(om('CC(=O)O') === 1, '乙酸 Ω=1（C=O 算 1），实际 ' + om('CC(=O)O'))
ok(om('c1ccccc1') === 4, '苯 Ω=4（环 1 + 3 双键），实际 ' + om('c1ccccc1'))
ok(om('C1CCCCC1') === 1, '环己烷 Ω=1（环算 1），实际 ' + om('C1CCCCC1'))
ok(om('C#C') === 2, '乙炔 Ω=2，实际 ' + om('C#C'))
ok(om('C') === 0, '甲烷 Ω=0，实际 ' + om('C'))
ok(om('CN(=O)=O') === 1, '硝基甲烷 Ω=1（N 计入分子），实际 ' + om('CN(=O)=O'))
ok(om('CCl') === 0, '氯乙烷 Ω=0（X 计入），实际 ' + om('CCl'))
ok(om('C=CCl') === 1, '氯乙烯 Ω=1，实际 ' + om('C=CCl'))
ok(om('CC(=O)[O-]') === null, '乙酸根离子 Ω 不适用（1.5 → null），实际 ' + om('CC(=O)[O-]'))
ok(om('O') === null, '水无碳不显示，实际 ' + om('O'))
ok(om('[NH4+]') === null, '铵根无碳不显示，实际 ' + om('[NH4+]'))
ok(molsPage.indexOf('不饱和度') >= 0, '大图页信息行应显示不饱和度')

// ---- v1.18.5：SVG 导出（mols.vue exportSvg 的数据层）----
var geoP = buildPrimitives('Oc1ccccc1', { color: '#eef2fa' })
var svgP = primsToSvg(geoP, 300, 140)
ok(typeof svgP === 'string' && svgP.indexOf('<svg') === 0 && svgP.indexOf('</svg>') > 0, 'primsToSvg 产出合法 SVG 串')
ok(svgP.indexOf('<path') > 0 || svgP.indexOf('<line') > 0 || svgP.indexOf('<rect') > 0, 'SVG 含图元（键/标签轮廓）')
ok(molsPage.indexOf('exportSvg') >= 0 && molsPage.indexOf('导出 SVG') >= 0, '大图页应有导出 SVG 入口')
ok(molsPage.indexOf('PenAI_Export/mols') >= 0, '导出路径应指向 /userdisk/PenAI_Export/mols')

// ---- v1.19.2：水分子 H-O-H 弯角（104.5°）----
// 旧逻辑：addExplicitH 的 30° 网格在 O 无邻居时先选 0°、再选 180°，
// 结构式里的水画成教材里没有的 H-O-H 直线。修复后按真实键角对称张开。
function bondAngleAt(graph, center) {
  var ps = graph.pos
  var nbs = []
  for (var i = 0; i < graph.bonds.length; i++) {
    var b = graph.bonds[i]
    var other = b.a === center ? b.b : (b.b === center ? b.a : -1)
    if (other < 0 || !ps[center] || !ps[other]) continue
    nbs.push(Math.atan2(ps[other].y - ps[center].y, ps[other].x - ps[center].x))
  }
  if (nbs.length !== 2) return null
  var d = Math.abs(nbs[0] - nbs[1]) * 180 / Math.PI
  return d > 180 ? 360 - d : d
}
var gw = buildPrimitives('O', { color: '#eef2fa', style: 'expanded' })
ok(gw && gw.graph.atoms.length === 3, '水展开后 3 原子（O+2H），实际 ' + (gw ? gw.graph.atoms.length : 'null'))
var wAng = gw ? bondAngleAt(gw.graph, 0) : null
ok(wAng !== null && Math.abs(wAng - 104.5) < 1, '水 H-O-H 键角 ≈104.5°，实际 ' + (wAng === null ? 'null' : wAng.toFixed(1) + '°'))
ok(wAng !== null && Math.abs(wAng - 180) > 5, '水不再是直线（偏离 180° 超 5°），实际 ' + (wAng === null ? 'null' : wAng.toFixed(1) + '°'))
// 结晶水（多组分）同样弯
var gh = buildPrimitives('O.O', { color: '#eef2fa', style: 'expanded' })
var hAng = gh ? bondAngleAt(gh.graph, 0) : null
ok(hAng !== null && Math.abs(hAng - 104.5) < 1, 'O.O 的每个水都弯 104.5°，实际 ' + (hAng === null ? 'null' : hAng.toFixed(1) + '°'))
// 简式/键线式不受影响：水不展开 H，仍是单原子标签
var gc = buildPrimitives('O', { color: '#eef2fa', style: 'condensed' })
ok(gc && gc.graph.atoms.length === 1, '简式水不展开 H，实际 ' + (gc ? gc.graph.atoms.length : 'null'))
// 乙醇（R-O-H 单 H）与氨（3 个 H）走通用逻辑，展开不失败
var ge = buildPrimitives('CCO', { color: '#eef2fa', style: 'expanded' })
ok(ge && ge.graph.atoms.length === 9, '乙醇展开 9 原子（2C+6H+O+H），实际 ' + (ge ? ge.graph.atoms.length : 'null'))
var gn = buildPrimitives('N', { color: '#eef2fa', style: 'expanded' })
ok(gn && gn.graph.atoms.length === 4, '氨展开 4 原子（N+3H），实际 ' + (gn ? gn.graph.atoms.length : 'null'))

// ---- v1.19.2：方程式 ASCII 夹条件（'--Cu/Δ-->' / beautify 后 '--Cu/Δ→'）----
// 条件应挂到生成物首物质的箭头上方（eq 行渲染 cond 小字），物质照常提取。
{
  const line = 'CH₃CH₂OH --Cu/Δ→ CH₃CHO + H₂'
  const ex = extractMols(line)
  ok(ex.mols.length === 2, 'ASCII 夹条件：两物质都提取，实际 ' + ex.mols.length)
  const first = ex.mols.filter(m => m.eq && m.eqArrow)[0]
  ok(!!first, 'ASCII 夹条件：生成物首物质带箭头标记')
  ok(first && first.cond === 'Cu/Δ', 'ASCII 夹条件：条件为 Cu/Δ，实际 ' + (first && first.cond))
  const exRaw = extractMols('CH3CH2OH --Cu/Δ--> CH3CHO + H2')
  ok(exRaw.mols.length === 2 && exRaw.mols.some(m => m.cond === 'Cu/Δ'), 'ASCII 夹条件：原始 ASCII 写法同样识别')
  // 非条件文本不动：物质照常提取、条件为空
  const exSafe = extractMols('步骤一 -- 3 → 步骤二')
  ok(exSafe.mols.length === 0, 'ASCII 夹条件：非化学文本不误提取，实际 ' + exSafe.mols.length)
}

console.log(bad ? 'FAIL mols_render_test 共 ' + bad + ' 处失败' : 'OK  mols_render_test 全部通过')
process.exit(bad ? 1 : 0)
