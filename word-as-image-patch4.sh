#!/bin/bash
# Word-As-Image 代码兼容补丁 4：ConformalLoss.__call__ 里角度参考值 device 对齐
set -u
/root/miniconda3/envs/word/bin/python - <<'PY'
from pathlib import Path
p = Path('/root/autodl-tmp/word/code/losses.py')
s = p.read_text(encoding='utf-8')
old = "            loss_angles += (nnf.mse_loss(angles[i], self.angles[i]))"
new = "            loss_angles += (nnf.mse_loss(angles[i], self.angles[i].to(angles[i].device)))"
assert old in s, "target line not found"
s = s.replace(old, new)
p.write_text(s, encoding='utf-8')
print("patched __call__")
PY
grep -n "self.angles\[i\]" /root/autodl-tmp/word/code/losses.py | head -3
echo PATCH4_DONE
