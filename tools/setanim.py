import json
import sys
import shutil

P = '/userdisk/secondary/miniapp/data/mini_app/pkg/8001123456789012/data/sharedpreferences/preferences.json'
BAK = '/tmp/penai_prefs.bak'

# 只在第一次调用时备份，避免把测试值当成“原始值”存进去
import os
if not os.path.exists(BAK):
    shutil.copy(P, BAK)

d = json.load(open(P, encoding='utf-8'))
c = json.loads(d['penai_conf_v1'])
if len(sys.argv) > 1 and sys.argv[1] == 'restore':
    shutil.copy(BAK, P)
    print('restored')
    sys.exit(0)
c['animLevel'] = int(sys.argv[1])
d['penai_conf_v1'] = json.dumps(c, ensure_ascii=False)
json.dump(d, open(P, 'w', encoding='utf-8'), ensure_ascii=False)
print('animLevel=%s' % c['animLevel'])
