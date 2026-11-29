import { metrics, fmt } from './molmetrics.mjs'

// 重点：可旋转单键连接的多个环 / 高度支化 / 大环
const list = [
  ['四苯甲烷', 'c1ccccc1C(c1ccccc1)(c1ccccc1)c1ccccc1'],
  ['三苯甲醇', 'OC(c1ccccc1)(c1ccccc1)c1ccccc1'],
  ['联苯', 'c1ccc(cc1)c1ccccc1'],
  ['二苯醚', 'c1ccccc1Oc1ccccc1'],
  ['二苯甲烷', 'c1ccccc1Cc1ccccc1'],
  ['二苯甲酮', 'O=C(c1ccccc1)c1ccccc1'],
  ['三苯胺', 'c1ccccc1N(c1ccccc1)c1ccccc1'],
  ['二苯乙烯', 'c1ccccc1C=Cc1ccccc1'],
  ['冠醚12冠4', 'C1COCCOCCOCCOCCO1'],
  ['环糊精片段', 'OC1C(O)C(O)C(O)C(O)C1O'],
  ['肉豆蔻酸', 'CCCCCCCCCCCCCC(=O)O'],
  ['异辛烷', 'CC(C)CC(C)(C)C'],
  ['季戊四醇', 'OCC(CO)(CO)CO'],
  ['甘油三酯片段', 'CCCCCC(=O)OCC(COC(=O)CCCCC)OC(=O)CCCCC'],
  ['阿司匹林', 'CC(=O)Oc1ccccc1C(=O)O'],
  ['布洛芬', 'CC(C)Cc1ccc(cc1)C(C)C(=O)O'],
  ['青霉素G', 'CC1(C)S[C@@H]2[C@H](NC(=O)Cc3ccccc3)C(=O)N2[C@H]1C(=O)O'],
  ['地西泮', 'CN1C(=O)CN=C(c2ccccc2)c2cc(Cl)ccc21'],
  ['维生素C', 'OC[C@H]1OC(=O)C(O)=C1O'],
  ['柠檬酸', 'OC(=O)CC(O)(CC(=O)O)C(=O)O'],
  ['氨基酸-苯丙氨酸', 'N[C@@H](Cc1ccccc1)C(=O)O'],
  ['葡萄糖', 'OCC1OC(O)C(O)C(O)C1O'],
  ['蔗糖', 'OC[C@H]1O[C@@](CO)(O[C@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O)[C@@H](O)[C@@H]1O']
]

let worst = 0
for (const [n, s] of list) {
  const m = metrics(s)
  if (!m.ok) { console.log(n.padEnd(14) + ' 构建失败'); continue }
  if (m.crossings > 0) worst++
  console.log(fmt(n, m))
}
console.log('\n有交叉的分子数：' + worst + ' / ' + list.length)
