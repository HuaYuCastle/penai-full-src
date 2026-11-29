from fontTools.ttLib import TTFont
import glob, os

probes = {
  '⇌': 0x21CC, '↦': 0x21A6, '⊂': 0x2282, '∈': 0x2208, '≅': 0x2245,
  '⊆': 0x2286, '∅': 0x2205, '↑': 0x2191, '⋯': 0x22EF, '∀': 0x2200,
  '⊙': 0x2299, 'ℏ': 0x210F, '⌊': 0x230A, '⟨': 0x27E8, '≃': 0x2243,
  '≪': 0x226A, '⟶': 0x27F6, 'COMB_arrow': 0x20D7, 'COMB_hat': 0x302,
  'COMB_macron': 0x304, '¹': 0xB9, '₂': 0x2082,
}
for p in sorted(glob.glob(os.path.join(os.path.dirname(__file__), '..', '_font_*'))):
    try:
        f = TTFont(p)
        cm = f.getBestCmap()
        have = [k for k, v in probes.items() if v in cm]
        miss = [k for k, v in probes.items() if v not in cm]
        print(os.path.basename(p))
        print('  有:', ' '.join(have))
        print('  缺:', ' '.join(miss) if miss else '(无)')
    except Exception as e:
        print(os.path.basename(p), 'ERR', e)
