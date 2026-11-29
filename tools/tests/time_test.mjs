// 请求时间基准回归
// 用法：node tools/tests/time_test.mjs
import { nowText, stampTime } from '../../src/utils/api.js'

let fail = 0
function ok(name, cond, extra) {
  if (!cond) { fail++; console.log('FAIL  ' + name + (extra ? '  → ' + extra : '')) }
}

const t = nowText()
ok('格式：年月日 星期 时分秒 时区', /^\d{4}年\d{1,2}月\d{1,2}日 星期[日一二三四五六] \d{2}:\d{2}:\d{2}（北京时间 UTC\+8）$/.test(t), t)

// 与系统 UTC+8 时间对齐（允许 2 秒误差）
const expect = new Date(Date.now() + 8 * 3600 * 1000)
const hh = String(expect.getUTCHours()).padStart(2, '0')
ok('小时与 UTC+8 一致', t.indexOf(' ' + hh + ':') >= 0, t)

// 有 system：追加到末尾，且不能改原对象
const original = [
  { role: 'system', content: '你是高中老师' },
  { role: 'user', content: '今天星期几' }
]
const snapshot = JSON.stringify(original)
const a = stampTime(original)
ok('原数组未被修改', JSON.stringify(original) === snapshot, JSON.stringify(original))
ok('system 保留原内容', a[0].content.indexOf('你是高中老师') === 0, a[0].content)
ok('system 含时间基准', a[0].content.indexOf('[时间基准]') > 0 && a[0].content.indexOf('北京时间') > 0)
ok('user 消息不变', a[1].content === '今天星期几')
ok('未新增多余消息', a.length === 2)

// 对同一原数组连续调用，不会累积多段时间
const b = stampTime(original)
ok('重复调用不累积', (b[0].content.match(/\[时间基准\]/g) || []).length === 1)

// 无 system：插一条
const c = stampTime([{ role: 'user', content: '2+3' }])
ok('无 system 时插入', c.length === 2 && c[0].role === 'system' && c[0].content.indexOf('[时间基准]') === 0, JSON.stringify(c))

// 空数组
ok('空数组不崩', stampTime([]).length === 1)

console.log(fail === 0 ? 'OK  time_test 全部通过  nowText=' + t : 'FAIL ' + fail + ' 项')
process.exit(fail === 0 ? 0 : 1)
