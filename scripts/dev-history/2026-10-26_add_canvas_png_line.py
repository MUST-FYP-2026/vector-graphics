from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 后端 DTO 扩展 ====================
p_dto = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "stats" / "dto" / "StatsOverview.java"
t_dto = p_dto.read_text(encoding="utf-8")
if "last7DaysCanvasPng" not in t_dto:
    t_dto = t_dto.replace("private List<DailyCount> last7DaysUpscale;", """private List<DailyCount> last7DaysUpscale;
    private List<DailyCount> last7DaysCanvasPng;
    private List<DailyCount> lastMonthsCanvasPng;""")
    p_dto.write_text(t_dto, encoding="utf-8")
    print("+ 后端 DTO 已加入 CanvasPng 字段")

# ==================== 2. 后端 Service 增加统计逻辑 ====================
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "stats" / "service" / "StatsService.java"
t_svc = p_svc.read_text(encoding="utf-8")

# 扩展按天统计
if "last7DaysCanvasPng" not in t_svc:
    # 找到按天循环
    t_svc = t_svc.replace("List<DailyCount> upscaleTrend = new ArrayList<>();", """List<DailyCount> upscaleTrend = new ArrayList<>();
        List<DailyCount> canvasPngTrend = new ArrayList<>();""")
    
    t_svc = t_svc.replace("""            upscaleTrend.add(new DailyCount(d.format(fmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "UPSCALED").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));""", """            upscaleTrend.add(new DailyCount(d.format(fmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "UPSCALED").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            
            // 新增：SVG转PNG（从 files 表查 source = 'canvas'）
            canvasPngTrend.add(new DailyCount(d.format(fmt),
                    fileMapper.selectCount(new LambdaQueryWrapper<FileEntity>()
                            .eq(FileEntity::getSource, "canvas").ge(FileEntity::getCreatedAt, start).lt(FileEntity::getCreatedAt, end))));""")
    
    t_svc = t_svc.replace("r.setLast7DaysUpscale(upscaleTrend);", "r.setLast7DaysUpscale(upscaleTrend);\n        r.setLast7DaysCanvasPng(canvasPngTrend);")

    # 扩展按月统计
    t_svc = t_svc.replace("List<DailyCount> monthsUpscaleTrend = new ArrayList<>();", """List<DailyCount> monthsUpscaleTrend = new ArrayList<>();
        List<DailyCount> monthsCanvasPngTrend = new ArrayList<>();""")
    
    t_svc = t_svc.replace("""            monthsUpscaleTrend.add(new DailyCount(ym.format(monthFmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "UPSCALED").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));""", """            monthsUpscaleTrend.add(new DailyCount(ym.format(monthFmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "UPSCALED").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            
            monthsCanvasPngTrend.add(new DailyCount(ym.format(monthFmt),
                    fileMapper.selectCount(new LambdaQueryWrapper<FileEntity>()
                            .eq(FileEntity::getSource, "canvas").ge(FileEntity::getCreatedAt, start).lt(FileEntity::getCreatedAt, end))));""")
    
    t_svc = t_svc.replace("r.setLastMonthsUpscale(monthsUpscaleTrend);", "r.setLastMonthsUpscale(monthsUpscaleTrend);\n        r.setLastMonthsCanvasPng(monthsCanvasPngTrend);")

    p_svc.write_text(t_svc, encoding="utf-8")
    print("+ 后端 Service 已添加 CanvasPng 的日/月统计逻辑")


# ==================== 3. 前端类型定义 ====================
p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "last7DaysCanvasPng" not in t_types:
    t_types = t_types.replace("last7DaysUpscale?: DailyCount[];", """last7DaysUpscale?: DailyCount[];
  last7DaysCanvasPng?: DailyCount[];
  lastMonthsCanvasPng?: DailyCount[];""")
    p_types.write_text(t_types, encoding="utf-8")
    print("+ 前端 types 类型已补齐")


# ==================== 4. 前端图表组件重写（加入第三条线） ====================
p_banner = base / "frontend" / "src" / "components" / "stats-banner.tsx"
t_banner = p_banner.read_text(encoding="utf-8")

# 4.1 更新图例区
old_legend = """            <div className="flex items-center gap-4 text-xs">
              <Legend color="#f9cf00" label="图片转SVG" />
              <Legend color="#3b82f6" label="AI放大" />
            </div>"""
new_legend = """            <div className="flex items-center gap-4 text-xs">
              <Legend color="#f9cf00" label="图片转SVG" />
              <Legend color="#3b82f6" label="AI放大" />
              <Legend color="#10b981" label="SVG转PNG" />
            </div>"""
if old_legend in t_banner:
    t_banner = t_banner.replace(old_legend, new_legend)
    print("+ 图例已增加 SVG转PNG")

# 4.2 修改 LineChart 内部逻辑（找数据、找最大值、画线、画点）
if "dataCanvasPng" not in t_banner:
    t_banner = t_banner.replace(
        "const dataUpscale = mode === 'day' ? (stats?.last7DaysUpscale ?? []) : (stats?.lastMonthsUpscale ?? []);",
        """const dataUpscale = mode === 'day' ? (stats?.last7DaysUpscale ?? []) : (stats?.lastMonthsUpscale ?? []);
  const dataCanvasPng = mode === 'day' ? (stats?.last7DaysCanvasPng ?? []) : (stats?.lastMonthsCanvasPng ?? []);"""
    )
    
    # 更新 maxVal
    t_banner = t_banner.replace(
        "...dataUpscale.map((d: any) => d.count),",
        "...dataUpscale.map((d: any) => d.count),\n    ...dataCanvasPng.map((d: any) => d.count),"
    )
    
    # 生成路径
    t_banner = t_banner.replace(
        "const pathUpscale = dataUpscale.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataUpscale.length)} ${getY(d.count)}`).join(' ');",
        """const pathUpscale = dataUpscale.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataUpscale.length)} ${getY(d.count)}`).join(' ');
  const pathCanvasPng = dataCanvasPng.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataCanvasPng.length)} ${getY(d.count)}`).join(' ');"""
    )

    # 渲染折线和点 (插在折线2后面)
    old_paths = """        {/* 折线 2：放大 */}
        <path key={`path-upscale-${animKey}`} d={pathUpscale} fill="none" stroke="#3b82f6" strokeWidth="1.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />"""
    new_paths = old_paths + """
        {/* 折线 3：SVG转PNG */}
        <path key={`path-canvas-${animKey}`} d={pathCanvasPng} fill="none" stroke="#10b981" strokeWidth="1.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />"""
    t_banner = t_banner.replace(old_paths, new_paths)

    # 渲染圆点
    old_points = """        {dataUpscale.map((d: any, i: number) => (
          <circle key={`pt-u-${animKey}-${i}`} cx={getX(i, dataUpscale.length)} cy={getY(d.count)} r="2.5" fill="#3b82f6" stroke="#1a1c20" strokeWidth="2" className="point-node" />
        ))}"""
    new_points = old_points + """
        {dataCanvasPng.map((d: any, i: number) => (
          <circle key={`pt-c-${animKey}-${i}`} cx={getX(i, dataCanvasPng.length)} cy={getY(d.count)} r="2.5" fill="#10b981" stroke="#1a1c20" strokeWidth="2" className="point-node" />
        ))}"""
    t_banner = t_banner.replace(old_points, new_points)

    p_banner.write_text(t_banner, encoding="utf-8")
    print("+ 前端折线图已成功加入第三条绿色线")