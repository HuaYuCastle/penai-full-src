// 生成 HTML 预览页：把一批 SMILES 渲染成 SVG 网格，供无头浏览器截图
// 用法：node tools/preview_mols.mjs [输出 html 路径]
import { writeFileSync } from 'fs'
import { molInfo } from '../src/utils/mol.js'

const out = process.argv[2] || 'mols_preview.html'
const BOX = [420, 210]

const list = [
  ['苯', 'c1ccccc1'],
  ['萘', 'c1ccc2ccccc2c1'],
  ['蒽', 'c1ccc2cc3ccccc3cc2c1'],
  ['菲', 'c1ccc2c(c1)ccc1ccccc12'],
  ['吡啶', 'c1ccncc1'],
  ['吲哚', 'c1ccc2[nH]ccc2c1'],
  ['喹啉', 'c1ccc2ncccc2c1'],
  ['嘌呤', 'c1nc2[nH]cnc2c(=O)[nH]1'],
  ['咪唑', 'c1cnc[nH]1'],
  ['咖啡因', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C'],
  ['环己烷', 'C1CCCCC1'],
  ['阿司匹林', 'CC(=O)Oc1ccccc1C(=O)O'],
  ['布洛芬', 'CC(C)Cc1ccc(cc1)C(C)C(=O)O'],
  ['葡萄糖', 'OCC1OC(O)C(O)C(O)C1O'],
  ['胆固醇', 'CC(C)CCCC(C)C1CCC2C3CC=C4CC(O)CCC4(C)C3CCC12C'],
  ['联苯', 'c1ccc(cc1)c1ccccc1'],
  ['萘酚', 'Oc1ccc2ccccc2c1'],
  ['蒽醌', 'O=C1c2ccccc2C(=O)c2ccccc21']
]

const cells = list.map(([name, smi]) => {
  const info = molInfo(smi, '#eef2fa', BOX[0], BOX[1])
  const img = info ? '<img src="' + info.uri + '"/>' : '<div class="err">绘制失败</div>'
  return '<figure><figcaption>' + name + '</figcaption>' + img +
    '<code>' + smi.replace(/</g, '&lt;') + '</code></figure>'
}).join('\n')

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
body{background:#0f1016;color:#eef2fa;font:14px/1.4 "Microsoft YaHei",sans-serif;margin:0;padding:16px}
h1{font-size:18px;margin:0 0 12px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
figure{background:#171b26;border:1px solid #232838;border-radius:8px;margin:0;padding:8px;text-align:center}
figcaption{font-size:13px;color:#9aa5bd;margin-bottom:4px}
code{display:block;font-size:10px;color:#5f6b82;margin-top:4px;word-break:break-all}
img{width:420px;height:210px}
.err{height:210px;line-height:210px;color:#ff8080}
</style></head><body><h1>结构式布局预览（300×150 框，与实际内联档一致）</h1>
<div class="grid">${cells}</div></body></html>`

writeFileSync(out, html)
console.log('wrote', out, (html.length / 1024).toFixed(0) + 'KB')
