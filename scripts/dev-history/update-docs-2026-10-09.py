# -*- coding: utf-8 -*-
"""
一次性文档更新脚本（2026-10-09）：SuperSVG 云 GPU 矢量化接入
用法：在项目根目录执行 python scripts/dev-history/update-docs-2026-10-09.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DOCS = ROOT / "docs"


def append(fname, text):
    p = DOCS / fname
    with open(p, "r", encoding="utf-8") as f:
        existing = f.read()
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(existing)
        if not existing.endswith("\n"):
            f.write("\n")
        f.write(text)
    print("OK:", fname)


# =========================================================
# 10-模块开发进度.md（替换 + 追加）
# =========================================================
p10 = DOCS / "10-模块开发进度.md"
with open(p10, "r", encoding="utf-8") as f:
    c10 = f.read()

# 1) 头部最后更新日期
old_date = "最后更新：2026-09-25"
new_date = "最后更新：2026-10-09"
if old_date in c10:
    c10 = c10.replace(old_date, new_date)
    print("REPLACED: 10 头部日期")
else:
    print("WARN: 未找到头部日期，可能已改过")

# 2) 总览表新增一行
old_row = "| Real-ESRGAN 超分 | ✅ | ✅ | ✅ 完成（GPU 检测待补） |"
new_row = (
    old_row + "\n"
    "| SuperSVG 云 GPU 矢量化 | ✅ | ✅ | 🟡 代码完成，云机服务待部署 |"
)
if old_row in c10:
    c10 = c10.replace(old_row, new_row)
    print("REPLACED: 10 总览表")
else:
    print("WARN: 未找到总览表旧行")

# 3) 待实现清单状态
old_todo = "| SuperSVG（GPU 高质量） | ❌ |"
new_todo = "| SuperSVG（GPU 高质量） | 🟡 后端/前端已接入，云机待部署 |"
if old_todo in c10:
    c10 = c10.replace(old_todo, new_todo)
    print("REPLACED: 10 待实现清单")
else:
    print("WARN: 未找到待实现清单旧行")

appendix10 = r"""

---

## 附录：2026-10-09 SuperSVG 云 GPU 矢量化接入

### 一、总览表更新

| 模块 | 后端 | 前端 | 状态 |
|---|---|---|---|
| SuperSVG 云 GPU 矢量化 | ✅ | ✅ | 🟡 代码完成，云机服务待部署 |

### 二、方案说明

SuperSVG 需要 CUDA + pydiffvg 编译，本机（Windows + RTX 5060）踩坑较多，
改为**租用 AutoDL 云机（RTX 4090D 24G）**运行推理，本机 Web 平台通过
**端口转发隧道**调用，平台本身不迁移。

```
浏览器（Next.js 3000）
    ↓ HTTP + JWT
Spring Boot 后端（8080）
    ├─ VTracer   → VectorizerClient  → 本机 vectorizer（8000，CPU，秒级）
    ├─ SuperSVG  → SupersvgClient    → 隧道 → 云机 supersvg-service（8002，GPU，分钟级）
    └─ ESRG  超分 → EsrganClient     → 本机 esrgan-service（8001）
```

### 三、明细

| 项 | 状态 |
|---|---|
| supersvg-service（FastAPI，:8002） | ✅ 代码完成 |
| 子进程调用官方 inference.py（不改论文源码） | ✅ |
| SupersvgProperties / SupersvgClient | ✅ |
| ConversionService 抽出 SvgProducer 复用流程 | ✅ |
| POST /api/conversions/convert-supersvg | ✅ |
| GET /api/conversions/supersvg/health | ✅ |
| 前端引擎选择器（VTracer / SuperSVG） | ✅ |
| 前端档位随引擎切换 | ✅ |
| 前端 GPU 就绪探测 + 禁用按钮 | ✅ |
| **AutoDL 上编译 pydiffvg** | ❌ **阻塞中** |
| **云机部署并跑通推理** | ❌ 待编译完成后做 |

### 四、阻塞项

| # | 问题 | 状态 |
|---|---|---|
| 1 | 无卡模式下 `torch.cuda.is_available()` 为 False，diffvg 会被编成无 CUDA 版 | 需 `DIFFVG_CUDA=1` 且正常模式开机编译 |
| 2 | CMake 4.x 移除 `FindCUDA`，diffvg 的 `find_package(CUDA 10 REQUIRED)` 报错 | 装 `cmake<4` |
| 3 | Python 3.7 的 torch 不支持 Ada（sm_89） | 改用 py3.8 + torch 2.0.1+cu118 |
| 4 | `CMakeLists.txt` 的 `FindPythonLibs` 找不到 conda python | 改用 `Python_INCLUDE_DIRS` |
| 5 | 未加 `-gencode=arch=compute_89,code=sm_89` 会报 no kernel image | 已在 CMakeLists 追加该 flag |
"""

if not c10.endswith("\n"):
    c10 += "\n"
c10 += appendix10

with open(p10, "w", encoding="utf-8", newline="\n") as f:
    f.write(c10)
print("OK: 10-模块开发进度.md")


# =========================================================
# 05-接口文档.md
# =========================================================
append("05-接口文档.md", r"""

---

## 附录：2026-10-09 SuperSVG 接口

### POST /api/conversions/convert-supersvg（后端，需鉴权）

**Content-Type**：multipart/form-data

**表单字段**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| file | File | 是 | 图片，PNG / JPG / WebP，最大 10MB |
| params | String | 否 | JSON 字符串，如 `{"path_num":1000}` |

**params 可用字段**

| 字段 | 默认 | 范围 | 说明 |
|---|---|---|---|
| path_num | 1000 | 1-5000 | 目标 SVG 路径数 |
| optimize_iter | 0 | 0-200 | 渲染后微调迭代次数 |
| refine_paths_per_segment | 8 | 1-64 | 每个超像素的 refine 路径数 |
| refine_batch_size | 64 | 1-256 | refine 批大小 |
| device | cuda | — | cuda / cpu |

**成功响应**

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "conversionId": 1,
    "fileId": 2,
    "status": "success",
    "svgUrl": "/static/uploads/2026/10/a.svg",
    "originalUrl": "/static/uploads/2026/10/a.png",
    "width": 512,
    "height": 512,
    "message": "转换成功"
  }
}
```

**失败响应**：与 `/convert` 一致，HTTP 200 + code 0，失败信息在 `data.status` 与 `data.message`。
云机关机 / 隧道未建立时 message 前缀为 `网络异常：无法连接 GPU 转换服务…`。

---

### GET /api/conversions/supersvg/health（后端，需鉴权）

**成功响应**

```json
{
  "code": 0,
  "message": "ok",
  "data": { "available": true }
}
```

云机不可用时 `available` 为 false，不抛异常。

---

### supersvg-service 接口（端口 8002，云机）

**GET /api/health**

```json
{
  "status": "ok",
  "service": "SuperSVG Service",
  "version": "0.1.0",
  "gpu": "NVIDIA GeForce RTX 4090D",
  "pydiffvg": true
}
```

**POST /api/vectorize**

**Content-Type**：multipart/form-data

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| file | File | 是 | 图片 |
| params | String | 否 | 同上的 SuperSVG 参数 JSON |

**成功响应**（契约与 vectorizer 服务保持一致）

```json
{
  "success": true,
  "svg": "<svg ...>...</svg>",
  "width": 512,
  "height": 512,
  "elapsed_ms": 123456
}
```

**Swagger UI**：http://localhost:8002/docs（隧道打通后本机可访问）
""")


# =========================================================
# 01-技术栈与环境.md
# =========================================================
append("01-技术栈与环境.md", r"""

---

## 附录：2026-10-09 SuperSVG 云 GPU 接入

### 端口占用（补充）

| 端口 | 服务 | 位置 | 状态 |
|---|---|---|---|
| 3000 | Next.js 前端 | 本机 | 运行中 |
| 8000 | vectorizer（图片转 SVG，VTracer） | 本机 | 运行中 |
| 8001 | esrgan-service（图片超分） | 本机 | 运行中 |
| **8002** | **supersvg-service（SuperSVG 矢量化）** | **云机，经隧道映射** | **代码完成，待部署** |
| 8080 | Spring Boot 后端 | 本机 | 运行中 |
| 3306 | MySQL | 本机 | 运行中 |
| 6379 | Redis | 本机 | 已配置未使用 |
| 5672 / 15672 | RabbitMQ | 本机 | 已配置未使用 |

### 后端应用配置新增

application-dev.yml：

```yaml
app:
  supersvg:
    base-url: ${SUPERSVG_URL:http://localhost:8002}
    timeout-ms: 1800000
    health-timeout-ms: 5000
```

SupersvgProperties 默认值：

| 参数 | 默认 | 说明 |
|---|---|---|
| baseUrl | http://localhost:8002 | 云机服务地址（经隧道映射到本机） |
| timeoutMs | 1800000 | 转换超时 30 分钟（SuperSVG 较慢） |
| healthTimeoutMs | 5000 | 健康检查超时 5 秒 |

### 云机环境（AutoDL）

| 项 | 值 |
|---|---|
| GPU | RTX 4090D 24G（Ada，sm_89） |
| 镜像 | Miniconda / conda3 / Python 3.10 / CUDA 11.8 / Ubuntu 22.04 |
| conda 环境 | `svg`（Python 3.8 + torch 2.0.1+cu118） |
| 代码目录 | `/root/autodl-tmp/SVG/SuperSVG-master` |
| 服务目录 | `/root/autodl-tmp/SVG/supersvg-service` |

### 隧道建立

图形化：VS Code Remote-SSH 连上云机 → 「端口」面板转发 8002。

命令行：

```bash
ssh -N -L 8002:127.0.0.1:8002 -p <AutoDL端口> root@<AutoDL主机>
```

### 云机启动服务

```bash
conda activate svg
cd /root/autodl-tmp/SVG/supersvg-service
pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
nohup uvicorn app.main:app --host 127.0.0.1 --port 8002 > /root/autodl-tmp/supersvg.log 2>&1 &
curl http://127.0.0.1:8002/api/health
```
""")


# =========================================================
# 04-开发过程-文件级别.md
# =========================================================
append("04-开发过程-文件级别.md", r"""

---

## 附录：2026-10-09 SuperSVG 接入（文件级别）

### 新增：supersvg-service（云端，部署到 AutoDL）

| 文件 | 作用 |
|---|---|
| requirements.txt | fastapi / uvicorn / python-multipart / pydantic / Pillow |
| app/main.py | FastAPI 入口，端口 8002，CORS 放开 3000 / 8080 |
| app/core/config.py | `supersvg_home` / `python_bin` / `path_num` / `infer_timeout_s` 等 |
| app/api/schemas.py | `SuperSvgParams`、`VectorizeResponse`（与 vectorizer 契约一致）、`HealthResponse` |
| app/api/routes.py | `GET /api/health`、`POST /api/vectorize` |
| app/services/supersvg_engine.py | 子进程调官方 `inference.py`，从输出目录读回 SVG |

### 新增：后端

| 文件 | 作用 |
|---|---|
| infrastructure/supersvg/SupersvgProperties.java | 绑定 `app.supersvg.*` |
| infrastructure/supersvg/SupersvgClient.java | WebClient multipart 调用 + `isAvailable()` 健康探测 |

### 修改：后端

| 文件 | 改动 |
|---|---|
| modules/conversion/service/ConversionService.java | +34 −1。抽出 `SvgProducer` 函数式接口；`convert()` 与新增 `convertSupersvg()` 共用落库/清洗/存储流程；新增 `isSupersvgAvailable()` |
| modules/conversion/controller/ConversionController.java | +24。新增 `POST /convert-supersvg`、`GET /supersvg/health` |
| resources/application-dev.yml | +5。新增 `app.supersvg` |
| resources/application-prod.yml | +4。新增 `app.supersvg`，走 `SUPERSVG_URL` |

### 修改：前端

| 文件 | 改动 |
|---|---|
| lib/api/conversion.ts | +35。新增 `ConvertEngine`、`convertImageSuperSvg()`、`checkSupersvgHealth()` |
| app/(main)/tools/image-to-svg/page.tsx | +159 −7。引擎选择器；档位随引擎切换；GPU 就绪探测与提示；徽章联动 |

### 设计要点

1. **不改论文源码**：引擎用「临时目录 + 子进程 `python inference.py --input_path … --output_dir …` + 读回 `*.svg`」对接，
   依据是 `inference.py:447` 会把结果写到 `output_dir/{stem}.svg`。
2. **响应契约复用**：supersvg-service 的 `VectorizeResponse` 与 vectorizer 完全一致，
   因此 Java 端 `SupersvgClient` 可直接沿用现有解析与异常分类（网络异常 / 服务繁忙 / 服务返回错误 / 服务内部异常）。
3. **流程复用**：`ConversionService` 用 `SvgProducer` 抽象掉差异，两个引擎共用校验、落库、SVG 清洗、存储、宽高解析。
""")


# =========================================================
# 02-开发过程.md
# =========================================================
append("02-开发过程.md", r"""

---

## 附录：2026-10-09 SuperSVG 云 GPU 接入

### 背景

本机 Windows + RTX 5060 编译 diffvg / pydiffvg 反复踩坑（CUDA 工具链、MSVC、py3.7 与 Ada 架构不兼容）。
改为**算法跑云机、平台留本机**的方案：租 AutoDL RTX 4090D，本机平台经隧道调用。

这样避免了整个 Web 平台（MySQL / Redis / RabbitMQ / JDK / Node）向 Linux 迁移。

### 数据流更新

```
浏览器（Next.js 3000）
    ↓ HTTP + JWT
Spring Boot 后端 8080
    ├─ 文件 → backend/data/uploads/
    ├─ 数据库 → MySQL
    ├─ 图片转 SVG（VTracer）  → VectorizerClient → vectorizer（8000，本机 CPU）
    ├─ 图片转 SVG（SuperSVG） → SupersvgClient   → 隧道 → supersvg-service（8002，云机 GPU）
    └─ 图片超分               → EsrganClient     → esrgan-service（8001，本机）
```

### 前端交互

转换页新增**引擎选择器**：

- `VTracer 本机 CPU · 秒级` → 保留原三档精度（标准 / 高精度 / 超高清）
- `SuperSVG 云 GPU · 分钟级` → 换为三档 `path_num`（精简 500 / 标准 1000 / 精细 2000）

切到 SuperSVG 时自动调 `/api/conversions/supersvg/health`：
在线显示绿色 ✓ 与预计耗时；离线则**禁用转换按钮**并提示「请先开机 AutoDL 实例并建立 8002 隧道」。

### 未完成

云机侧 `pydiffvg` 尚未编译成功，SuperSVG 端到端链路未跑通。
""")

print()
print("全部文档已更新")
