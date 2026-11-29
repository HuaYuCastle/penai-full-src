<template>
  <div class="page">
    <div class="bar">
      <text class="title">化学判定探针 {{ ver }}</text>
      <text class="sum">{{ passCount }}/{{ totalCount }}</text>
      <text class="btn" @click="close">关闭</text>
    </div>
    <div class="body">
      <div class="col">
        <text v-for="(r, i) in rows" :key="i" :class="r.ok ? 'line ok' : 'line ng'">{{ r.text }}</text>
      </div>
      <div class="pics">
        <div class="cell" v-for="(p, i) in pics" :key="i">
          <image class="pic" :src="p.uri" :style="p.st"></image>
          <text class="name">{{ p.name }}</text>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { extractMols, buildMolRows } from '../../utils/molsRender.js'
import { buildPrimitives } from '../../utils/mol.js'
import { APP_VERSION } from '../../utils/store.js'

// 真机判定探针（2026-11-28）：
// 在设备 QuickJS 环境里跑环烷烃判定与绘制，验证 C1CCCCC1 一行不再被当分子式丢弃。
// 之所以要单独一页：Node 与真机的差异在于 QuickJS 的正则/数值行为，
// 判定逻辑改的是正则分支，必须在目标运行时留证据，不能只靠桌面测试。
var RINGS = [
  ['C1CCCCC1', '环己烷', 'C6H12'],
  ['C1CCCC1', '环戊烷', 'C5H10'],
  ['C1CC1', '环丙烷', 'C3H6']
]
var FORMULAS = ['C6H12', 'C2H6O', 'H2O', 'O2']

export default {
  data() {
    return {
      rows: [],
      pics: [],
      passCount: 0,
      totalCount: 0,
      ver: APP_VERSION
    }
  },
  mounted() {
    this.run()
  },
  methods: {
    run() {
      var out = []
      var pass = 0
      var mols = []

      for (var i = 0; i < RINGS.length; i++) {
        var smi = RINGS[i][0]
        var name = RINGS[i][1]
        var f = RINGS[i][2]
        var agree = false
        var got = 0
        try {
          var r = extractMols('@//smiles/ ' + smi + ' ' + name + ' ' + f)
          got = r.mols.length
          var m = r.mols[0]
          agree = got === 1 && !!m && m.smiles === smi && m.label === name && m.formula === f
          if (agree) mols.push(m)
        } catch (e) {
          out.push({ ok: false, text: name + ' 异常 ' + e.message })
          continue
        }
        if (agree) pass++
        out.push({ ok: agree, text: smi + ' → ' + got + '个 ' + (agree ? 'PASS' : 'FAIL') })
      }

      for (var j = 0; j < FORMULAS.length; j++) {
        var ok2 = false
        var n2 = -1
        try {
          n2 = extractMols('@//smiles/ ' + FORMULAS[j] + ' 某物质').mols.length
          ok2 = n2 === 0
        } catch (e2) {
          ok2 = false
        }
        if (ok2) pass++
        out.push({ ok: ok2, text: FORMULAS[j] + ' 分子式 → ' + n2 + '个 ' + (ok2 ? 'PASS' : 'FAIL') })
      }

      var g = { rows: [], total: 0, failed: [{ reason: '未执行' }] }
      try {
        g = buildMolRows(mols, 3)
      } catch (e3) {
        out.push({ ok: false, text: 'buildMolRows 异常 ' + e3.message })
      }
      var okDraw = g.total === mols.length && g.failed.length === 0
      if (okDraw) pass++
      out.push({ ok: okDraw, text: '绘制 ' + g.total + '个 未绘制 ' + g.failed.length + ' ' + (okDraw ? 'PASS' : 'FAIL') })

      // 水分子弯角（v1.19.2）：结构式里 H-O-H 应为 104.5° 弯角，不是直线。
      // 判定与渲染各留一份证据：角度在 QuickJS 里现算，结构图进 pics。
      var wtrDraw = null
      try {
        var geoW = buildPrimitives('O', { color: '#eef2fa', style: 'expanded' })
        var pw = geoW.graph.pos
        var a1 = Math.atan2(pw[1].y - pw[0].y, pw[1].x - pw[0].x)
        var a2 = Math.atan2(pw[2].y - pw[0].y, pw[2].x - pw[0].x)
        var deg = Math.abs(a1 - a2) * 180 / Math.PI
        if (deg > 180) deg = 360 - deg
        var angOk = Math.abs(deg - 104.5) < 1
        if (angOk) pass++
        out.push({ ok: angOk, text: '水 H-O-H ' + deg.toFixed(1) + '°（期望 104.5°） ' + (angOk ? 'PASS' : 'FAIL') })
        var gw2 = buildMolRows([{ smiles: 'O', label: '水', formula: 'H2O' }], 1, { style: 'expanded' })
        if (gw2.rows.length && gw2.rows[0].length) wtrDraw = gw2.rows[0][0]
      } catch (e4) {
        out.push({ ok: false, text: '水分子异常 ' + e4.message })
      }

      var pics = []
      for (var a = 0; a < g.rows.length; a++) {
        for (var b = 0; b < g.rows[a].length; b++) {
          var cell = g.rows[a][b]
          pics.push({ uri: cell.uri, name: cell.label || '', st: cell.st })
        }
      }
      if (wtrDraw) pics.push({ uri: wtrDraw.uri, name: wtrDraw.label || '水', st: wtrDraw.st })

      this.rows = out
      this.pics = pics
      this.passCount = pass
      this.totalCount = RINGS.length + FORMULAS.length + 2
    },
    close() {
      this.$page.finish()
    }
  }
}
</script>

<style>
.page {
  width: 936px;
  height: 280px;
  background-color: #0d1117;
  flex-direction: column;
}
.bar {
  height: 34px;
  flex-direction: row;
  align-items: center;
  padding-left: 12px;
  padding-right: 12px;
}
.title {
  font-size: 15px;
  color: #c9d4e3;
}
.sum {
  font-size: 15px;
  color: #6ea8ff;
  padding-left: 14px;
  flex: 1;
}
.btn {
  font-size: 15px;
  color: #6ea8ff;
  padding-left: 12px;
  padding-right: 6px;
  padding-top: 4px;
  padding-bottom: 4px;
}
.body {
  flex: 1;
  flex-direction: row;
  padding-left: 12px;
  padding-right: 8px;
}
.col {
  width: 470px;
  flex-direction: column;
}
.line {
  font-size: 13px;
  height: 20px;
}
.ok {
  color: #54d18c;
}
.ng {
  color: #ff7a7a;
}
.pics {
  flex: 1;
  flex-direction: row;
  align-items: flex-start;
}
.cell {
  flex-direction: column;
  align-items: center;
  padding-left: 4px;
  padding-right: 4px;
}
.pic {
  width: 130px;
  height: 100px;
}
.name {
  font-size: 12px;
  color: #8492a6;
  height: 16px;
}
</style>
