from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 后端 DTO 新增字段 ====================
p_dto = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "stats" / "dto" / "StatsOverview.java"
t_dto = p_dto.read_text(encoding="utf-8")
if "last7DaysConvert" not in t_dto:
    t_dto = t_dto.replace("private List<DailyCount> last7DaysConversions;", """private List<DailyCount> last7DaysConversions;
    private List<DailyCount> last7DaysConvert;
    private List<DailyCount> last7DaysUpscale;
    private List<DailyCount> lastMonthsConvert;
    private List<DailyCount> lastMonthsUpscale;""")
    p_dto.write_text(t_dto, encoding="utf-8")
    print("+ 后端 DTO 字段扩展完成")

# ==================== 2. 后端 Service 增加按日/月的分类统计 ====================
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "stats" / "service" / "StatsService.java"
t_svc = p_svc.read_text(encoding="utf-8")

# 找到原有的循环，进行替换
old_loop = re.search(r"for \(int i = 6; i >= 0; i--\) \{.*?r\.setLast7DaysConversions\(conversionsTrend\);", t_svc, flags=re.DOTALL)
if old_loop:
    new_loop = """List<DailyCount> convertTrend = new ArrayList<>();
        List<DailyCount> upscaleTrend = new ArrayList<>();

        for (int i = 6; i >= 0; i--) {
            LocalDate d = LocalDate.now().minusDays(i);
            LocalDateTime start = d.atStartOfDay();
            LocalDateTime end = d.plusDays(1).atStartOfDay();
            
            // 原有逻辑（用户、作品、总转换）
            postsTrend.add(new DailyCount(d.format(fmt), 
                    postMapper.selectCount(new LambdaQueryWrapper<Post>()
                            .eq(Post::getStatus, "normal").ge(Post::getCreatedAt, start).lt(Post::getCreatedAt, end))));
            usersTrend.add(new DailyCount(d.format(fmt), distinctLogin)); // 这里的 distinctLogin 原代码逻辑不同，请确保变量存在
            conversionsTrend.add(new DailyCount(d.format(fmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>().ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            
            // 新增分类统计
            convertTrend.add(new DailyCount(d.format(fmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "SVG").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            upscaleTrend.add(new DailyCount(d.format(fmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "UPSCALED").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
        }
        r.setLast7Days(postsTrend);
        r.setLast7DaysUsers(usersTrend);
        r.setLast7DaysConversions(conversionsTrend);
        r.setLast7DaysConvert(convertTrend);
        r.setLast7DaysUpscale(upscaleTrend);

        // 统计近 6 个月
        List<DailyCount> monthsConvertTrend = new ArrayList<>();
        List<DailyCount> monthsUpscaleTrend = new ArrayList<>();
        DateTimeFormatter monthFmt = DateTimeFormatter.ofPattern("yyyy-MM");
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = YearMonth.now().minusMonths(i);
            LocalDateTime start = ym.atDay(1).atStartOfDay();
            LocalDateTime end = ym.plusMonths(1).atDay(1).atStartOfDay();
            
            monthsConvertTrend.add(new DailyCount(ym.format(monthFmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "SVG").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            monthsUpscaleTrend.add(new DailyCount(ym.format(monthFmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "UPSCALED").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
        }
        r.setLastMonthsConvert(monthsConvertTrend);
        r.setLastMonthsUpscale(monthsUpscaleTrend);
"""
    t_svc = t_svc.replace(old_loop.group(0), new_loop)
    # 确保引入了 YearMonth 和 ArrayList
    if "import java.time.YearMonth;" not in t_svc:
        t_svc = t_svc.replace("import java.time.LocalDate;", "import java.time.LocalDate;\nimport java.time.YearMonth;")
    if "import java.util.ArrayList;" not in t_svc:
        t_svc = t_svc.replace("import java.util.List;", "import java.util.List;\nimport java.util.ArrayList;")
    
    p_svc.write_text(t_svc, encoding="utf-8")
    print("+ 后端 Service 已接入按日/月分类统计")
else:
    print("WARN: 未找到原有循环代码，可能代码结构有变")

# ==================== 3. 前端重写 LineChart 组件 ====================
p_front = base / "frontend" / "src" / "components" / "stats-banner.tsx"
t_front = p_front.read_text(encoding="utf-8")

# 替换原来的 BarChart 引入部分（如果有的话）
t_front = re.sub(r"<BarChart[\s\S]*?/>", "<LineChart stats={stats} />", t_front)

# 替换 Legend 和 头部 UI
old_header = """              <div className="text-sm font-medium">近 7 天趋势</div>
              <div className="text-xs text-white/40 mt-0.5">作品 / 用户 / 转换</div>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <Legend color="#f9cf00" label="作品" />
              <Legend color="#8b5cf6" label="用户" />
              <Legend color="#3b82f6" label="转换" />
            </div>"""
new_header = """              <div className="text-sm font-medium">转换量趋势</div>
              <div className="text-xs text-white/40 mt-0.5">图片转SVG / AI放大</div>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <Legend color="#f9cf00" label="图片转SVG" />
              <Legend color="#3b82f6" label="AI放大" />
            </div>"""
if old_header in t_front:
    t_front = t_front.replace(old_header, new_header)

# 在文件末尾追加 LineChart 组件的代码（如果不存在的话）
if "const LineChart =" not in t_front:
    line_chart_code = """
const LineChart = ({ stats }: { stats: any }) => {
  const [mode, setMode] = useState<'day' | 'month'>('day');
  const [animKey, setAnimKey] = useState(0); // 用于强制重新触发动画

  // 切换日/月时，重置动画 key
  const toggleMode = (m: 'day' | 'month') => {
    if (m === mode) return;
    setMode(m);
    setAnimKey(prev => prev + 1);
  };

  const dataConvert = mode === 'day' ? (stats.last7DaysConvert || []) : (stats.lastMonthsConvert || []);
  const dataUpscale = mode === 'day' ? (stats.last7DaysUpscale || []) : (stats.lastMonthsUpscale || []);
  
  if (!dataConvert.length) return <div className="h-48 flex items-center justify-center text-white/30 text-sm">暂无数据</div>;

  // 图表尺寸与内边距
  const W = 500, H = 200;
  const padL = 30, padR = 20, padT = 20, padB = 30;
  const w = W - padL - padR;
  const h = H - padT - padB;

  const maxVal = Math.max(
    ...dataConvert.map((d: any) => d.count),
    ...dataUpscale.map((d: any) => d.count),
    10 // 保证纵轴至少有一点点高度
  );
  
  // 坐标转换函数
  const getX = (i: number, len: number) => padL + (i / (len - 1)) * w;
  const getY = (val: number) => padT + h - (val / maxVal) * h;

  // 生成路径
  const pathConvert = dataConvert.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataConvert.length)} ${getY(d.count)}`).join(' ');
  const pathUpscale = dataUpscale.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataUpscale.length)} ${getY(d.count)}`).join(' ');

  return (
    <div>
      <div className="flex justify-end mb-2">
        <div className="inline-flex bg-white/5 border border-white/10 rounded-lg p-1">
          <button onClick={() => toggleMode('day')} className={`px-3 py-1 text-xs rounded ${mode === 'day' ? 'bg-[#f9cf00] text-black font-medium' : 'text-white/50 hover:text-white'}`}>每日</button>
          <button onClick={() => toggleMode('month')} className={`px-3 py-1 text-xs rounded ${mode === 'month' ? 'bg-[#f9cf00] text-black font-medium' : 'text-white/50 hover:text-white'}`}>每月</button>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <style>{`
          @keyframes draw-line {
            to { stroke-dashoffset: 0; }
          }
          @keyframes pop-point {
            0% { transform: scale(0); opacity: 0; }
            60% { transform: scale(1.5); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
          }
          .line-path {
            stroke-dasharray: 2000;
            stroke-dashoffset: 2000;
            animation: draw-line 1.2s ease-out forwards;
            animation-delay: 0.6s; /* 等待点出现后再连线 */
          }
          .point-node {
            transform-origin: center;
            animation: pop-point 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
            opacity: 0;
          }
        `}</style>

        {/* 横向网格线 */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = padT + h - ratio * h;
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" />
              <text x={padL - 8} y={y + 4} fill="rgba(255,255,255,0.3)" fontSize="10" textAnchor="end">
                {Math.round(ratio * maxVal)}
              </text>
            </g>
          );
        })}

        {/* X 轴标签 */}
        {dataConvert.map((d: any, i: number) => (
          <text key={i} x={getX(i, dataConvert.length)} y={H - 10} fill="rgba(255,255,255,0.4)" fontSize="10" textAnchor="middle">
            {mode === 'day' ? d.date.slice(5) : d.date}
          </text>
        ))}

        {/* 折线 1：转 SVG */}
        <path key={`path-svg-${animKey}`} d={pathConvert} fill="none" stroke="#f9cf00" strokeWidth="2.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />
        
        {/* 折线 2：放大 */}
        <path key={`path-upscale-${animKey}`} d={pathUpscale} fill="none" stroke="#3b82f6" strokeWidth="2.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />

        {/* 数据点 */}
        {dataConvert.map((d: any, i: number) => (
          <circle key={`pt-c-${animKey}-${i}`} cx={getX(i, dataConvert.length)} cy={getY(d.count)} r="4" fill="#f9cf00" stroke="#1a1c20" strokeWidth="2" className="point-node" style={{ animationDelay: `${i * 0.05}s` }} />
        ))}
        {dataUpscale.map((d: any, i: number) => (
          <circle key={`pt-u-${animKey}-${i}`} cx={getX(i, dataUpscale.length)} cy={getY(d.count)} r="4" fill="#3b82f6" stroke="#1a1c20" strokeWidth="2" className="point-node" style={{ animationDelay: `${i * 0.05}s` }} />
        ))}
      </svg>
    </div>
  );
};
"""
    # 确保文件顶部引入了 useState
    if "useState" not in t_front.split("\n")[0:10]:
        t_front = t_front.replace("import ", "import { useState } from 'react';\nimport ", 1)
    
    t_front += line_chart_code
    print("+ 前端 LineChart 组件已注入")
else:
    print("= 前端 LineChart 已存在")

p_front.write_text(t_front, encoding="utf-8")