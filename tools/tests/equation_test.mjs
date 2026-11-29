// 有机化学方程式回归：方程式文本不应被误当结构，@//smiles/ 嵌在方程式里仍要正常提取与校验
import { extractMols, buildMolRows } from '../../src/utils/molsRender.js'

let bad = 0
function ok(cond, msg) { if (!cond) { bad++; console.log('  FAIL ' + msg) } }
function has(s, sub) { return String(s).indexOf(sub) >= 0 }

// 1. 催化氧化：两侧结构都给了 @//smiles/
var a1 = '乙醇的催化氧化：\n' +
  '@//smiles/ CCO 乙醇 C2H6O\n' +
  '@//smiles/ CC=O 乙醛 C2H4O\n' +
  '2CH3CH2OH + O2 --Cu/△--> 2CH3CHO + 2H2O'
var e1 = extractMols(a1)
ok(e1.mols.length === 2, '催化氧化应提取 2 个结构，实际 ' + e1.mols.length)
var r1 = buildMolRows(e1.mols, 3)
ok(r1.rows.length > 0 && r1.issues.length === 0, '催化氧化结构应可渲染且无审计误报：' + r1.issues.join('；'))
ok(has(e1.text, 'Cu/△') && has(e1.text, '2CH3CHO'), '方程式正文（条件、系数）应完整保留')

// 2. 酯化（可逆号 + 浓硫酸条件 + 3 个结构）
var a2 = '@//smiles/ CC(=O)O 乙酸 C2H4O2\n' +
  '@//smiles/ CCO 乙醇 C2H6O\n' +
  '@//smiles/ CCOC(=O)C 乙酸乙酯 C4H8O2\n' +
  'CH3COOH + C2H5OH ⇌ 浓硫酸/△ CH3COOC2H5 + H2O'
var e2 = extractMols(a2)
ok(e2.mols.length === 3, '酯化应提取 3 个结构，实际 ' + e2.mols.length)
var r2 = buildMolRows(e2.mols, 3)
ok(r2.issues.length === 0 && r2.failed.length === 0, '酯化结构应全部通过校验：' + r2.issues.join('；'))
ok(has(e2.text, '⇌') && has(e2.text, '浓硫酸'), '可逆号与条件应保留')

// 3. 纯文本方程式：结构简式画出来（v1.18.6 行为变更——C2H5OH 是乙醇的
//    结构简式，不是纯分子式；纯分子式 H2O/CO2/O2 依旧跳过）
var a3 = '乙醇燃烧：\n2C2H5OH + 3O2 → 2CO2 + 3H2O\n现象：淡蓝色火焰'
var e3 = extractMols(a3)
ok(e3.mols.length === 1, '燃烧方程式应提出 C2H5OH 乙醇（分子式跳过），实际 ' + e3.mols.length + ' 个：' + JSON.stringify(e3.mols))
ok(has(e3.text, '2C2H5OH') && has(e3.text, '淡蓝色火焰'), '纯文本方程式应原样保留')

// 4. 极端：单行 "O2"（只含元素符号+数字，不是结构）
var e4 = extractMols('O2')
ok(e4.mols.length === 0, '单行 O2 不应被当结构，实际 ' + JSON.stringify(e4.mols))

// 5. 聚合反应（括号重复单元 + 催化剂）
var a5 = 'nCH2=CH2 --催化剂--> [-CH2-CH2-]n'
var e5 = extractMols(a5)
ok(e5.mols.length === 0, '聚合方程式不应提取结构，实际 ' + e5.mols.length)
ok(has(e5.text, '[-CH2-CH2-]n'), '聚合物重复单元写法应保留')

// 6. 加成反应：乙烯与 1,2-二溴乙烷都提出（v1.18.6——卤素作分支后
//    CH2BrCH2Br 能正确解析为 BrCCBr 骨架）
var e6 = extractMols('CH2=CH2 + Br2 → CH2BrCH2Br')
ok(e6.mols.length === 2, '加成方程式应提出 2 个结构，实际 ' + e6.mols.length)

// 7. 手性结构嵌入方程式
var a7 = '@//smiles/ C[C@@H](O)C(=O)O 乳酸 C3H6O3\n' +
  'CH3CH(OH)COOH + NaHCO3 → CH3CH(OH)COONa + CO2↑ + H2O'
var e7 = extractMols(a7)
ok(e7.mols.length === 1, '乳酸结构应提取 1 个，实际 ' + e7.mols.length)
var r7 = buildMolRows(e7.mols, 1)
ok(r7.issues.length === 0 && r7.failed.length === 0, '乳酸不应误报：' + r7.issues.join('；'))
ok(has(e7.text, 'CO2↑'), '气体符号应保留')

// 8. 方程式内分子式与结构并存：分子式不作为第二个结构截断
var a8 = '@//smiles/ CCO 乙醇 C2H6O CH3CH2OH + CH3COOH → CH3COOC2H5 + H2O'
var e8 = extractMols(a8)
ok(e8.mols.length === 1, '一行内结构+分子式+方程式时只提取 1 个结构，实际 ' + e8.mols.length)

console.log(bad === 0 ? 'OK  equation_test 全部通过' : 'FAIL ' + bad + ' 项')
process.exit(bad === 0 ? 0 : 1)
