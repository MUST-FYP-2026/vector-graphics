from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\conversion\service\ConversionService.java")
text = p.read_text(encoding="utf-8")

# 1. 删掉超分里错误插入的代码
bad_block = """        // 服务端极速统计，甩锅给前端解析会导致卡死
        if (svg != null) {
            SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
            resp.setPathCount(svgStats.pathCount);
            resp.setNodeCount(svgStats.nodeCount);
            resp.setColorCount(svgStats.colorCount);
            resp.setColors(svgStats.colors);
        }
"""
if bad_block in text:
    text = text.replace(bad_block, "")
    print("+ 已从 Upscale 逻辑中移除错误统计代码")

# 2. 找到正确的 Convert 返回逻辑，并插入统计代码
# doConvert 方法里，最后会有 resp.setStatus("success"); 类似的语句
# 我们搜索 ConvertResponse resp = new ConvertResponse();
target_anchor = "ConvertResponse resp = new ConvertResponse();"
if target_anchor in text:
    # 找到后面最近的 return resp;
    parts = text.split(target_anchor)
    if len(parts) > 1:
        # 在 return resp; 前面插入
        if "return resp;" in parts[1]:
            new_block = """        // 服务端极速统计，甩锅给前端解析会导致卡死
        if (svg != null) {
            SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
            resp.setPathCount(svgStats.pathCount);
            resp.setNodeCount(svgStats.nodeCount);
            resp.setColorCount(svgStats.colorCount);
            resp.setColors(svgStats.colors);
        }
        return resp;"""
            
            # 替换第一部分里的第一个 return resp; (注意不要替换错位置，通常紧跟着设置字段之后)
            # 为了避免正则误伤，我们只替换第一个出现的位置
            parts[1] = parts[1].replace("return resp;", new_block, 1)
            text = target_anchor.join(parts)
            print("+ 已正确将统计代码插入到 Convert 的返回逻辑中")
        else:
            print("WARN: 找到了 ConvertResponse，但没找到 return resp;")

p.write_text(text, encoding="utf-8")