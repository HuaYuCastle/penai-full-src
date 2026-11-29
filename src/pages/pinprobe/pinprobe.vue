<template>
  <div class="page">
    <div class="bar">
      <text class="title">拼音输入探针 {{ ver }}</text>
      <text class="sum">{{ passCount }}/{{ totalCount }}</text>
      <text class="btn" @click="close">关闭</text>
    </div>
    <div class="body">
      <div class="col">
        <text v-for="(r, i) in rows" :key="i" :class="r.ok ? 'line ok' : 'line ng'">{{ r.text }}</text>
      </div>
      <div class="demo">
        <text v-for="(s, i) in samples" :key="'s' + i" class="stext">{{ s }}</text>
      </div>
    </div>
  </div>
</template>

<script>
import { candidates, segmentDisplay } from '../../utils/pinyin.js'
import { APP_VERSION } from '../../utils/store.js'

// 拼音输入探针（v1.19.12）：真机 QuickJS 里验证两件事——
// ① 拼音行音节切分显示（zhedaoti → zhe·dao·ti，xian 不得切成 xi·an）
// ② 物理垂直词库保底（浮力/比热容/电功率/阿基米德原理…首屏可达）
var CASES = [
  ['zhedaoti', 'zhe·dao·ti', '这道题'],
  ['xian', 'xian', '现'],
  ["xi'an", 'xi·an', '西安'],
  ['huaxuefangchengshi', 'hua·xue·fang·cheng·shi', '化学方程式'],
  ['benfen', 'ben·fen', '苯酚'],
  ['oumu', 'ou·mu', '欧姆'],
  ['ai', 'ai', '爱'],
  ['xyzq', 'xyzq', null],
  ['fuli', 'fu·li', '浮力'],
  ['birerong', 'bi·re·rong', '比热容'],
  ['rezhi', 're·zhi', '热值'],
  ['diangonglv', 'dian·gong·lv', '电功率'],
  ['ajimideyuanli', 'a·ji·mi·de·yuan·li', '阿基米德原理'],
  ['dianliubiao', 'dian·liu·biao', '电流表'],
  ['qianwashi', 'qian·wa·shi', '千瓦时'],
  ['hewaidianzipaibu', 'he·wai·dian·zi·pai·bu', '核外电子排布']
]

var SAMPLES = [
  'zhedaoti → ' + segmentDisplay('zhedaoti'),
  '首候选：' + candidates('zhedaoti', 1)[0],
  'huaxuefangchengshi → ' + segmentDisplay('huaxuefangchengshi'),
  'fuli 首候选：' + candidates('fuli', 3).join('、'),
  'diangonglv 首候选：' + candidates('diangonglv', 3).join('、')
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
        var q = CASES[i][0]
        var wantSeg = CASES[i][1]
        var wantCand = CASES[i][2]
        var seg = ''
        var first = ''
        try {
          seg = segmentDisplay(q)
          first = candidates(q, 30)[0] || ''
        } catch (e) {
          out.push({ ok: false, text: q + ' 异常 ' + e.message })
          continue
        }
        var ok = seg === wantSeg && (wantCand === null ? !first : first === wantCand)
        if (ok) pass++
        out.push({ ok: ok, text: (ok ? 'PASS' : 'FAIL') + ' ' + q + ' → ' + seg + ' / ' + (first || '-') })
      }
      this.rows = out
      this.samples = SAMPLES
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
}
.btn {
  font-size: 14px;
  color: #8ab4f8;
  margin-left: auto;
  padding-left: 16px;
  padding-right: 6px;
}
.body {
  flex: 1;
  flex-direction: row;
  padding-left: 12px;
  padding-right: 12px;
  padding-bottom: 8px;
}
.col {
  width: 470px;
  flex-direction: column;
}
.line {
  font-size: 12px;
  line-height: 17px;
}
.ok {
  color: #7ee2a8;
}
.ng {
  color: #ff7b72;
}
.demo {
  flex: 1;
  flex-direction: column;
  padding-left: 14px;
  padding-top: 4px;
}
.stext {
  font-size: 13px;
  line-height: 20px;
  color: #c9d4e3;
}
</style>
