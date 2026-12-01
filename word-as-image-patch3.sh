#!/bin/bash
# Word-As-Image 代码兼容补丁 3：ConformalLoss 的 device 不一致（points 在 CPU、faces 在 GPU）
set -u
/root/miniconda3/envs/word/bin/python - <<'PY'
from pathlib import Path
p = Path('/root/autodl-tmp/word/code/losses.py')
s = p.read_text(encoding='utf-8')
old1 = """            triangles = points[self.faces[i]]
            triangles_roll_a = points[self.faces_roll_a[i]]"""
new1 = """            f = self.faces[i].to(points.device)
            fr = self.faces_roll_a[i].to(points.device)
            triangles = points[f]
            triangles_roll_a = points[fr]"""
assert old1 in s, "old1 not found"
s = s.replace(old1, new1)
old2 = """        points = torch.cat([point.clone().detach() for point in self.parameters.point])
        self.angles = self.get_angles(points)"""
new2 = """        points = torch.cat([point.clone().detach() for point in self.parameters.point])
        if self.faces:
            points = points.to(self.faces[0].device)
        self.angles = self.get_angles(points)"""
assert old2 in s, "old2 not found"
s = s.replace(old2, new2)
p.write_text(s, encoding='utf-8')
print("losses.py patched")
PY
grep -n "to(points.device)" /root/autodl-tmp/word/code/losses.py | head -2
grep -n "points.to(self.faces" /root/autodl-tmp/word/code/losses.py | head -2
echo PATCH3_DONE
