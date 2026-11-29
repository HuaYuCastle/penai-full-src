import { writeFileSync } from 'fs'
import { molInfo } from '../src/utils/mol.js'
const name = process.argv[2] || '分子'
const smi = process.argv[3] || 'c1ccccc1'
const out = process.argv[4] || 'one.html'
const info = molInfo(smi, '#eef2fa', 760, 380)
if (!info) { console.log('绘制失败'); process.exit(1) }
writeFileSync(out, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0f1016"><img src="${info.uri}" width="760" height="380" style="display:block"></body>`)
console.log('ok', info.atoms)
