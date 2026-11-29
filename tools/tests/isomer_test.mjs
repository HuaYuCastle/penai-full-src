// 同分异构体枚举回归（v1.18.2）
// 用法：node tools/tests/isomer_test.mjs
//
// 教材口径的结构异构体计数（不含顺反立体）：
//   烷烃 CnH2n+2: C1-C8 = 1,1,1,2,3,5,9,18
//   烯烃 CnH2n（链）: C2=1 C3=1 C4=3 C5=5
//   环烷 CnH2n（环）: C3=1 C4=2 C5=5
//   炔 CnH2n-2（链）: C2=1 C3=1 C4=2
//   二烯 CnH2n-2（链）: C3=1 C4=2
//   混合: C4H8=5, C5H10=10, C4H6=4
// 命名抽查：教材标准名。
import { alkaneIsomers, alkeneIsomers, alkyneIsomers, dieneIsomers, cycloalkaneIsomers, enumerateIsomers, verifyIsomerAnswer } from '../../src/utils/isomer.js'
import { inspectSmiles } from '../../src/utils/mol.js'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

// ---- 1. 教材计数 ----
const COUNTS = [
  ['alkane', 1, 1], ['alkane', 2, 1], ['alkane', 3, 1], ['alkane', 4, 2],
  ['alkane', 5, 3], ['alkane', 6, 5], ['alkane', 7, 9], ['alkane', 8, 18],
  ['alkene', 2, 1], ['alkene', 3, 1], ['alkene', 4, 3], ['alkene', 5, 5],
  ['cyclo', 3, 1], ['cyclo', 4, 2], ['cyclo', 5, 5],
  ['yne', 2, 1], ['yne', 3, 1], ['yne', 4, 2],
  ['diene', 3, 1], ['diene', 4, 2]
]
const FN = { alkane: alkaneIsomers, alkene: alkeneIsomers, cyclo: cycloalkaneIsomers, yne: alkyneIsomers, diene: dieneIsomers }
for (const [kind, n, expect] of COUNTS) {
  const r = FN[kind](n)
  ok(r.length === expect, kind + ' C' + n + ' → ' + r.length + '（期望 ' + expect + '）')
}

// ---- 2. 混合公式 ----
ok(enumerateIsomers('C4H8').length === 5, 'C4H8 共 5 种结构异构体（3 烯 + 2 环）')
ok(enumerateIsomers('C5H10').length === 10, 'C5H10 共 10 种（5 烯 + 5 环）')
ok(enumerateIsomers('C4H6').length === 4, 'C4H6 共 4 种（2 炔 + 2 二烯）')
ok(enumerateIsomers('C5H12').length === 3, 'C5H12 共 3 种')
ok(enumerateIsomers('C9H20') === null, 'C9H20 超出支持范围返回 null')

// ---- 3. 每个枚举结果可被渲染器解析且分子式正确 ----
const all = enumerateIsomers('C5H12').concat(enumerateIsomers('C4H8')).concat(enumerateIsomers('C5H10')).concat(enumerateIsomers('C4H6'))
let renderBad = 0
for (const x of all) {
  const chk = inspectSmiles(x.smiles)
  if (!chk.ok) { renderBad++; console.log('  无法解析: ' + x.smiles + ' (' + x.name + ')') }
}
ok(renderBad === 0, all.length + ' 个枚举 SMILES 全部可渲染解析')

// ---- 4. 枚举结果互不相同（SMILES 逐一比对，无重复） ----
function checkUnique(list, label) {
  const seen = {}
  let dup = 0
  for (const x of list) {
    const chk = inspectSmiles(x.smiles)
    const key = chk.ok ? chk.formula + '|' + x.smiles : x.smiles
    if (seen[key]) dup++
    seen[key] = 1
  }
  ok(dup === 0, label + ' 无重复 SMILES')
}
checkUnique(alkaneIsomers(7), 'C7H16')
checkUnique(enumerateIsomers('C5H10'), 'C5H10')

// ---- 5. 命名抽查（教材标准名） ----
function namesOf(list) { return list.map(function (x) { return x.name }) }
ok(namesOf(alkaneIsomers(5)).indexOf('2-甲基丁烷') >= 0, 'C5H12 含 2-甲基丁烷')
ok(namesOf(alkaneIsomers(5)).indexOf('2,2-二甲基丙烷') >= 0, 'C5H12 含 2,2-二甲基丙烷')
ok(namesOf(alkaneIsomers(4)).join().indexOf('2-甲基丙烷') >= 0, 'C4H10 含 2-甲基丙烷')
ok(namesOf(alkeneIsomers(4)).join().indexOf('甲基') >= 0 && namesOf(alkeneIsomers(4)).join().indexOf('丙烯') >= 0, 'C4H8 烯含 2-甲基丙烯')
ok(namesOf(cycloalkaneIsomers(5)).indexOf('1,2-二甲基环丙烷') >= 0, 'C5H10 环含 1,2-二甲基环丙烷')
ok(namesOf(cycloalkaneIsomers(5)).indexOf('1,1-二甲基环丙烷') >= 0, 'C5H10 环含 1,1-二甲基环丙烷')
ok(namesOf(cycloalkaneIsomers(4)).indexOf('甲基环丙烷') >= 0, 'C4H8 环含甲基环丙烷（单取代无定位）')
ok(namesOf(cycloalkaneIsomers(3)).indexOf('环丙烷') >= 0, 'C3H6 环为环丙烷')
ok(namesOf(alkyneIsomers(4)).indexOf('2-丁炔') >= 0, 'C4H6 炔含 2-丁炔')
ok(namesOf(dieneIsomers(4)).indexOf('1,3-丁二烯') >= 0, 'C4H6 二烯含 1,3-丁二烯')

// ---- 6. 性能 ----
const t0 = Date.now()
for (let i = 0; i < 10; i++) {
  alkaneIsomers(8)
  enumerateIsomers('C5H10')
  enumerateIsomers('C4H6')
}
const per = (Date.now() - t0) / 10
ok(per < 200, '枚举耗时 ' + per.toFixed(1) + 'ms/轮（上限 200ms）')

// ---- 7. 答案核对（verifyIsomerAnswer） ----
var v1 = verifyIsomerAnswer('C5H12 的同分异构体有几种？', [
  { smiles: 'CCCCC', label: '戊烷' },
  { smiles: 'CCC(C)C', label: '2-甲基丁烷' }
])
ok(!!v1 && v1.total === 3 && v1.covered === 2 && v1.missing.length === 1, 'C5H12 列 2 种 → 缺 1 种')
ok(!!v1 && v1.missing[0].label === '2,2-二甲基丙烷', '缺的是 2,2-二甲基丙烷（实际 ' + (v1 && v1.missing[0] ? v1.missing[0].label : '无') + '）')
var v2 = verifyIsomerAnswer('C5H12 的同分异构体有几种？', [
  { smiles: 'CCCCC', label: '戊烷' },
  { smiles: 'CCC(C)C', label: '2-甲基丁烷' },
  { smiles: 'CC(C)(C)C', label: '2,2-二甲基丙烷' }
])
ok(!!v2 && v2.missing.length === 0 && v2.note.indexOf('无遗漏') >= 0, 'C5H12 列全 3 种 → 无遗漏')
ok(verifyIsomerAnswer('乙醇的物理性质有哪些？', [{ smiles: 'CCO', label: '乙醇' }]) === null, '无「同分异构」不触发')
ok(verifyIsomerAnswer('同分异构体怎么写？', [{ smiles: 'CCO', label: '乙醇' }]) === null, '无分子式不触发')
// 顺反异构分开写不算缺（同构只算一种）
var v3 = verifyIsomerAnswer('C4H8 的同分异构体有哪些？', [
  { smiles: 'C=CCC', label: '1-丁烯' },
  { smiles: 'C/C=C\\C', label: '顺-2-丁烯' },
  { smiles: 'C/C=C/C', label: '反-2-丁烯' },
  { smiles: 'CC(=C)C', label: '异丁烯' },
  { smiles: 'C1CCC1', label: '环丁烷' },
  { smiles: 'CC1CC1', label: '甲基环丙烷' }
])
ok(!!v3 && v3.missing.length === 0, 'C4H8 顺反分开写不判缺（覆盖 ' + (v3 ? v3.covered : 0) + '/5）')
// 模型漏答环烷时能补
var v4 = verifyIsomerAnswer('C4H8 的同分异构体有哪些？', [
  { smiles: 'C=CCC', label: '1-丁烯' },
  { smiles: 'CC=CC', label: '2-丁烯' },
  { smiles: 'CC(=C)C', label: '异丁烯' }
])
ok(!!v4 && v4.missing.length === 2, 'C4H8 只列烯 → 缺 2 种环烷')

// ---- 7b. 多余/重复结构 warn（v1.19.2，warn 分级补全） ----
// 模型列了不属于该分子式的结构：原先被静默忽略，现在提示但不拦图
var v5 = verifyIsomerAnswer('C5H12 的同分异构体有几种？', [
  { smiles: 'CCCCC', label: '戊烷' },
  { smiles: 'CCC(C)C', label: '2-甲基丁烷' },
  { smiles: 'CC(C)(C)C', label: '2,2-二甲基丙烷' },
  { smiles: 'CCCCO', label: '丁醇' }   // 分子式 C4H10O，不是 C5H12 的异构体
])
ok(!!v5 && v5.missing.length === 0 && v5.covered === 3, 'C5H12 列全 3 种 + 1 个错分子式结构 → 覆盖 3 缺 0')
ok(!!v5 && v5.note.indexOf('不是 C5H12 的同分异构体') >= 0, '多余结构给 warn：' + (v5 && v5.note))
ok(!!v5 && v5.note.indexOf('C4H10O') >= 0, 'warn 里写明多余结构的分子式')
var v6 = verifyIsomerAnswer('C5H12 的同分异构体有几种？', [
  { smiles: 'CCCCC', label: '戊烷' },
  { smiles: 'CCCCC', label: '戊烷（重复）' },
  { smiles: 'CCC(C)C', label: '2-甲基丁烷' }
])
ok(!!v6 && v6.covered === 2 && v6.missing.length === 1, '重复列出戊烷 → 仍按 2 种覆盖缺 1 种')
ok(!!v6 && v6.note.indexOf('重复列出') >= 0, '重复结构给 warn：' + (v6 && v6.note))
// 干净回答不受影响
var v7 = verifyIsomerAnswer('C5H12 的同分异构体有几种？', [
  { smiles: 'CCCCC', label: '戊烷' },
  { smiles: 'CCC(C)C', label: '2-甲基丁烷' },
  { smiles: 'CC(C)(C)C', label: '2,2-二甲基丙烷' }
])
ok(!!v7 && v7.note.indexOf('另有') < 0, '干净回答不出现多余/重复提示')

console.log(bad ? ('RESULT=FAIL ' + bad) : 'RESULT=OK')
process.exit(bad ? 1 : 0)
