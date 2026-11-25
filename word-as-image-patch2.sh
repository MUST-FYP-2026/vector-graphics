#!/bin/bash
# Word-As-Image 代码的 NumPy 1.24 兼容补丁（论文代码写于 numpy<1.20 时代）
set -u
CODE=/root/autodl-tmp/word/code
echo "=== before: deprecated np aliases ==="
grep -rn "np\.\(bool\|int\|float\|object\|str\)\b" "$CODE" --include='*.py' | head -20 || true
for f in "$CODE"/*.py; do
  sed -i -E 's/\bnp\.bool\b/bool/g; s/\bnp\.int\b/int/g; s/\bnp\.float\b/float/g; s/\bnp\.object\b/object/g; s/\bnp\.str\b/str/g' "$f"
done
echo "=== after ==="
grep -rn "np\.\(bool\|int\|float\|object\|str\)\b" "$CODE" --include='*.py' | head -5 || true
echo PATCH2_DONE
