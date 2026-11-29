// 化学速查回归：摩尔质量计算与元素信息卡片（v1.19.4）
// 用法：node tools/tests/chem_calc_test.mjs
import { chemCalcFromQuestion } from '../../src/utils/chemCalc.js'
import { plainify } from '../../src/utils/api.js'

let fail = 0
function ok(name, cond, extra) {
  if (!cond) { fail++; console.log('FAIL  ' + name + (extra ? '  → ' + extra : '')) }
}

// ---- 摩尔质量：结果与算式都要对 ----
const MOLAR = [
  ['水的摩尔质量是多少', ['M = 2×1 + 16 = 18 g/mol']],
  ['H2SO4 的摩尔质量', ['2×1 + 32 + 4×16', '98 g/mol']],
  ['硫酸的摩尔质量', ['硫酸（H2SO4）', '98 g/mol']],
  ['CuSO4·5H2O 的摩尔质量', ['64 + 32 + 4×16 + 5×(2×1 + 16)', '250 g/mol']],
  ['碳酸钙的摩尔质量是多少', ['40 + 12 + 3×16', '100 g/mol']],
  ['KMnO4 的摩尔质量', ['39 + 55 + 4×16', '158 g/mol']],
  ['NaOH 的摩尔质量', ['23 + 16 + 1', '40 g/mol']],
  ['CO(NH2)2 的摩尔质量', ['12 + 16 + 2×14 + 4×1', '60 g/mol']],
  ['Fe2(SO4)3 的摩尔质量', ['2×56 + 3×32 + 12×16', '400 g/mol']],
  ['Al2O3 的摩尔质量', ['2×27 + 3×16', '102 g/mol']],
  ['硝酸铵的摩尔质量', ['NH4NO3', '80 g/mol']],
  // 离子
  ['硫酸根的摩尔质量', ['硫酸根（SO4）', '32 + 4×16', '96 g/mol']],
  ['铵根的摩尔质量', ['14 + 4×1', '18 g/mol']],
  ['氢氧根的摩尔质量', ['16 + 1', '17 g/mol']],
  // 元素的摩尔质量回退
  ['铁的摩尔质量', ['相对原子质量', '56 g/mol']],
  // 答案经 plainify 后化学式带下标（渲染管线一致性）
  ['H2SO4 的摩尔质量', ['H₂SO₄']]
]
for (const [q, wants] of MOLAR) {
  const a = chemCalcFromQuestion(q)
  ok(q + ' 应触发', !!a, '实得 null')
  if (!a) continue
  const shown = plainify(a)
  for (const w of wants) ok(q + ' 应含 ' + w, shown.indexOf(plainify(w)) >= 0, shown)
}

// ---- 元素卡片：序数/周期/族/类别/质量/化合价 ----
const ELEM = [
  ['钠的原子序数', ['钠（Na，11 号元素）', '第 3 周期 · 第 ⅠA 族', '碱金属', '22.99', '+1']],
  ['钠在周期表的什么位置', ['第 3 周期']],
  ['铁的相对原子质量', ['56 g/mol']],
  ['氯原子的核外电子排布', ['氯（Cl，17 号）核外电子排布：2、8、7（K、L、M 层）']],
  ['氯的原子序数', ['氯（Cl，17 号元素）', '第 3 周期 · 第 ⅦA 族', '卤素', '35.45']],
  ['氦是什么元素', null],            // 「是什么元素」不在触发词 → 交给模型
  ['氦的原子序数', ['氦（He，2 号元素）', '第 1 周期', '稀有气体']],
  ['镧的原子序数', ['镧（La，57 号元素）', '镧系']],
  ['铀的原子序数', ['铀（U，92 号元素）', '锕系']],
  ['Fe 的原子序数', ['铁（Fe，26 号元素）', '+2、+3']],
  ['钙离子的原子序数', ['钙（Ca，20 号元素）']]
]
for (const [q, wants] of ELEM) {
  const a = chemCalcFromQuestion(q)
  if (wants === null) {
    ok(q + ' 不应触发（交模型）', !a, '实得：' + String(a).slice(0, 40))
    continue
  }
  ok(q + ' 应触发', !!a, '实得 null')
  if (!a) continue
  for (const w of wants) ok(q + ' 应含 ' + w, a.indexOf(w) >= 0, a)
}

// ---- 核外电子排布（Z≤20 原子 + 常考离子）----
const ELECTRON = [
  ['氯原子的核外电子排布', ['氯（Cl，17 号）核外电子排布：2、8、7（K、L、M 层）']],
  ['钾原子的核外电子排布', ['钾（K，19 号）核外电子排布：2、8、8、1（K、L、M、N 层）']],
  ['钙的原子结构示意图', ['钙（Ca，20 号）核外电子排布：2、8、8、2']],
  ['氢原子的核外电子排布', ['氢（H，1 号）核外电子排布：1（K 层）']],
  ['铁原子的核外电子排布', null],   // Z>20 简单规则失效 → 交模型
  // 离子：稀有气体构型（v1.19.5 按原子答 2、8、1 是错误教学信息，已修）
  ['钠离子的核外电子排布', ['钠离子（Na⁺，核外 10 个电子）电子排布：2、8（K、L 层）']],
  ['氯离子的核外电子排布', ['氯离子（Cl⁻，核外 18 个电子）电子排布：2、8、8（K、L、M 层）']],
  ['镁离子的核外电子排布', ['镁离子（Mg²⁺', '2、8']],
  ['氧离子的核外电子排布', ['氧离子（O²⁻', '2、8']],
  ['钙离子的核外电子排布', ['钙离子（Ca²⁺，核外 18 个电子）电子排布：2、8、8']],
  ['铝离子的核外电子排布', ['铝离子（Al³⁺', '2、8']],
  ['硫离子的核外电子排布', ['硫离子（S²⁻', '2、8、8']],
  ['钾离子的核外电子排布', ['钾离子（K⁺', '2、8、8']],
  ['亚铁离子的核外电子排布', ['亚铁离子（Fe²⁺，核外 24 个电子）电子排布：2、8、14']],
  ['铁离子的核外电子排布', ['铁离子（Fe³⁺，核外 23 个电子）电子排布：2、8、13']],
  ['铜离子的核外电子排布', ['铜离子（Cu²⁺', '2、8、17']],
  ['锌离子的核外电子排布', ['锌离子（Zn²⁺', '2、8、18']],
  ['氢离子的核外电子排布', ['没有核外电子']],
  ['钡离子的核外电子排布', null]   // 不在表中 → 交模型，不按原子硬答
]
for (const [q, wants] of ELECTRON) {
  const a = chemCalcFromQuestion(q)
  if (wants === null) { ok(q + ' 不应触发（Z>20 交模型）', !a, String(a).slice(0, 40)); continue }
  ok(q + ' 应触发', !!a, '实得 null')
  if (a) for (const w of wants) ok(q + ' 应含 ' + w, a.indexOf(w) >= 0, a)
}

// ---- pH ↔ c(H+) 互算 ----
const PH = [
  ['pH=3 的溶液中 c(H+) 是多少', ['c(H+) = 1×10⁻³ mol/L', 'c(OH-) = 1×10⁻¹¹ mol/L', 'pH = 3', '酸性']],
  ['pH=7 的溶液', ['1×10⁻⁷', '中性']],
  ['pH=11 的溶液中氢离子浓度', ['1×10⁻¹¹', '1×10⁻³', '碱性']],
  ['c(H+)=0.001 的溶液 pH', ['pH = 3', '酸性']],
  ['c(H+)=1×10-11 的 pH', ['pH = 11', '1×10⁻³']],
  ['c(H+)=10⁻⁵ 的 pH', ['1×10⁻⁵', 'pH = 5']],
  ['pH=3.5 的溶液', ['3.2×10⁻⁴', 'pH = 3.5']],
  ['pH为9的溶液', ['碱性', '1×10⁻⁹']]
]
for (const [q, wants] of PH) {
  const a = chemCalcFromQuestion(q)
  ok(q + ' 应触发', !!a, '实得 null')
  if (!a) continue
  for (const w of wants) ok(q + ' 应含 ' + w, a.indexOf(w) >= 0, a)
}

// ---- 物质的量互算（v1.19.7）：n ↔ m ↔ V ↔ N ----
const AMT = [
  ['8g 氧气的物质的量', ['n = m/M = 8 g ÷ 32 g/mol = 0.25 mol']],
  ['0.5mol 水的质量', ['m = n×M = 0.5 mol × 18 g/mol = 9 g']],
  ['标准状况下 22.4L CO2 的物质的量', ['n = V/Vm = 22.4 L ÷ 22.4 L/mol = 1 mol']],
  ['2mol 氧气在标况下的体积', ['V = n×Vm = 2 mol × 22.4 L/mol = 44.8 L']],
  ['3.01×10²³ 个水分子的物质的量', ['n = N/NA = 3.01×10²³ ÷ 6.02×10²³ = 0.5 mol']],
  ['0.2mol NaOH 的质量', ['m = n×M = 0.2 mol × 40 g/mol = 8 g']],
  ['4.9g 硫酸的物质的量', ['n = m/M = 4.9 g ÷ 98 g/mol = 0.05 mol']],
  ['500mL 2mol/L 盐酸中 HCl 的物质的量', ['n = c×V = 2 mol/L × 0.5 L = 1 mol']],
  ['1mol 水中含有多少个水分子', ['N = n×NA = 1 mol × 6.02×10²³ /mol = 6.02×10²³ 个']],
  ['阿伏加德罗常数是多少', ['NA = 6.02×10²³ /mol']],
  ['标准状况下 11.2L 氢气的物质的量', ['= 0.5 mol']],
  ['0.5mol 氮气的质量', ['= 14 g']],
  ['9.03×10²³ 个氧气分子的物质的量', ['= 1.5 mol']]
]
for (const [q, wants] of AMT) {
  const a = chemCalcFromQuestion(q)
  ok(q + ' 应触发', !!a, '实得 null')
  if (!a) continue
  for (const w of wants) ok(q + ' 应含 ' + w, a.indexOf(w) >= 0, a)
}
// 互算的保守边界：交模型而非硬答
ok(chemCalcFromQuestion('1mol 甲烷完全燃烧生成多少 mol 水') === null, '多物质（计量数问题）不触发')
ok(chemCalcFromQuestion('0.2mol Na2SO4 中 Na+ 的数目') === null, '离子层面粒子数不触发')
ok(chemCalcFromQuestion('0.5mol 氧原子是多少克') === null, '原子层面不触发')
ok(chemCalcFromQuestion('钡离子的核外电子排布') === null, '不在离子表的离子排布不触发')

// ---- 负样本：绝不触发 ----
const NEG = [
  '今天天气怎么样',
  '帮我写一篇作文',
  '苯的同分异构体有哪些',
  '解释一下光合作用',
  'x = (-b±√(b²-4ac))/(2a)',
  '把这段话翻译成英文'
]
for (const q of NEG) {
  ok(q + ' 不应触发', chemCalcFromQuestion(q) === null, String(chemCalcFromQuestion(q)).slice(0, 40))
}

// ---- 同位素语境守卫：核素问题不能答成普通元素卡片 ----
const ISOTOPE_SHOULD_DEFER = [
  '请解释碳-14（14C）同位素的用途，以及它的质子数、中子数。',
  '碳-14的质子数是多少',
  '14C的质子数和中子数',
  '铀-235的质子数'
]
for (const q of ISOTOPE_SHOULD_DEFER) {
  ok(q + ' 交模型', chemCalcFromQuestion(q) === null, String(chemCalcFromQuestion(q)).slice(0, 40))
}
ok('碳原子的质子数仍走元素卡片', /碳（C，6 号元素）/.test(chemCalcFromQuestion('碳原子的质子数是多少') || ''))
ok('3C 产品不误伤同位素守卫', chemCalcFromQuestion('3C 产品的价格') === null)

// ---- 稳健性 ----
ok('空串不触发', chemCalcFromQuestion('') === null)
ok('超长问题不触发', chemCalcFromQuestion('水'.repeat(100) + '的摩尔质量') === null)
ok('摩尔质量一词但无物质不触发', chemCalcFromQuestion('摩尔质量是什么意思') === null)

console.log(fail === 0 ? 'OK  chem_calc_test 全部通过' : 'FAIL  chem_calc_test ' + fail + ' 处失败')
process.exit(fail ? 1 : 0)
