import { candidates, associations, phraseSuggest, warmup } from '../../src/utils/pinyin.js'

const t0 = Date.now()
const n = warmup()
console.log('keys loaded:', n, 'in', Date.now() - t0, 'ms')

const cases = ['she', 'sheji', 'yinhang', 'ganshe', 'sanjiadohanshu', 'sanjiaohanshu', 'fenshu', 'hanglieshi', 'zhongyao', 'changjiang', 'xie']
for (const c of cases) {
  console.log(c, '=>', candidates(c, 10).join(' '))
}

console.log('assoc 我 =>', associations('我').slice(0, 6).join(' '))
console.log('phrase 化学 =>', phraseSuggest('化学', 6).join(' '))
