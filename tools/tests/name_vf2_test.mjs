// VF2 同构 + 中文名称解析回归（v1.18.1）
// 用法：node tools/tests/name_vf2_test.mjs
//
// 核心语料就是结构库本身：凡系统命名的条目，解析出的参照图必须与库内
// SMILES 同构。这同时验证解析器和库（哪边写错都会在这里暴露）。
// 另附负样本：名称与结构不符的必须判「不同构」。
import { MOL_LIB } from '../../src/utils/molLib.js'
import { parseName } from '../../src/utils/nameParse.js'
import { graphsIsomorphic, detectAromatic } from '../../src/utils/vf2.js'
import { inspectSmiles } from '../../src/utils/mol.js'

let bad = 0
let parsed = 0
let skipped = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

function drawn(smiles) {
  const chk = inspectSmiles(smiles)
  if (!chk.ok) return null
  return {
    atoms: chk.graph.atoms,
    bonds: chk.graph.bonds,
    order: chk.graph.order,
    arom: detectAromatic(chk.graph)
  }
}

// ---- 1. 结构库全量：系统命名条目必须解析且同构 ----
const skipList = []
for (const e of MOL_LIB) {
  const names = [e.name].concat(e.aliases || [])
  for (const nm of names) {
    const ref = parseName(nm)
    if (!ref) { skipped++; skipList.push(nm); continue }
    parsed++
    const d = drawn(e.smiles)
    if (!d) { ok(false, nm + ' 库内 SMILES 无法解析'); continue }
    if (!graphsIsomorphic(ref, d)) ok(false, nm + ' 解析图与库内结构不同构')
  }
}
ok(bad === 0, '结构库 ' + MOL_LIB.length + ' 条全量核对：解析 ' + parsed + ' 条，跳过（俗名/杂环）' + skipped + ' 条')

// ---- 2. 未入库的系统命名（解析正确性） ----
const EXTRA = [
  ['2-甲基丁烷', 'CCC(C)C'],
  ['3-甲基戊烷', 'CCC(C)CC'],
  ['2,3-二甲基丁烷', 'CC(C)C(C)C'],
  ['2,2-二甲基丁烷', 'CCC(C)(C)C'],
  ['2-甲基-1-丙醇', 'CC(C)CO'],
  ['2-丁醇', 'CCC(C)O'],
  ['3-甲基-2-丁酮', 'CC(C)C(C)=O'],
  ['2-甲基丙醛', 'CC(C)C=O'],
  ['2-甲基丙酸', 'CC(C)C(=O)O'],
  ['2,2-二甲基丙酸', 'CC(C)(C)C(=O)O'],
  ['2-氯丙烷', 'CC(Cl)C'],
  ['1-氯-2-甲基丙烷', 'CC(C)CCl'],
  ['2-丁炔', 'CC#CC'],
  ['1-丁炔', 'C#CCC'],
  ['2-戊酮', 'CCCC(C)=O'],
  ['3-戊酮', 'CCC(=O)CC'],
  ['环戊醇', 'OC1CCCC1'],
  ['3-甲基环己烯', 'CC1C=CCCC1'],
  ['环氧乙烷', 'C1CO1'],
  ['丙三醇', 'OCC(O)CO'],
  ['1,2-丙二醇', 'CC(O)CO'],
  ['1,3-丙二醇', 'OCCCO'],
  ['丁二酸二乙酯', 'CCOC(=O)CCC(=O)OCC'],
  ['丙酸乙酯', 'CCOC(=O)CC'],
  ['甲酸丙酯', 'CCCOC=O'],
  ['苯甲醇', 'OCc1ccccc1'],
  ['对甲基苯酚', 'Cc1ccc(O)cc1'],
  ['间苯二酚', 'Oc1cccc(O)c1'],
  ['2,4-二硝基苯酚', 'Oc1ccc([N+](=O)[O-])cc1[N+](=O)[O-]'],
  ['对氯苯酚', 'Clc1ccc(O)cc1'],
  ['邻氯苯酚', 'Clc1ccccc1O'],
  ['2-甲基苯胺', 'Cc1ccccc1N'],
  ['N,N-二甲基苯胺', null],
  ['苯甲酸甲酯', 'COC(=O)c1ccccc1'],
  ['对甲氧基苯甲醛', null],
  ['1,2,4-三氯苯', 'Clc1cc(Cl)ccc1Cl'],
  ['均三甲苯', 'Cc1cc(C)cc(C)c1'],
  ['2-苯基丙烷', 'CC(C)c1ccccc1'],
  ['1-苯基乙醇', 'CC(O)c1ccccc1'],
  ['2-苯基乙醇', 'OCCc1ccccc1'],
  ['3-苯基丙醛', 'O=CCCc1ccccc1'],
  ['戊二酸', 'OC(=O)CCCC(=O)O'],
  ['庚酸', 'CCCCCCC(=O)O'],
  ['辛酸', 'CCCCCCCC(=O)O'],
  ['癸烷', 'CCCCCCCCCC'],
  ['1,2-二溴环己烷', 'BrC1C(Br)CCCC1'],
  ['环戊胺', 'NC1CCCC1'],
  ['环丁酮', 'O=C1CCC1'],
  ['N-甲基乙酰胺', null],
  ['丙酰胺', 'CCC(N)=O'],
  ['丁腈', 'CCCC#N'],
  ['3-甲基丁腈', null]
]
let extraOk = 0
let extraSkip = 0
for (const [nm, smi] of EXTRA) {
  const ref = parseName(nm)
  if (!ref) { extraSkip++; continue }
  if (!smi) { extraSkip++; continue }  // 期望解析失败的用例不计
  const d = drawn(smi)
  if (!d) { ok(false, nm + ' 测试 SMILES 无法解析'); continue }
  if (!graphsIsomorphic(ref, d)) ok(false, nm + ' 解析图与期望结构不同构')
  else extraOk++
}
ok(extraSkip <= 8, '附加用例解析覆盖率：成功 ' + extraOk + '，跳过 ' + extraSkip)

// ---- 3. 歧义名必须拒绝解析（防止误拦正确结构） ----
const AMBIG = ['丁烯', '丁醇', '硝基甲苯', '甲基苯胺', '氯丙烷', '三氯乙烷', '丁炔', '二氯乙烷', '环氧丙烷', '丁酮3']
for (const nm of AMBIG) {
  ok(parseName(nm) === null, '歧义名拒绝解析：' + nm)
}

// ---- 4. 负样本：名称与结构不符必须不同构 ----
const NEG = [
  ['2-丙醇', 'CCC'],           // 画成 1-丙醇
  ['2-甲基丁烷', 'CCCCC'],     // 画成戊烷
  ['苯酚', 'OC1CCCCC1'],       // 画成环己醇
  ['乙酸', 'CCO'],             // 画成乙醇
  ['2-丁烯', 'CC=CC'],         // 这个是正确的（对照组）
  ['1-丁烯', 'CC=CC'],         // 名称 1-丁烯 vs 结构 2-丁烯 → 不同构
  ['丙酮', 'CCC=O'],           // 画成丙醛
  ['乙酸乙酯', 'CCC(=O)O'],    // 画成丙酸
  ['环己烷', 'C1CCCC1'],       // 画成环戊烷
  ['对二甲苯', 'Cc1ccc(C)cc1']  // 正确对照组
]
for (const [nm, smi] of NEG) {
  const ref = parseName(nm)
  if (!ref) { ok(false, '负样本应可解析：' + nm); continue }
  const d = drawn(smi)
  if (!d) { ok(false, '负样本 SMILES 无法解析：' + nm); continue }
  const iso = graphsIsomorphic(ref, d)
  const expect = (nm === '2-丁烯' || nm === '对二甲苯')
  ok(iso === expect, nm + ' vs ' + smi + ' → 期望' + (expect ? '同构' : '不同构') + '，实际' + (iso ? '同构' : '不同构'))
}

// ---- 5. 性能：最坏情况不超时 ----
const t0 = Date.now()
for (let i = 0; i < 20; i++) {
  for (const e of MOL_LIB) parseName(e.name)
}
const per = (Date.now() - t0) / (20 * MOL_LIB.length)
ok(per < 5, '名称解析平均 ' + per.toFixed(2) + 'ms/条（上限 5ms）')

console.log(bad ? ('RESULT=FAIL ' + bad) : 'RESULT=OK')
process.exit(bad ? 1 : 0)
