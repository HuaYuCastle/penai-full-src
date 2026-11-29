<template>
  <div style="width: 936px; height: 280px; background-color: #101014; padding-left: 14px; padding-top: 10px;">
    <text style="font-size: 20px; color: #7ec8ff;">系统键盘实测</text>
    <text style="font-size: 14px; color: #d6d6de;">{{ mark }}</text>
  </div>
</template>

<script>
import fs from 'fs'

export default {
  data() {
    return { mark: 'boot' }
  },
  mounted() {
    var self = this
    var L = []
    function w() { try { fs.writeFile('/userdisk/penai/scanprobe.txt', L.join('\n')) } catch (e) {} }
    function plog(s) { L.push(String(s)); w(); self.mark = String(s).slice(0, 60); self.$forceUpdate() }

    function fmt(t) {
      if (typeof t === 'string') return t
      try { return JSON.stringify(t) } catch (e) { return String(t) }
    }

    function arm(retry) {
      var g = null
      try {
        var gm = require('global')
        var G = gm && (gm.Global || gm.default)
        g = (typeof G === 'function') ? new G() : gm
      } catch (e) { plog('A ERR ' + e); return }
      var ok = g && typeof g.startTextEdit === 'function' && g.textEditFinished && typeof g.textEditFinished.on === 'function'
      if (!ok) {
        if (retry < 12) { plog('shell retry ' + retry); setTimeout(function () { arm(retry + 1) }, 500); return }
        plog('FAIL: startTextEdit=' + typeof g.startTextEdit + ' textEditFinished=' + typeof g.textEditFinished)
        return
      }
      self._g = g
      plog('B: startTextEdit fn, textEditFinished EventEmitter')
      try {
        g.textEditFinished.on(function (uuid, jsonData) {
          var t = fmt(uuid) + ' | ' + fmt(jsonData)
          plog('EVENT: ' + t)
          try {
            var r = JSON.parse(jsonData)
            if (r && r.editConfirmed) {
              plog('CONFIRMED text=' + fmt(r.text))
              try { g.closeTextEdit(self._uuid) } catch (e2) { plog('close ERR ' + e2) }
            }
          } catch (e) { plog('parse ERR ' + e) }
        })
        plog('C: listener on')
      } catch (e) { plog('C ERR ' + e); return }
      try {
        self._uuid = g.startTextEdit(JSON.stringify({
          text: '',
          placeholder: '系统键盘测试',
          autofocus: true,
          maxlength: 200,
          showCursor: true,
          inputType: 'ZhCNPreferred',
          multiLinesEditVisible: true,
          enterButtonText: '确认'
        }))
        plog('D: uuid=' + fmt(self._uuid))
      } catch (e) { plog('D ERR ' + e) }
    }

    plog('A: mounted')
    arm(0)
  },
  beforeDestroy() {
    try {
      var g = this._g
      if (g && this._uuid) g.closeTextEdit(this._uuid)
    } catch (e) {}
  }
}
</script>
