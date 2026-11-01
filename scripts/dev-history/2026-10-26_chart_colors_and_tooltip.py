from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\stats-banner.tsx")
text = p.read_text(encoding="utf-8")

# 1. 更新图例颜色
text = text.replace('label="图片转SVG" color="#f9cf00"', 'label="图片转SVG" color="#FFD60A"')
text = text.replace('label="图片转SVG" color="#F9CF00"', 'label="图片转SVG" color="#FFD60A"')
text = text.replace('label="AI放大" color="#3b82f6"', 'label="AI放大" color="#38BDF8"')
text = text.replace('label="SVG转PNG" color="#10b981"', 'label="SVG转PNG" color="#34D399"')

# 2. 整体替换 LineChart 组件，加入悬停状态和新颜色
pattern = r"const LineChart = \(\{ stats \}: \{ stats: any \}\) => \{.*?(?=const Legend|\Z)"
match = re.search(pattern, text, flags=re.DOTALL)
if match:
    new_chart = """const LineChart = ({ stats }: { stats: any }) => {
  const [mode, setMode] = useState<'day' | 'month'>('day');
  const [animKey, setAnimKey] = useState(0);
  const [hovered, setHovered] = useState<{ x: number, y: number, val: number, date: string, color: string } | null>(null);

  const toggleMode = (m: 'day' | 'month') => {
    if (m === mode) return;
    setMode(m);
    setAnimKey(prev => prev + 1);
    setHovered(null);
  };

  const dataConvert = mode === 'day' ? (stats?.last7DaysConvert ?? []) : (stats?.lastMonthsConvert ?? []);
  const dataUpscale = mode === 'day' ? (stats?.last7DaysUpscale ?? []) : (stats?.lastMonthsUpscale ?? []);
  const dataCanvasPng = mode === 'day' ? (stats?.last7DaysCanvasPng ?? []) : (stats?.lastMonthsCanvasPng ?? []);
  
  if (!dataConvert.length) return <div className="h-48 flex items-center justify-center text-white/30 text-sm">暂无数据</div>;

  const W = 500, H = 200;
  const padL = 30, padR = 20, padT = 20, padB = 40;
  const w = W - padL - padR;
  const h = H - padT - padB;

  const maxVal = Math.max(
    ...dataConvert.map((d: any) => d.count),
    ...dataUpscale.map((d: any) => d.count),
    ...dataCanvasPng.map((d: any) => d.count),
    10
  );
  
  const getX = (i: number, len: number) => padL + (i / (len - 1)) * w;
  const getY = (val: number) => padT + h - (val / maxVal) * h;

  const pathConvert = dataConvert.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataConvert.length)} ${getY(d.count)}`).join(' ');
  const pathUpscale = dataUpscale.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataUpscale.length)} ${getY(d.count)}`).join(' ');
  const pathCanvasPng = dataCanvasPng.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataCanvasPng.length)} ${getY(d.count)}`).join(' ');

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
            from { stroke-dashoffset: 2000; }
            to { stroke-dashoffset: 0; }
          }
          @keyframes fade-in {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          .line-path {
            stroke-dasharray: 2000;
            animation: draw-line 0.8s ease-out forwards;
            animation-delay: 0.4s;
          }
          .point-node {
            animation: fade-in 0.2s ease-out forwards;
            opacity: 0;
          }
        `}</style>

        {/* 网格线 */}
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

        <line x1={padL} y1={padT + h} x2={W - padR} y2={padT + h} stroke="rgba(255,255,255,0.1)" />

        {dataConvert.map((d: any, i: number) => (
          <text key={i} x={getX(i, dataConvert.length)} y={H - 8} fill="rgba(255,255,255,0.5)" fontSize="10" textAnchor="middle">
            {d.date}
          </text>
        ))}

        {/* 折线 */}
        <path key={`path-svg-${animKey}`} d={pathConvert} fill="none" stroke="#FFD60A" strokeWidth="1.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />
        <path key={`path-upscale-${animKey}`} d={pathUpscale} fill="none" stroke="#38BDF8" strokeWidth="1.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />
        <path key={`path-canvas-${animKey}`} d={pathCanvasPng} fill="none" stroke="#34D399" strokeWidth="1.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />

        {/* 数据点与交互热区 */}
        {dataConvert.map((d: any, i: number) => (
          <g key={`pt-c-${animKey}-${i}`}>
            <circle cx={getX(i, dataConvert.length)} cy={getY(d.count)} r="2.5" fill="#FFD60A" stroke="#1a1c20" strokeWidth="2" className="point-node" />
            <circle 
              cx={getX(i, dataConvert.length)} cy={getY(d.count)} r="12" fill="transparent" className="cursor-pointer"
              onMouseEnter={() => setHovered({ x: getX(i, dataConvert.length), y: getY(d.count), val: d.count, date: d.date, color: '#FFD60A' })}
              onMouseLeave={() => setHovered(null)}
            />
          </g>
        ))}
        {dataUpscale.map((d: any, i: number) => (
          <g key={`pt-u-${animKey}-${i}`}>
            <circle cx={getX(i, dataUpscale.length)} cy={getY(d.count)} r="2.5" fill="#38BDF8" stroke="#1a1c20" strokeWidth="2" className="point-node" />
            <circle 
              cx={getX(i, dataUpscale.length)} cy={getY(d.count)} r="12" fill="transparent" className="cursor-pointer"
              onMouseEnter={() => setHovered({ x: getX(i, dataUpscale.length), y: getY(d.count), val: d.count, date: d.date, color: '#38BDF8' })}
              onMouseLeave={() => setHovered(null)}
            />
          </g>
        ))}
        {dataCanvasPng.map((d: any, i: number) => (
          <g key={`pt-cp-${animKey}-${i}`}>
            <circle cx={getX(i, dataCanvasPng.length)} cy={getY(d.count)} r="2.5" fill="#34D399" stroke="#1a1c20" strokeWidth="2" className="point-node" />
            <circle 
              cx={getX(i, dataCanvasPng.length)} cy={getY(d.count)} r="12" fill="transparent" className="cursor-pointer"
              onMouseEnter={() => setHovered({ x: getX(i, dataCanvasPng.length), y: getY(d.count), val: d.count, date: d.date, color: '#34D399' })}
              onMouseLeave={() => setHovered(null)}
            />
          </g>
        ))}

        {/* 悬浮提示框 Tooltip */}
        {hovered && (
          <g className="pointer-events-none">
            <rect 
              x={Math.max(padL, Math.min(hovered.x - 35, W - padR - 70))} 
              y={Math.max(5, hovered.y - 45)} 
              width="70" height="32" rx="4" 
              fill="#1a1c20" stroke="rgba(255,255,255,0.2)" 
            />
            <text 
              x={Math.max(padL + 35, Math.min(hovered.x, W - padR - 35))} 
              y={Math.max(17, hovered.y - 33)} 
              fill="rgba(255,255,255,0.6)" fontSize="10" textAnchor="middle"
            >
              {hovered.date}
            </text>
            <text 
              x={Math.max(padL + 35, Math.min(hovered.x, W - padR - 35))} 
              y={Math.max(30, hovered.y - 20)} 
              fill={hovered.color} fontSize="13" fontWeight="bold" textAnchor="middle"
            >
              {hovered.val}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};

"""
    text = text.replace(match.group(0), new_chart)
    p.write_text(text, encoding="utf-8")
    print("✅ 已成功替换 LineChart 组件，升级了颜色和悬浮 Tooltip")
else:
    print("WARN: 未匹配到 LineChart 组件")