import { alcoholIsomers, etherIsomers, enumerateIsomers, extractFormula, verifyIsomerAnswer } from '../../src/utils/isomer.js'
import { inspectSmiles } from '../../src/utils/mol.js'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

// ---- 1. 教材计数 ----
ok(alcoholIsomers(1).length === 1, 'C1H4O 醇 1 种（甲醇）')
ok(alcoholIsomers(2).length === 1, 'C2H6O 醇 1 种（乙醇）')
ok(alcoholIsomers(3).length === 2, 'C3H8O 醇 2 种（1-丙醇/2-丙醇）')
ok(alcoholIsomers(4).length === 4, 'C4H10O 醇 4 种')
ok(alcoholIsomers(5).length === 8, 'C5H12O 醇 8 种')
ok(etherIsomers(2).length === 1, 'C2H6O 醚 1 种（甲醚）')
ok(etherIsomers(3).length === 1, 'C3H8O 醚 1 种（甲乙醚）')
ok(etherIsomers(4).length === 3, 'C4H10O 醚 3 种（甲丙/甲异丙/乙醚）')
ok(etherIsomers(5).length === 6, 'C5H12O 醚 6 种')

// ---- 2. 混合公式 ----
ok(enumerateIsomers('C3H8O').length === 3, 'C3H8O 共 3 种（2 醇 + 1 醚）')
ok(enumerateIsomers('C4H10O').length === 7, 'C4H10O 共 7 种（4 醇 + 3 醚）')
ok(enumerateIsomers('C5H12O').length === 14, 'C5H12O 共 14 种（8 醇 + 6 醚）')
ok(enumerateIsomers('C2H5OH') !== null, 'C2H5OH 归一后可枚举')
ok(enumerateIsomers('C4H8O') === null, 'CnH2nO 不枚举（醛/酮/烯醇混交，无法给全集）')
ok(enumerateIsomers('C2H6O2') === null, '多氧不枚举')

// ---- 3. 每个枚举结果可渲染且分子式正确 ----
const all = enumerateIsomers('C4H10O').concat(enumerateIsomers('C3H8O'))
let renderBad = 0
for (const x of all) {
  const chk = inspectSmiles(x.smiles)
  if (!chk.ok) { renderBad++; console.log('  无法解析: ' + x.smiles + ' (' + x.name + ')'); continue }
  // 分子式核对：CnH2n+2O
  const f = chk.formula
  const n = (f.match(/C(\d+)/) || [0, 1])[1]
  const h = (f.match(/H(\d+)/) || [0, 0])[1]
  const c = parseInt(n, 10), hh = parseInt(h, 10)
  if (c * 2 + 2 !== hh || f.indexOf('O') < 0) { renderBad++; console.log('  分子式错: ' + x.smiles + ' → ' + f) }
}
ok(renderBad === 0, all.length + ' 个含氧异构体 SMILES 可渲染且为 CnH2n+2O')

// ---- 4. 命名抽查 ----
function names(list) { return list.map(function (x) { return x.name }) }
ok(names(alcoholIsomers(3)).join().indexOf('2-丙醇') >= 0, '醇含 2-丙醇（实际 ' + names(alcoholIsomers(3)).join('|') + '）')
ok(names(alcoholIsomers(4)).join().indexOf('2-甲基2-丙醇') >= 0, '醇含 2-甲基2-丙醇')
ok(names(alcoholIsomers(4)).join().indexOf('2-甲基1-丙醇') >= 0, '醇含 2-甲基1-丙醇')
ok(names(alcoholIsomers(4)).join().indexOf('1-丁醇') >= 0, '醇含 1-丁醇')
ok(names(etherIsomers(3)).join() === '甲乙醚', 'C3H8O 醚为甲乙醚（实际 ' + names(etherIsomers(3)).join() + '）')
ok(names(etherIsomers(4)).join().indexOf('甲异丙醚') >= 0, '醚含甲异丙醚（实际 ' + names(etherIsomers(4)).join('|') + '）')
ok(names(etherIsomers(4)).join().indexOf('二乙醚') >= 0, '醚含二乙醚')

// ---- 5. extractFormula ----
ok(extractFormula('C5H12 的同分异构体') === 'C5H12', 'extractFormula 烃')
ok(extractFormula('C4H10O 的同分异构体') === 'C4H10O', 'extractFormula 含氧')
ok(extractFormula('C2H5OH 的同分异构体') === 'C2H6O', 'extractFormula OH 写法归一（实际 ' + extractFormula('C2H5OH') + '）')
ok(extractFormula('乙醇的物理性质') === null, 'extractFormula 无分子式')

// ---- 6. 答案核对（含氧） ----
var v1 = verifyIsomerAnswer('C4H10O 的同分异构体有几种？', [
  { smiles: 'CCCCO', label: '1-丁醇' },
  { smiles: 'CCC(C)O', label: '2-丁醇' },
  { smiles: 'CC(C)CO', label: '2-甲基-1-丙醇' }
])
ok(!!v1 && v1.total === 7 && v1.covered === 3 && v1.missing.length === 4, 'C4H10O 列 3 种 → 缺 4 种')
ok(!!v1 && v1.note.indexOf('醇 4 种 + 醚 3 种') >= 0, '核对文案带醇/醚拆分')
var v2 = verifyIsomerAnswer('C3H8O 的同分异构体有几种？', [
  { smiles: 'CCCO', label: '1-丙醇' },
  { smiles: 'CC(C)O', label: '2-丙醇' },
  { smiles: 'CCOC', label: '甲乙醚' }
])
ok(!!v2 && v2.missing.length === 0 && v2.note.indexOf('无遗漏') >= 0, 'C3H8O 列全 3 种 → 无遗漏')
ok(verifyIsomerAnswer('C4H8O 的同分异构体', [{ smiles: 'CCC=O', label: '丁醛' }]) === null, 'CnH2nO 不触发核对')

console.log(bad ? ('RESULT=FAIL ' + bad) : 'RESULT=OK')
process.exit(bad ? 1 : 0)
