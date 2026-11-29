// token 估算与 SSE usage 抓取回归（v1.9.28 流式实时 token 展示的数据层）
// 口径：ASCII 每 3 字符 ≈ 1 token，其他码点每个 ≈ 2 token，
//       每条消息 +16 封装，每张图 +2048。服务端 usage 优先于估算。
// 用法：node tools/tests/tokens_est_test.mjs
import { estTokens, estMsgTokens, estReqTokens, parseSSEBlock, modelCtx, fmtCtx, ctxPct } from '../../src/utils/api.js'

let fail = 0
const bad = (msg) => { fail++; console.log('FAIL  ' + msg) }
const eq = (got, want, msg) => { if (got !== want) bad(msg + '：期望 ' + want + '，实际 ' + got) }

// ---- 1. estTokens 基础口径 ----
eq(estTokens(''), 0, '空串应为 0')
eq(estTokens('abc'), 1, '3 个 ASCII = 1 token')
eq(estTokens('abcdef'), 2, '6 个 ASCII = 2 token')
eq(estTokens('ab'), 1, '2 个 ASCII 不足 3 也算 1（ceil）')
eq(estTokens('中'), 2, '1 个非 ASCII 码点 = 2 token')
eq(estTokens('中文'), 4, '2 个非 ASCII = 4 token')
eq(estTokens('a中b'), 3, '2 ASCII(ceil 1) + 1 非ASCII(2) = 3')
eq(estTokens('hello world'), 4, '11 字符（含空格）ceil(11/3)=4')

// ---- 2. estMsgTokens 封装与图片 ----
eq(estMsgTokens({ role: 'user', content: 'hi' }), 17, '文本消息 = 16 封装 + 1')
eq(estMsgTokens({ role: 'user', content: '' }), 16, '空文本消息只有封装 16')
eq(estMsgTokens({ role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'image_url', image_url: { url: 'data:...' } }] }),
  16 + 1 + 2048, '图文消息 = 16 + 文本 + 图 2048')
eq(estMsgTokens(null), 0, 'null 消息 = 0')

// ---- 3. estReqTokens 求和 ----
const req = [
  { role: 'system', content: '你好世界' },               // 16 + 8 = 24
  { role: 'user', content: 'abc' },                      // 16 + 1 = 17
  { role: 'assistant', content: '答案' }                 // 16 + 4 = 20
]
eq(estReqTokens(req), 24 + 17 + 20, '多消息求和')
eq(estReqTokens([]), 0, '空请求 = 0')

// ---- 4. parseSSEBlock 抓 usage ----
const acc1 = { text: '', think: '', done: false }
parseSSEBlock('data: {"choices":[{"delta":{"content":"你"}}],"usage":null}\n\n', acc1)
eq(acc1.text, '你', '正文增量累积')
if (acc1.usage) bad('usage 为 null 时不应写入，实际 ' + JSON.stringify(acc1.usage))
parseSSEBlock('data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":123,"completion_tokens":45}}\n\ndata: [DONE]\n\n', acc1)
eq(acc1.done, true, 'DONE 标记')
eq(acc1.fin, 'stop', 'finish_reason')
if (!acc1.usage || acc1.usage.prompt_tokens !== 123 || acc1.usage.completion_tokens !== 45) {
  bad('尾包 usage 未被抓取：' + JSON.stringify(acc1.usage))
}
// 没有 choices 的 usage-only 包（部分服务商这样发）也要能抓到
const acc2 = { text: '', think: '', done: false }
parseSSEBlock('data: {"usage":{"prompt_tokens":7,"completion_tokens":3}}\n\n', acc2)
if (!acc2.usage || acc2.usage.completion_tokens !== 3) bad('usage-only 包未被抓取')

// ---- 5. 思考与正文分道累积 ----
const acc3 = { text: '', think: '', done: false }
parseSSEBlock('data: {"choices":[{"delta":{"reasoning_content":"想"}}]}\n\ndata: {"choices":[{"delta":{"content":"答"}}]}\n\n', acc3)
eq(acc3.think, '想', 'reasoning_content 累积')
eq(acc3.text, '答', 'content 累积')

// ---- 6. 上下文占用（v1.18.4）----
eq(modelCtx({ model: 'Sage-A1.5' }), 524288, 'Sage-A1.5 窗口 512K')
eq(modelCtx({ model: 'qwen-plus' }), 1048576, 'qwen-plus 窗口 1M')
eq(modelCtx({ model: '不存在' }), 0, '未知模型返回 0（不显示，不猜）')
eq(modelCtx({}), 0, '无模型返回 0')
eq(modelCtx(null), 0, 'null 配置返回 0')
eq(fmtCtx(524288), '512K', '512K 格式化')
eq(fmtCtx(262144), '256K', '256K 格式化')
eq(fmtCtx(1048576), '1M', '1M 格式化')
eq(fmtCtx(0), '0', '0 格式化')
// 百分比口径：round(tokIn / ctx * 100)，0<x<1 显示 '<1%'
eq(ctxPct(88000, 524288), '17%', '88k/512K ≈ 17%（用户示例口径）')
eq(ctxPct(2000, 524288), '<1%', '2k/512K=0.33% 显示 <1% 而非 0%')
eq(ctxPct(120000, 262144), '46%', '120k/256K ≈ 46%')
eq(ctxPct(0, 524288), '', '无输入不显示')
eq(ctxPct(88000, 0), '', '无窗口不显示')
eq(ctxPct(524288, 524288), '100%', '满窗 100%')

console.log(fail === 0 ? 'OK  tokens_est_test 全部通过' : 'FAIL ' + fail + ' 项')
process.exit(fail === 0 ? 0 : 1)
