from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION

out = r'C:\Users\z1804\Desktop\vector-graphics\tests\loadtest\实验记录\本周工作记录.docx'
doc = Document()
sec = doc.sections[0]
sec.top_margin = Inches(0.75)
sec.bottom_margin = Inches(0.75)
sec.left_margin = Inches(0.9)
sec.right_margin = Inches(0.9)

styles = doc.styles
styles['Normal'].font.name = '宋体'
styles['Normal']._element.rPr.rFonts.set('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia', '宋体')
styles['Normal'].font.size = Pt(11)

def para(text='', bold=False, size=None, align=None, space_after=6):
    p = doc.add_paragraph()
    if align is not None:
        p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    r = p.add_run(text)
    r.bold = bold
    r.font.name = '宋体'
    r._element.rPr.rFonts.set('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia', '宋体')
    if size:
        r.font.size = Pt(size)
    return p

para('本周任务总结', bold=True, size=18, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=14)
para('一、本周主要任务', bold=True, size=14, space_after=8)
para('完成转换平台 Exp14～Exp21 阶段性压测，验证接口受理、RabbitMQ 异步消费、SSE 实时推送和 DLQ 基线；搭建并使用 Grafana 监控 CPU、JVM、GC、线程和 HikariCP；修复业务限流 Redis 计数问题；在解除限流和消费者扩容条件下定位异步转换链路瓶颈；整理实验记录、结果文件和成员B汇报材料。')

para('二、完成的工作', bold=True, size=14, space_after=8)
para('项目开发与调优：', bold=True, space_after=4)
para('1）业务限流问题修复：排查发现限流组件使用 JSON 序列化 RedisTemplate 执行 Lua 计数时，Redis 收到的值不是整数，导致限流执行失败并触发 fail-open。将计数操作调整为 StringRedisTemplate 后，登录接口和转换接口能够正确返回业务码 429，验证了限流机制已经恢复。')
para('2）RabbitMQ 消费并发调优：将转换队列消费者从 1 个扩展到 5 个，并将 prefetch 调整为 10。RabbitMQ 管理页面显示 Consumers=5，在约 52 条/秒压力下 Publish 和 Consumer ack 基本平衡，Ready 消息为 0，证明消费者扩容能够提升排空能力。')
para('3）监控体系搭建：启动 Prometheus 和 Grafana，导入 Spring Boot APM Dashboard，实现对系统 CPU、进程 CPU、JVM Heap、Non-Heap、GC、线程数和 HikariCP 连接池的可视化观察，为压测结果提供资源层证据。')

para('压测实验与结果分析：', bold=True, space_after=4)
para('1）基础业务链路验证：Exp14～Exp16 验证转换任务提交、RabbitMQ 消息流转和 Locust 交叉验证。Locust 共完成 61 次请求，平均响应时间 29.74 ms，P95 为 33 ms，失败数为 0。')
para('2）SSE 与网络链路验证：Exp17～Exp18 使用 Wireshark 和 SSE 测试验证 TCP 建连、HTTP POST、200 响应以及任务完成事件推送。Exp18 完成 55 次端到端流程，失败数为 0，端到端耗时平均约 301 ms，P95 约 390 ms。')
para('3）资源瓶颈定位：Exp19 通过 Grafana 观察到系统 CPU 峰值约 66%，应用进程 CPU 峰值约 23%，内存和 GC 未出现明显异常；HikariCP 活动连接数达到 30，Pending 连接约 60，说明连接池和异步处理链路存在竞争。')
para('4）解除限流高压测试：Exp21 在关闭转换接口限流后进行高压测试。5 个消费者、约 100/s 压力下，k6 业务成功率仍为 100%，但 RabbitMQ Ready 达到 15,641，Publish 约 75/s，Consumer ack 约 3.4/s，Consumer capacity 为 0%，明确定位出转换消费者及下游矢量化处理能力不足的问题。')

para('文档与汇报材料：', bold=True, space_after=4)
para('1）整理成员B业务结果与瓶颈分析文档，将接口、队列、SSE、Grafana、DLQ和高压测试按业务链路重新组织。')
para('2）补充 Exp15、Exp16、Exp18、Exp19、Exp20 和 Exp21 的实验总结，明确记录实验目的、参数、结果证据和结论。')
para('3）完成成员B约七分钟演讲稿，突出“入口接收能力较强、异步消费者处理能力不足”的核心结论，并准备 RabbitMQ、Grafana、Locust 和 Wireshark 图片作为汇报证据。')

para('三、下周计划', bold=True, size=14, space_after=8)
para('项目开发：', bold=True, space_after=4)
para('1）继续拆解矢量化处理服务的耗时，确认瓶颈来自 Python 算力、文件读写、数据库操作还是消费者线程配置。')
para('2）根据 Exp21 的积压结果，评估消费者并发、prefetch 和下游服务并行度的合理组合，避免单纯增加消费者造成资源争抢。')
para('3）完善限流、队列积压和服务异常的监控告警，形成可用于生产环境的保护策略。')
para('实验与报告：', bold=True, space_after=4)
para('1）补齐 Exp21 的 Grafana、RabbitMQ 和 k6 结果文件路径，统一实验编号、测试参数和结论。')
para('2）区分已完成实验与后续计划，避免将未实际复测的 Exp25～Exp27 作为最终实验结论。')
para('3）完成成员B文档和演讲稿的最终校对，确保每个实验都有对应截图、数据和解释。')

para('四、团队进展', bold=True, size=14, space_after=8)
para('本周团队完成了从接口验证到异步处理瓶颈定位的完整压测闭环。通过 k6、Locust、RabbitMQ Management、Grafana 和 Wireshark 等工具，分别从业务、消息、网络和资源层面对系统进行了验证。测试结果表明，系统在低压力下接口和异步链路运行正常；解除限流并提高压力后，HTTP 接入层仍能保持较高成功率，但 RabbitMQ 转换队列会快速积压，说明当前主要瓶颈位于转换消费者及其下游矢量化服务。下一步将围绕消费者并行度、下游算力和生产环境保护策略继续优化。')

doc.save(out)
print(out)
