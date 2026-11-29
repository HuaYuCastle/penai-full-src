<template>
  <div class="page">
    <div class="bar">
      <text class="btn" @click="load">加载</text>
      <text class="btn" @click="play">播放</text>
      <text class="btn" @click="stop">停止</text>
      <text class="btn" @click="close">关闭</text>
    </div>
    <text class="tip">penai jsapi 宿主内 gst 硬解上屏验证</text>
    <text class="log">{{ log }}</text>
  </div>
</template>

<script>
export default {
  data() {
    return {
      log: 'idle',
      mod: null
    }
  },
  mounted() {
    this.auto()
  },
  methods: {
    async auto() {
      await this.load()
      if (!this.mod) return
      if (this.mod.debug) this.mod.debug()
      setTimeout(() => { this.play() }, 600)
    },
    ts() {
      if (!this.mod || typeof this.mod.testsrc !== 'function') {
        this.log = 'no testsrc export'
        return
      }
      const r = this.mod.testsrc()
      this.log = 'testsrc ret=' + r + ' err=' + (this.mod.lasterr ? this.mod.lasterr() : '?')
    },
    async load() {
      try {
        const m = await import('penai')
        const mod = (m && m.default) ? m.default : m
        if (!mod || typeof mod.hello !== 'function') {
          this.log = 'load ok but no hello export'
          return
        }
        this.mod = mod
        this.log = 'hello: ' + mod.hello()
      } catch (e) {
        this.log = 'load fail: ' + ((e && e.message) || String(e))
      }
    },
    play() {
      if (!this.mod || typeof this.mod.play !== 'function') {
        this.log = 'mod not loaded'
        return
      }
      const r = this.mod.play('/userdisk/test1080.mp4')
      this.log = 'play ret=' + r + ' err=' + (this.mod.lasterr ? this.mod.lasterr() : '?')
    },
    stop() {
      if (this.mod && typeof this.mod.stop === 'function') {
        this.mod.stop()
        this.log = 'stopped'
      }
    },
    close() {
      $falcon.nav.back()
    }
  }
}
</script>

<style>
.page {
  background-color: #0d1117;
  width: 936px;
  height: 280px;
}
.bar {
  flex-direction: row;
  align-items: center;
  height: 44px;
  background-color: #161b22;
}
.btn {
  font-size: 15px;
  color: #6ea8ff;
  padding-left: 12px;
  padding-right: 12px;
}
.tip {
  font-size: 13px;
  color: #8492a6;
  padding-left: 10px;
  padding-top: 4px;
}
.log {
  font-size: 14px;
  color: #7ee787;
  padding-left: 10px;
  padding-top: 6px;
}
</style>
