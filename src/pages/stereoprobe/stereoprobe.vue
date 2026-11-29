<template>
  <div class="page">
    <div class="bar">
      <text class="title">立体化学探针 {{ ver }}</text>
      <text class="sum">{{ passCount }}/{{ totalCount }}</text>
      <text class="btn" @click="close">关闭</text>
    </div>
    <div class="body">
      <div class="col">
        <text v-for="(r, i) in rows" :key="i" :class="r.ok ? 'line ok' : 'line ng'">{{ r.text }}</text>
      </div>
      <div class="demo">
        <div class="grid">
          <div v-for="(s, i) in samples" :key="'s' + i" class="cell">
            <image :src="s.uri" :style="s.st"></image>
            <text class="cap">{{ s.label }}</text>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { buildPrimitives, molInfo } from '../../utils/mol.js'
import { APP_VERSION } from '../../utils/store.js'

// 真机立体化学探针（v1.15）：
// 楔形键链路早已存在，但从未在设备上验证过；顺反（/ 与 \）是本版新增，
// 需要在 QuickJS 里确认几何真的分开了，而不只是多了一个内部标记。
// 左侧逐条断言，右侧四张图给出肉眼可核对的顺/反与 R/S 对照。
var BS = String.fromCharCode(92)

function sideSigns(geo) {
  var g = geo.graph
  var bi = -1
  for (var i = 0; i < g.bonds.length; i++) {
    if (g.bonds[i].order === 2 && !g.bonds[i].closure) { bi = i; break }
  }
  if (bi < 0) return null
  var b = g.bonds[bi]
  var pa = g.pos[b.a]
  var pb = g.pos[b.b]
  var ux = pb.x - pa.x
  var uy = pb.y - pa.y
  var l = Math.sqrt(ux * ux + uy * uy) || 1
  ux /= l
  uy /= l
  function pick(end, other) {
    var nb = g.atoms[end].nbr
    for (var k = 0; k < nb.length; k++) {
      if (nb[k].to === other) continue
      var p = g.pos[nb[k].to]
      var o = end === b.a ? pa : pb
      return ux * (p.y - o.y) - uy * (p.x - o.x)
    }
    return null
  }
  return [pick(b.a, b.b), pick(b.b, b.a)]
}

function wedgeCount(geo) {
  var n = 0
  for (var i = 0; i < geo.prims.length; i++) {
    if (geo.prims[i].t === 'w' || geo.prims[i].t === 'ml') n++
  }
  return n
}

var CASES = [
  ['反-2-丁烯几何', 'C/C=C/C', 'trans'],
  ['顺-2-丁烯几何', 'C/C=C' + BS + 'C', 'cis'],
  ['反-二氯乙烯几何', 'Cl/C=C/Cl', 'trans'],
  ['顺-二氯乙烯几何', 'Cl/C=C' + BS + 'Cl', 'cis'],
  ['(S)-乳酸 R/S', 'C[C@H](O)C(=O)O', 'S'],
  ['(R)-乳酸 R/S', 'C[C@@H](O)C(=O)O', 'R'],
  ['(S)-丙氨酸 R/S', 'C[C@@H](C(=O)O)N', 'S'],
  ['(R)-丙氨酸 R/S', 'C[C@H](C(=O)O)N', 'R'],
  ['乙酸无楔形', 'CC(=O)O', 'nowedge'],
  ['环己烯不翻转', 'C1=CCCCC1', 'norez']
]

var SAMPLES = [
  { smiles: 'C/C=C' + BS + 'C', label: '顺-2-丁烯' },
  { smiles: 'C/C=C/C', label: '反-2-丁烯' },
  { smiles: 'C[C@H](O)C(=O)O', label: '(S)-乳酸 实楔' },
  { smiles: 'C[C@@H](O)C(=O)O', label: '(R)-乳酸 虚楔' }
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
        var name = CASES[i][0]
        var smi = CASES[i][1]
        var want = CASES[i][2]
        var ok = false
        var detail = ''
        try {
          var geo = buildPrimitives(smi, { color: '#eef2fa' })
          if (!geo) {
            detail = '解析失败'
          } else if (want === 'trans' || want === 'cis') {
            var sg = sideSigns(geo)
            var same = sg && Math.sign(sg[0]) === Math.sign(sg[1])
            ok = (want === 'cis') ? same === true : same === false
            detail = '侧号 ' + (sg ? (sg[0] > 0 ? '+' : '-') + '/' + (sg[1] > 0 ? '+' : '-') : '?')
          } else if (want === 'S' || want === 'R') {
            var ch = geo.stereo && geo.stereo.chiral ? geo.stereo.chiral : []
            ok = ch.length === 1 && ch[0].rs === want && wedgeCount(geo) === 1
            detail = '得 ' + (ch.length ? ch[0].rs : '无') + ' 楔形' + wedgeCount(geo)
          } else if (want === 'nowedge') {
            ok = wedgeCount(geo) === 0 && (!geo.stereo || geo.stereo.chiral.length === 0)
            detail = '楔形' + wedgeCount(geo)
          } else if (want === 'norez') {
            var ez = geo.graph.ez || []
            ok = ez.length === 0
            detail = '顺反 ' + ez.length
          }
        } catch (e) {
          detail = '异常 ' + e.message
        }
        if (ok) pass++
        out.push({
          ok: ok,
          text: (ok ? 'PASS ' : 'FAIL ') + name + ' ' + detail
        })
      }

      var samples = []
      for (var j = 0; j < SAMPLES.length; j++) {
        var info = null
        try {
          info = molInfo(SAMPLES[j].smiles, '#eef2fa', 208, 92)
        } catch (e2) {
          info = null
        }
        if (!info) continue
        samples.push({
          uri: info.uri,
          label: SAMPLES[j].label,
          st: 'width: ' + info.w + 'px; height: ' + info.h + 'px;'
        })
      }

      this.rows = out
      this.samples = samples
      this.passCount = pass
      this.totalCount = CASES.length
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
  width: 420px;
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
.demo {
  flex: 1;
  flex-direction: column;
  padding-left: 6px;
}
.grid {
  flex-direction: row;
  flex-wrap: wrap;
}
.cell {
  width: 224px;
  height: 108px;
  flex-direction: column;
  align-items: center;
  margin-right: 6px;
  margin-bottom: 4px;
  background-color: #171b26;
  border-radius: 6px;
  padding-top: 3px;
}
.cap {
  font-size: 11px;
  color: #9dc0ee;
}
</style>
