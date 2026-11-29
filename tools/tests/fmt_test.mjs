import { beautify } from '../../src/utils/fmt.js'
import { plainify } from '../../src/utils/api.js'

const cases = [
  '\\frac{1}{2}',
  '\\frac{a}{b}',
  '\\frac{1}{x+1}',
  '\\frac{1}{2}x',
  '\\frac{d}{dx}',
  '\\sin 30^\\circ',
  '\\sin^2 x + \\cos^2 x = 1',
  '\\tan\\alpha',
  '\\arcsin x',
  '\\cos 60^\\circ = \\frac{1}{2}',
  '\\log_2 8 = 3',
  '\\sqrt{3}',
  'x^{n+1}',
  '\\lim_{x\\to 0}\\frac{\\sin x}{x}=1',
  '\\int_0^1 x^2 dx = \\frac{1}{3}',
  '已知 $\\sin\\theta=\\frac{3}{5}$，求 $\\cos\\theta$',
  'y=\\sin(2x+\\frac{\\pi}{6})',
  '\\because AB \\parallel CD',
  'S=\\frac{1}{2}ah',
  '\\tan 45^\\circ=1',
  '\\frac{\\sqrt{3}}{2}',
  'a_n=a_1+(n-1)d'
]

for (const c of cases) {
  const out = plainify(c)
  console.log('IN :', c)
  console.log('OUT:', out)
  console.log('---')
}
