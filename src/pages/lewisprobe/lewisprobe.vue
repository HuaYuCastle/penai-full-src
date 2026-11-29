<template>
  <div class="page">
    <div class="bar">
      <text class="title">电子式探针 {{ ver }}</text>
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
import { lewisInfo, lewisReason } from '../../utils/lewis.js'
import { APP_VERSION } from '../../utils/store.js'

// 真机电子式探针（v1.14.0）：
// Node 与设备 QuickJS 的差异在 SVG 渲染（圆点是否被画成空心、字形路径是否缺字），
// 所以必须在目标设备上跑一遍并截图。左侧判定点数与分子式，右侧是实际渲染。
var CASES = [
  ['OO', '过氧化氢 H2O2', 'H2O2'],
  ['O', '水 H2O', 'H2O'],
  ['O=C=O', '二氧化碳 CO2', 'CO2'],
  ['CCO', '乙醇 C2H5OH', 'C2H6O'],
  ['CC(=O)O', '乙酸 CH3COOH', 'C2H4O2'],
  ['CC(O)C', '异丙醇 C3H7OH', 'C3H8O'],
  ['[NH4+]', '铵根 NH4+', 'H4N'],
  ['[Na+].[Cl-]', '氯化钠 NaCl', 'ClNa']
]

export default {
  data() {
    return { rows: [], pics: [], passCount: 0, totalCount: 0, ver: APP_VERSION }
  },
  mounted() {
    this.run()
  },
  methods: {
    run() {
      var out = []
      var pics = []
      var pass = 0
      for (var i = 0; i < CASES.length; i++) {
        var smi = CASES[i][0]
        var name = CASES[i][1]
        var want = CASES[i][2]
        var info = null
        try {
          info = lewisInfo(smi, '#eef2fa', 200, 96)
        } catch (e) {
          out.push({ ok: false, text: name + ' 异常 ' + e.message })
          continue
        }
        var ok = !!info && info.formula === want
        if (ok) pass++
        out.push({ ok: ok, text: name + ' ' + (info ? info.formula : 'FAIL') + (ok ? ' PASS' : ' FAIL 期望' + want) })
        if (info) pics.push({ uri: info.uri, name: name, st: 'width: ' + info.w + 'px; height: ' + info.h + 'px;' })
      }
      // 拒画用例：苯环必须给原因而不是空白
      var rej = lewisInfo('c1ccccc1', '#eef2fa', 200, 96)
      var rok = rej === null && lewisReason('c1ccccc1').length > 0
      if (rok) pass++
      out.push({ ok: rok, text: '苯（应拒画） ' + (rok ? 'PASS' : 'FAIL') })
      this.rows = out
      this.pics = pics
      this.passCount = pass
      this.totalCount = CASES.length + 1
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
  width: 300px;
  flex-direction: column;
}
.line {
  font-size: 13px;
  height: 19px;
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
  flex-wrap: wrap;
  align-items: flex-start;
}
.cell {
  flex-direction: column;
  align-items: center;
  padding-left: 4px;
  padding-right: 4px;
}
.pic {
  width: 140px;
  height: 90px;
}
.name {
  font-size: 12px;
  color: #8492a6;
  height: 16px;
}
</style>
