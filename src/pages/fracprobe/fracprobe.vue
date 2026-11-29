<template>
  <div class="page">
    <div class="bar">
      <text class="title">分式判定探针 {{ ver }}</text>
      <text class="sum">{{ passCount }}/{{ totalCount }}</text>
      <text class="btn" @click="close">关闭</text>
    </div>
    <div class="body">
      <div class="col">
        <text v-for="(r, i) in rows" :key="i" :class="r.ok ? 'line ok' : 'line ng'">{{ r.text }}</text>
      </div>
      <div class="demo">
        <div v-for="(d, i) in samples" :key="'d' + i" class="row">
          <div v-for="(sg, si) in d.frac" :key="'s' + i + '_' + si" class="row">
            <text v-if="sg.k === 't'" class="txt">{{ sg.s }}</text>
            <div v-if="sg.k === 'f'" class="frac">
              <text class="num">{{ sg.num }}</text>
              <div :style="bar(sg)"></div>
              <text class="num">{{ sg.den }}</text>
            </div>
            <div v-if="sg.k === 'r'" class="rad">
              <text class="root">√</text>
              <div class="radbody">
                <div :style="radBar(sg)"></div>
                <text class="txt">{{ sg.body }}</text>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { parseFracLine } from '../../utils/frac.js'
import { APP_VERSION } from '../../utils/store.js'

// 真机判定探针（v1.12.0）：
// 客户反馈"分式方程只有一部分分式是竖排"，根因是旧词法只认纯数字/单字母/
// 不含嵌套的圆括号。这一页在设备 QuickJS 里跑新扫描器，逐条比对期望值，
// 并把两条样例按聊天页同样的分子/横线/分母结构画出来，一张截图同时留
// 「判定正确」和「渲染正确」两类证据。
var CASES = [
  ['x = (-b±√(b²-4ac))/(2a)', 1],
  ['x = [-b±√(b²-4ac)]/(2a)', 1],
  ['(3x+2)(x+2)/[(x-1)(x²-1)]', 1],
  ['√(3)/2', 1],
  ['1/[n(n+1)]', 1],
  ['(2x+1)/3 - (x-1)/2 = 1', 2],
  ['x/(x-1) - 2 = 3/(x+1)', 2],
  ["f'(x) = 3x²/4 + x/2", 2],
  ['T=2π√(l/g)', 0],
  ['TCP/IP', 0],
  ['100km/h', 0],
  ['2026/11/19', 0],
  ['m/s²', 0]
]

var SAMPLES = [
  'x = (-b±√(b²-4ac))/(2a)',
  '(2x+1)/3 - (x-1)/2 = 1'
]

export default {
  data() {
    return {
      rows: [],
      samples: [],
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
      for (var i = 0; i < CASES.length; i++) {
        var line = CASES[i][0]
        var want = CASES[i][1]
        var got = -1
        try {
          var r = parseFracLine(line)
          got = r ? r.filter(function (x) { return x.k === 'f' }).length : 0
        } catch (e) {
          out.push({ ok: false, text: line.slice(0, 26) + ' 异常 ' + e.message })
          continue
        }
        var ok = got === want
        if (ok) pass++
        out.push({ ok: ok, text: '期望' + want + ' 实得' + got + ' ' + (ok ? 'PASS' : 'FAIL') + '  ' + line.slice(0, 24) })
      }
      var samples = []
      for (var j = 0; j < SAMPLES.length; j++) {
        samples.push({ t: SAMPLES[j], frac: parseFracLine(SAMPLES[j]) || [{ k: 't', s: SAMPLES[j] }] })
      }
      this.rows = out
      this.samples = samples
      this.passCount = pass
      this.totalCount = CASES.length
    },
    bar(sg) {
      return {
        width: (sg && sg.w ? sg.w : 22) + 'px',
        height: '2px',
        'background-color': '#c8cfdd',
        'margin-top': '3px',
        'margin-bottom': '3px'
      }
    },
    radBar(sg) {
      return {
        width: (sg && sg.w ? sg.w : 20) + 'px',
        height: '2px',
        'background-color': '#c8cfdd',
        'margin-top': '3px'
      }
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
  width: 476px;
  flex-direction: column;
}
.line {
  font-size: 13px;
  height: 17px;
}
.ok {
  color: #54d18c;
}
.ng {
  color: #ff7a7a;
}
.demo {
  flex: 1;
  flex-direction: column;
  padding-left: 10px;
  padding-top: 6px;
}
.row {
  flex-direction: row;
  align-items: center;
}
.txt {
  font-size: 17px;
  color: #eef2fa;
}
.frac {
  flex-direction: column;
  align-items: center;
  margin-left: 5px;
  margin-right: 5px;
}
.num {
  font-size: 17px;
  line-height: 22px;
  color: #eef2fa;
}
.rad {
  flex-direction: row;
  align-items: flex-start;
  margin-left: 3px;
  margin-right: 3px;
}
.root {
  font-size: 19px;
  color: #eef2fa;
}
.radbody {
  flex-direction: column;
  align-items: flex-start;
  padding-top: 3px;
}
</style>
