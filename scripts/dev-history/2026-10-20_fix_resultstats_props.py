from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

bad_start = """export function ResultStats({
  const [svgStats, setSvgStats] = useState<SvgStatsLocal | null>(null);"""

good_start = """export function ResultStats({
  result,
  variant = 'svg',
  file,
  engine,
  modeLabel,
  inputInfo,
}: ResultStatsProps) {
  const [svgStats, setSvgStats] = useState<SvgStatsLocal | null>(null);"""

if bad_start in text:
    text = text.replace(bad_start, good_start)
    p.write_text(text, encoding="utf-8")
    print("OK: 成功补回 ResultStats 的参数解构")
else:
    print("WARN: 未找到损坏的代码开头，请检查第 365 行附近")