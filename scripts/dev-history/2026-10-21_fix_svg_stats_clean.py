from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\conversion\service\ConversionService.java")
text = p.read_text(encoding="utf-8")

# 1. 暴力清理 catch 块里的错误统计代码
# 匹配 "// 服务端极速统计" 直到 "return resp;" 之间的所有内容
text = re.sub(r"\s*// 服务端极速统计，甩锅给前端解析会导致卡死.*?return resp;", " return resp;", text, flags=re.DOTALL)
print("+ 已清理 catch 块中的错误统计代码")

# 2. 在 try-catch 成功之后的 ConvertResponse 构建处，插入正确的统计代码
# 寻找成功分支的特征
success_anchor = 'resp.setSvgUrl('
if success_anchor in text:
    # 找到所有 return resp; 的位置
    # 通常 doConvert 方法的末尾会有一段设置 resp 信息的代码，然后 return resp;
    # 我们寻找 `resp.setStatus("success");` 并在其后面插入
    insert_target = 'resp.setStatus("success");'
    if insert_target in text:
        new_block = """resp.setStatus("success");
        // 服务端极速统计
        if (svg != null) {
            SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
            resp.setPathCount(svgStats.pathCount);
            resp.setNodeCount(svgStats.nodeCount);
            resp.setColorCount(svgStats.colorCount);
            resp.setColors(svgStats.colors);
        }"""
        text = text.replace(insert_target, new_block, 1)
        print("+ 成功将统计代码插入到 success 分支")
    else:
        print("WARN: 找不到 resp.setStatus(\"success\");")
else:
    print("WARN: 找不到 resp.setSvgUrl(")

p.write_text(text, encoding="utf-8")