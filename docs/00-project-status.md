# 项目当前状态

> **AI 新会话第一份必读文档。** 读完这份即可开始工作，需要细节时再查其他文档。

**最后更新**：2026-09-25

---

## 一、一句话定位

图片转 SVG + 图片超分 + 社区分享的 Web 平台。

---

## 二、项目根目录

```
C:\Users\z1804\Desktop\vector-graphics
```

Windows 路径，中划线，全小写。

---

## 三、技术栈与端口

| 层 | 技术 | 端口 |
|---|---|---|
| 前端 | Next.js 16 + React 19 + Tailwind 4 + Zustand + TanStack Query | 3000 |
| 后端 | Spring Boot 3.3.5 + Java 21 + MyBatis-Plus + Flyway + JWT | 8080 |
| 矢量化 | Python 3.11 + FastAPI + VTracer | 8000 |
| 超分 | Python 3.11 + FastAPI + PyTorch + Real-ESRGAN | 8001 |
| 中间件 | MySQL 8.0 + Redis 7 + RabbitMQ 3 | 3306 / 6379 / 5672 |

---

## 四、启动方式

```powershell
cd C:\Users\z1804\Desktop\vector-graphics
node scripts/start-dev.js
```

脚本依次启动：vectorizer（8000）→ esrgan（8001）→ backend（8080）→ frontend（3000）。

Docker 中间件需先启动：

```powershell
cd C:\Users\z1804\Desktop\vector-graphics
docker compose up -d
```

---

## 五、数据库账号（重要）

| 项 | 值 |
|---|---|
| Host | localhost:3306 |
| Database | vector_graphics |
| **Username** | **znyh** |
| **Password** | **Znyh617617** |
| Root Password | root |

**注意**：MySQL 账号是 `znyh`，不是 `vg`。RabbitMQ 仍是 `vg / vg123456`。

数据库命令：

```powershell
docker exec vg-mysql mysql -uznyh -pZnyh617617 vector_graphics -e "SHOW TABLES;"
```

### 首次安装必做：创建应用账号

Docker 容器默认只创建 `vg` 账号，**而应用连接的是 `znyh`**。
全新 clone 后如果不执行下面这条，后端启动时会报
`Access denied for user 'znyh'`：

```powershell
docker exec vg-mysql mysql -uroot -proot -e "CREATE USER IF NOT EXISTS 'znyh'@'%' IDENTIFIED BY 'Znyh617617'; GRANT ALL PRIVILEGES ON vector_graphics.* TO 'znyh'@'%'; FLUSH PRIVILEGES;"
```

验证（输出 `OK` 即成功）：

```powershell
docker exec vg-mysql mysql -uznyh -pZnyh617617 vector_graphics -e "SELECT 'OK' AS result;"
```

> 前置条件：已执行过 `docker compose up -d`（容器不存在时 `docker exec` 无从下手）。
> 命令写成 `CREATE USER IF NOT EXISTS`，重复执行不会报错。

---

## 六、测试账号

| 项 | 值 |
|---|---|
| 邮箱 | 111@qq.com |
| 密码 | 111111 |
| 用户名 | pipi |

---

## 七、已实现功能

| 模块 | 后端 | 前端 |
|---|---|---|
| 用户认证（注册/登录/JWT） | ✅ | ✅ |
| 用户资料（头像/简介/改用户名/改密码） | ✅ | ✅ |
| 图片转 SVG（三档精度） | ✅ | ✅ |
| AI 放大（GPU + 三档模型） | ✅ | ✅ |
| 文件管理（分页/批量删除） | ✅ | ✅ |
| 图片查看器（缩放/拖拽） | — | ✅ |
| 登录守卫 + 持久化 | — | ✅ |
| 粒子动画（鼠标排斥 + 点击涟漪 + 互斥） | — | ✅ |
| 全局异常处理（400/401/403/500） | ✅ | — |
| SVG 编辑器（曲线编辑/基本调整） | — | ✅ |
| SVG 画板（从零绘制/图层管理） | — | ✅ |

---

## 八、待开发功能

| 模块 | 状态 |
|---|---|
| 社区模块（posts/comments/likes/favorites/tags） | 数据表已建，无代码 |
| 管理员后台 | 未开始 |
| 通知系统 | 未开始 |
| SVG 安全清洗 | 未开始 |
| 生产存储（R2/OSS） | 未开始 |
| Redis 缓存应用 | 已配置未使用 |
| RabbitMQ 异步队列 | 已配置未使用 |

详见 `12-roadmap.md`。

---

## 九、关键配置（当前实际值）

### application-dev.yml

- MySQL：`znyh / Znyh617617`
- Redis：`localhost:6379`
- RabbitMQ：`vg / vg123456`
- JWT secret：`local-dev-secret-key-change-in-production-please-32bytes`
- JWT 有效期：7 天（604800000ms）
- vectorizer URL：`http://localhost:8000`
- esrgan URL：`http://localhost:8001`，超时 5 分钟
- 存储：本地 `./data/uploads`，URL 前缀 `/static/uploads`

### 其它

- 上传大小限制：10MB
- WebClient 缓冲：200MB
- Jackson 最大字符串：200MB
- esrgan tile：按显存自适应（<6GB=200, 6-12GB=400, >12GB=512）

---

## 十、硬件环境

| 项 | 值 |
|---|---|
| 操作系统 | Windows |
| 显卡 | NVIDIA RTX 5060 Laptop（8GB 显存） |
| CUDA | 12.8+ |
| PyTorch | cu128 |
| 系统内存 | 32GB |
| 超分速度 | 512x256 图 2.6 秒 |

---

## 十一、GitHub

https://github.com/zhou0617-hub/vector-graphics

主分支：`main`

---

## 十二、文档索引

| 文档 | 作用 |
|---|---|
| `00-project-status.md` | **当前状态速查（本文件）** |
| `01-技术栈与环境.md` | 技术栈版本、环境要求 |
| `02-开发过程.md` | 从零搭建的阶段记录 |
| `03-问题排查.md` | 已解决问题的排查库 |
| `04-开发过程-文件级别.md` | 每个文件干什么 |
| `05-接口文档.md` | 所有 API 定义 |
| `06-数据库设计.md` | 表结构、迁移规范 |
| `07-ai开发规范.md` | AI 协作规范（输出格式、PowerShell 陷阱） |
| `08-部署文档.md` | 部署说明 |
| `09-开发规范.md` | 编码规范 |
| `10-模块开发进度.md` | 详细进度表 |
| `11-code-map.md` | 功能→文件定位 |
| `12-roadmap.md` | 远期规划 |

---

## 十三、开新会话时提供什么

新会话开始前，按下面清单准备信息，AI 能在 2-5 分钟内进入工作状态。

### 13.1 必须给的（缺一不可）

**1. 两条路径**

```
项目路径：C:\Users\z1804\Desktop\vector-graphics
文档路径：C:\Users\z1804\Desktop\vector-graphics\docs
```

**2. 两份核心文档**

直接把文件**拖进聊天窗口**（比复制粘贴快）：

| 文档 | 为什么必须 |
|---|---|
| `00-project-status.md` | 项目当前状态速查（定位、账号、端口、已做/未做） |
| `07-ai开发规范.md` | 输出格式、PowerShell 陷阱、用户偏好 |

其他文档（01-06、08-12）**不用主动给**，AI 需要时再找。

**3. 当前任务**

一句话说清：

- 要做什么（例：开发社区模块的发布作品功能）
- 为什么做（例：阶段一第一步）
- 有没有约束（例：后端不改数据库表结构）

### 13.2 最好给的（能省好几轮问答）

**4. 服务状态**

```
- vectorizer (8000)：在跑 / 没跑
- esrgan (8001)：在跑 / 没跑
- backend (8080)：在跑 / 没跑
- frontend (3000)：在跑 / 没跑
- Docker 中间件：在跑 / 没跑
```

或者跑一遍命令，把输出贴给 AI：

```powershell
Get-NetTCPConnection -LocalPort 3000,8000,8001,8080 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalPort
```

**5. 有没有报错**

有报错直接贴日志，**比描述一百句都强**：

- 后端：终端里 `[backend] ERROR` 附近的内容
- 前端：浏览器 Console 的红色报错
- Python：Traceback 完整栈

**6. Git 状态**

```powershell
cd C:\Users\z1804\Desktop\vector-graphics
git status
git log --oneline -3
```

### 13.3 开场模板（直接复制）

```
项目路径：C:\Users\z1804\Desktop\vector-graphics
文档路径：C:\Users\z1804\Desktop\vector-graphics\docs

附件：
【1】00-project-status.md（已拖入）
【2】07-ai开发规范.md（已拖入）

当前任务：
<一句话说明要做什么>

服务状态：
- vectorizer (8000)：<在跑/没跑>
- esrgan (8001)：<在跑/没跑>
- backend (8080)：<在跑/没跑>
- frontend (3000)：<在跑/没跑>
- Docker：<在跑/没跑>

报错：
<有就贴日志，没有就写"无">

Git：
<贴 git status 和 git log --oneline -3 输出>

要求：
严格按 07-ai开发规范.md 执行。特别记住：
1. 写 md 文件内容用四条反引号包裹，纯 Markdown，不嵌脚本
2. 写 Python / Java 文件不要用 Set-Content -Encoding UTF8，用 UTF8Encoding($false)
3. 修改文件前先读原文件，大改动先备份
4. 每步先确认输出，再进下一步
5. 代码注释要写全：Java 类头 Javadoc，Python 函数 docstring，复杂逻辑行内注释
```

### 13.4 最小示例

假设要开发社区模块的发布作品功能，直接发这样一段：

```
项目路径：C:\Users\z1804\Desktop\vector-graphics
文档路径：C:\Users\z1804\Desktop\vector-graphics\docs

附件：
（把 00 和 07 两份文档拖进聊天窗口）

当前任务：
开发社区模块第一部分：发布作品。
- 后端：modules/community 建 Post 实体 + PostMapper + PostService + PostController
- 后端：POST /api/community/posts 发布作品，接收 title + description + fileIds
- 前端：(main)/community/publish 页面，选自己的文件，填标题描述，提交
- 导航栏加"社区"入口

服务状态：
- vectorizer (8000)：在跑
- esrgan (8001)：在跑
- backend (8080)：在跑
- frontend (3000)：在跑
- Docker：在跑

报错：无

Git：
working tree clean，最新提交 39ce0dd

要求：
严格按 07-ai开发规范.md 执行。
1. 先看 posts 表结构再写代码
2. 后端写 Javadoc，前端组件写用途注释
3. 每写一个文件先确认，再写下一个
4. 不要一次给 5 个方案，给最推荐的
```

### 13.5 投入对比

| 你给的信息 | AI 进入状态需要 |
|---|---|
| 只说"我要开发社区模块" | 20-30 分钟（反复问） |
| 给 00 + 07 + 任务 | 5 分钟（直接开工） |
| 给 00 + 07 + 任务 + 服务状态 + git | 2 分钟（立即写代码） |

**最省时间的做法**：把 `docs\00-project-status.md` 和 `docs\07-ai开发规范.md` 两个文件**直接拖进聊天窗口**，再加上当前任务的一句话说明。

### 13.6 AI 收到信息后应该做的

AI 拿到上述信息后，第一步不是直接写代码，而是：

1. **复述任务**：用一句话确认理解正确
2. **列出计划**：要改哪些文件，分几步
3. **等确认**：用户说"开始"后再动手
4. **逐步执行**：每步先读原文件，改完给验证方式
5. **同步文档**：功能完成后更新 `00-project-status.md`

如果 AI 跳过了前 3 步直接开始改文件，用户可以提醒它回到 `07-ai开发规范.md` 的「二、会话开始固定流程」。




---


---

## 历史附录已移出

本文件原包含 2026-09-26 ~ 2026-10-02 的 6 段历史附录，已移至 `14-历史归档.md`。

**保留在当前文件的附录**：

- 2026-10-05 SVG 画板扩展
- 2026-10-07 全量状态校准（最新）

写报告时可查 `14-历史归档.md`。
## 附录：2026-10-05 SVG 画板扩展

> 本轮在 macOS 上开发（下次同步到 Windows 验证）。改动集中在 SVG 画板的交互完善。

### 一、新增文件

| 文件 | 行数 | 作用 |
|---|---|---|
| `frontend/src/lib/shape-templates.ts` | 269 | 形状模板库（6 大类 25 种） |

### 二、形状库（WPS 风格）

| 大类 | 形状 |
|---|---|
| 线条 | 水平 / 垂直 / 斜线 |
| 矩形 | 矩形 / 圆角矩形 |
| 基本 | 圆 / 椭圆 / 三角形 / 菱形 / 五边形 / 六边形 / 八边形 / 心形 / 月牙 / 云朵 |
| 箭头 | 右 / 左 / 上 / 下 / 双向 |
| 星标 | 四角 / 五角 / 六角 / 八角星 |
| 标注 | 矩形气泡 / 圆角气泡 / 云朵气泡 |

**实现**：每个形状 `generate(w, h)` 返回 `{ tag, attrs }`，坐标严格在 `[0,w]×[0,h]` 内。

### 三、新增功能

| 功能 | 说明 |
|---|---|
| 形状分类下拉 | 6 大类 + 图标网格，深色配色 |
| 导入 SVG | 下拉选择：从本地导入 / 从我的文件导入 |
| 侧边栏折叠 | 图层 / 属性各自独立卡片，可单独折叠 |
| 属性面板 | 色块增大 + hex 输入框 + 无填充按钮 |
| 触控板适配 | 只在 `ctrlKey` 时缩放（mac pinch 带 ctrlKey，win Ctrl+滚轮同理） |
| 网格跟随缩放 | `backgroundSize` + `backgroundPosition` 同步 SVG |
| 贝塞尔曲线工具 | 多段贝塞尔 + de Casteljau 双击插锚点 |

### 四、关键修复

| # | 问题 | 方案 |
|---|---|---|
| 1 | 形状工具画出来都是圆 | `handleUp` 闭包捕获旧 `shapeKey`，用 `shapeKeyRef` 追踪 |
| 2 | 保存的 SVG 缩略图空白 | `getSvg()` 导出时 width/height 从 `viewBox` 取，去掉 100% 和 style |
| 3 | overlay 虚线框位置不符 | `getBBox()` 不含 transform，加上 `translate` 偏移 |
| 4 | 移动图形后 overlay 不动 | `moveElement` 里 polygon/path 的 transform 需要累加 |
| 5 | 触控板两指滑动误缩放 | 只在 `e.ctrlKey` 时缩放 |
| 6 | 删除选中后图层不刷新 | `handleDeleteSelected` 加 `refreshDrawLayers` + `handleSelectionChange` |
| 7 | 键盘 Delete 误删元素 | 改为 Esc 取消选中（后续又加回了 Delete） |
| 8 | 导入后画布不显示 | `setSvgContent(text) + setCanvasKey(k+1)` 触发重挂载 |
| 9 | 缩放灵敏度太高 | factor 从 1.1 改为 1.03 |

### 五、删除

| 项 | 原因 |
|---|---|
| 文字工具 | 有 bug，暂时移除 |
| 空格 + 拖动平移 | 与画布交互冲突 |

### 六、跨平台适配

| 项 | 说明 |
|---|---|
| 触控板 | macOS pinch 与 Windows Ctrl+滚轮统一判断 `e.ctrlKey` |
| 键盘 | 只用 Esc / Delete，无平台差异 |
| 路径 / 换行 | `.gitattributes` 已强制 LF |
| 开发环境 | macOS 上只改代码，最终同步到 Windows 验证 |

### 七、已知问题

| # | 问题 |
|---|---|
| 1 | 缩放后网格与图形仍有细微不同步（已改善） |
| 2 | 部分形状（心形 / 云朵）在小尺寸下略失真 |
| 3 | macOS 上部分代码未在 Windows 验证 |

### 八、macOS 开发环境

| 项 | 值 |
|---|---|
| 项目路径 | `/Users/znyh/Desktop/vector-graphics` |
| Node | v25.2.1 |
| npm | 11.6.2 |
| Git | 2.52.0 |
| 终端 | zsh（非 PowerShell） |

**注意**：macOS zsh 与 Windows PowerShell 有语法差异：
- `#` 开头的注释在 zsh 里被当命令
- here-string 语法不同（zsh 用 `<<'EOF'`）
- 路径大小写敏感

### 九、待开发清单（2026-10-05 校准）

| 模块 | 状态 |
|---|---|
| ~~WPS 形状库~~ | ✅ 已完成 |
| ~~SVG 导入~~ | ✅ 已完成 |
| 图形位置微调（网格同步） | 🟡 待完善 |
| 画布尺寸设置 | ❌ 未做 |
| 元素透明度 | ❌ 未做 |
| Ctrl+Z / Ctrl+Y 快捷键 | ❌ 未做 |
| 文本 → SVG | ❌ 未做 |
| 2D 场景合成 | ❌ 未做 |

### 十、Git 提交

| Commit | 内容 |
|---|---|
| `986009a` | feat: SVG 画板扩展（WPS 形状库 + 导入功能 + 多项交互修复） |





---

## 附录：2026-10-07 全量状态校准

> 本轮由 AI 核查代码后写入。上一段附录（2026-10-05）后完成了 SVG 编辑器、SVG 画板、V14 迁移、save-svg/save-png 接口等改动。

### 一、迁移版本

**最新迁移版本**：`V14__fix_files_format.sql`

| 版本 | 内容 | 完成时间 |
|---|---|---|
| V1 ~ V12 | （见 06 文档） | 2026-09-28 及之前 |
| V13 | `files.thumbnail_url` VARCHAR(512) | 2026-10-01 |
| **V14** | **修正 `files.format` 字段错标** | 2026-10-01 |

### 二、后端接口补充

**FileController 完整端点**（`modules/file/controller/FileController.java`）：

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/files/my` | 我的文件列表 |
| DELETE | `/api/files/{id}` | 单删 |
| POST | `/api/files/batch-delete` | 批量删 |
| **POST** | **`/api/files/save-svg`** | **保存编辑器/画板导出的 SVG** |
| **POST** | **`/api/files/save-png`** | **保存画布导出的 PNG** |
| POST | `/api/files/{id}/commit` | temp → normal |
| PATCH | `/api/files/{id}/rename` | 重命名 |

### 三、后端模块清单（实际 8 个）

```
modules/admin       管理员（用户/作品/评论/标签/公告）
modules/auth        认证
modules/community   社区
modules/conversion  转换 + 超分
modules/file        文件
modules/health      健康检查
modules/stats       平台统计 + 登录日志
modules/user        用户
```

> **修正**：早期文档记录"9 个模块"，实际是 8 个（`LoginLog` 归属 `stats` 模块，不是独立模块）。

### 四、前端工具页（实际 4 个）

| 路由 | 页面文件 | 组件目录 |
|---|---|---|
| `/tools/image-to-svg` | `app/(main)/tools/image-to-svg/page.tsx` | — |
| `/tools/image-upscale` | `app/(main)/tools/image-upscale/page.tsx` | — |
| **`/tools/svg-editor`** | `app/(main)/tools/svg-editor/page.tsx` | `components/svg-editor/` |
| **`/tools/svg-canvas`** | `app/(main)/tools/svg-canvas/page.tsx` | `components/svg-canvas/` |

### 五、SVG 编辑器（`/tools/svg-editor`）

**功能**：针对已存在的 SVG 文件改形状。

| 组件 | 大小 | 职责 |
|---|---|---|
| `components/svg-editor/svg-canvas.tsx` | 14KB | 图像变换模式（旋转/缩放/裁剪/翻转/图像调整） |
| `components/svg-editor/path-edit-canvas.tsx` | 26KB | 曲线编辑模式（贝塞尔控制点 + 图层 + 撤销） |
| `components/svg-editor/layer-panel.tsx` | 10KB | 图层列表（显隐/删除/分页） |
| `app/(main)/tools/svg-editor/page.tsx` | 46KB | 页面（双模式 Tab + 状态管理） |

**双模式 Tab**：图像变换 / 曲线编辑

**对应课程 deliverable**：c) 手动编辑矢量图形

### 六、SVG 画板（`/tools/svg-canvas`）

**功能**：从零创建 SVG。

| 组件 | 大小 | 职责 |
|---|---|---|
| `components/svg-canvas/draw-canvas.tsx` | 73KB | 画布（绘制 + 选中 + 手柄拖拽 + 形状预览 + 曲线编辑） |
| `app/(main)/tools/svg-canvas/page.tsx` | 31KB | 页面（工具栏 + 形状下拉 + 图层/属性面板） |

**工具栏**：
- 选择 / 画笔 / 形状库（下拉） / 导入

**形状库分类**（2026-10-07 重组，9 类）：

```
线条        水平线 / 垂直线 / 斜线 / 曲线（新）
矩形        矩形 / 圆角矩形
圆形类      圆 / 椭圆
多边形类    三角形 / 菱形 / 五边形 / 六边形 / 八边形 / 梯形 / 平行四边形
形状        心形 / 月牙 / 云朵
符号        十字 / 闪电 / 定位
箭头        右 / 左 / 上 / 下 / 双向
星标        四角 / 五角 / 六角 / 八角
标注        矩形气泡 / 圆角气泡 / 云朵气泡
```

**编辑能力**：
- 拖 4 角手柄缩放（支持翻转过冲，负 scale）
- 拖旋转手柄旋转
- 手柄保持固定屏幕尺寸（反缩放抵消元素 scale）
- 曲线选中后显示锚点+控制柄，可拖，可双击插入锚点
- 滚轮直接缩放画布

**对应课程 deliverable**：b) 从零创建矢量图形

### 七、部署文件（deploy/）

| 文件 | 用途 |
|---|---|
| `.env.example` | 生产环境变量模板（891 字节） |
| `backend.Dockerfile.example` | 后端多阶段构建（593 字节） |
| `nginx.conf.example` | 基础反代（1270 字节） |
| `nginx-https.conf.example` | HTTPS 反代（1453 字节） |

与文档记录一致，无变化。

### 八、未完成事项（更新至 2026-10-07）

**待开发模块**：

| 模块 | 状态 |
|---|---|
| 2D 场景合成 | ❌ |
| 通知系统 | ❌ |
| 生产存储（R2/OSS） | ❌ |
| 敏感词过滤 | ❌ |
| 举报处理 | ❌ |
| Redis 缓存应用 | 🟡 已配置未使用 |
| RabbitMQ 异步队列 | 🟡 已配置未使用 |

**上线前必做**：

| # | 任务 | 风险 |
|---|---|---|
| 1 | JWT secret 换随机 32 字节 | 🔴 |
| 2 | 文件存储换 R2/OSS | 🔴 |
| 3 | HTTPS 证书 | 🔴 |
| 4 | CORS 只允许生产域名 | 🟡 |
| 5 | 关闭 / 保护 Swagger | 🟡 |
| 6 | 数据库强密码 | 🟡 |

### 九、Git 当前状态（2026-10-07）

最新提交：`41ec397 feat: SVG 画板完善（形状库分类重组 + 曲线编辑 + 手柄反缩放 + 滚轮缩放）`

工作区干净。

### 十、文档现状说明

- `00-project-status.md` 已近 800 行，历史附录跨越 2026-09-25 ~ 10-07
- 后续可考虑把早期附录（09-23 ~ 09-29）归档到单独文件
- 本轮不删任何内容（附录是开发过程记录，写报告时是素材）





---

## 附录：2026-10-08 性能优化批次

> 本会话（2026-10-08）主要围绕"性能"和"体验"做优化。上一段附录是 2026-10-07。

### 一、缩略图修复（重大）

**问题**：社区页加载 39MB，其中单张 38.2MB 超分图被当封面（`_upscaled.png`）。

**根因**：`ThumbnailService` 用 `svgUrl`（超分 PNG）生成缩略图，Real-ESRGAN 在浅色区域产生黑点伪影。

**修复**：

| 项 | 改动 |
|---|---|
| 源选择 | 位图优先用 `originalUrl`（干净），SVG 用 `svgUrl` |
| 尺寸 | 200px → 400px |
| 插值 | `BILINEAR` → `BICUBIC` |
| 同步方法 | 新增 `generateSync`（供管理员批量调用） |

**新管理员接口**：

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/api/admin/files/regenerate-thumbnails` | 补生成所有缺缩略图的文件 |
| POST | `/api/admin/files/refresh-post-covers` | 用缩略图刷新帖子封面 |

**效果**：38 MB → 30 KB（-99.9%）。

### 二、背景动画性能开关

**新增三项可调参数**（背景设置抽屉 → 性能）：

| 项 | 档位 | 默认 |
|---|---|---|
| **帧率** | 60 / 30 / 关 | 30 |
| **抗锯齿** | 开 / 关 | 关 |
| **像素比** | 0.5 / 1.0 / 1.5 | 1.0 |

**其他优化**：

- `visibilitychange` 暂停（切 tab 时彻底停 RAF）
- `document.hidden` 检查（兜底）
- 首帧延迟启动（`requestIdleCallback`）

### 三、图片查看器（双 Canvas 交替渲染）

**问题**：SVG 缩放卡（Chrome 对 `<img src="*.svg">` 不做 GPU 缓存，每次 `transform` 都重光栅化）。

**方案**：

```
交互中 → Canvas 位图走 GPU 缓存（丝滑）
停手 1 秒 → 后台光栅化高清到另一个 Canvas → 淡入
```

**效果**：缩放丝滑 + 停手后高清（不再白屏）。

### 四、三个工具页加载提示

| 页面 | 加载时 |
|---|---|
| `/tools/svg-editor` | 转圈 + "正在加载 SVG…" |
| `/tools/image-upscale` | 转圈 + "正在加载图片…" |
| `/tools/image-to-svg` | 转圈 + "正在加载图片…" |

**SVG 转 PNG 面板**：
- 先显示缩略图（秒开）
- 后台 fetch 完整 SVG
- 完整就绪后无缝替换

### 五、SVG 画板修复（延续 2026-10-07）

| 项 | 说明 |
|---|---|
| 手柄固定屏幕尺寸 | 反缩放抵消元素 scale |
| 双击曲线插入锚点 | 手动检测双击（绕过浏览器 dblclick 被 preventDefault 拦截） |
| 形状预览 | 拖拽时显示真实形状（不是矩形框） |
| 快捷键 | Ctrl+Z/Y 撤销重做，Ctrl+C/V 复制粘贴 |
| 画布尺寸 | 弹对话框改 viewBox |
| 属性面板 | WPS 风格（填充/线条/层级 + 透明度 + 虚线切换） |
| 线宽 | 默认 2，范围 0.5~7.5 |
| 点击空白 | 取消选中 |
| 图层 | 编号递增（不再重名）、上下移动修复、列表顶=最上层 |

### 六、配置调整

| 项 | 旧值 | 新值 |
|---|---|---|
| multipart 单文件 | 10 MB | **50 MB** |
| multipart 请求总大小 | 20 MB | **100 MB** |
| `MAX_PNG_SIZE` | 20 MB | **200 MB** |
| `application-prod.yml` gzip mime-types | 不含 SVG | **加 `image/svg+xml`** |

### 七、诊断记录

**Performance 面板发现的问题链**：

| # | 发现 |
|---|---|
| 1 | 首页 `System` 占用 92%（背景动画持续渲染） |
| 2 | 社区页单次加载 39MB，单张图 38.2MB |
| 3 | SVG 缩放时 `Painting` 占比最高（重光栅化） |
| 4 | `Content Download` 36.8 秒（动态 gzip 压缩 51MB 太慢，已回滚） |

**结论**：
- 背景动画关了后 System 从 16.5s → 6.4s（有效）
- 图片查看器双 Canvas 后缩放不再卡（有效）

### 八、待办

| # | 项 | 优先级 |
|---|---|---|
| 1 | `/my/files` 多 SVG 同时光栅化（文件多了会卡） | 🟡 |
| 2 | 图片查看器 Web Worker 解析（大 SVG 主线程不阻塞） | 🟡 |
| 3 | IndexedDB 缓存光栅化（二次打开秒开） | 🟢 |
| 4 | 预压缩 `.svg.gz`（上传时压好，省传输，本地收益小） | 🟢 |
| 5 | RabbitMQ 异步队列（转换任务异步化） | 🟡 |
| 6 | d) 2D 场景合成（课程 deliverable） | 🔴 |

### 九、Git 状态（2026-10-08）

最新提交（本附录写入前）：`de0fb69 docs: 2026-10-07 全量状态校准`

**本会话改动拆成 6 个 commit**（见提交记录）。

---

## 附录：2026-10-04 SVG 画板模块完成

### 一、本轮改动总览

**主题**：新增 **SVG 画板模块**，定位为"从零创建矢量图形"，与编辑已有 SVG 的模式并列。包含完整的绘图工具、图层管理和属性调整。

### 二、新增功能

| 功能 | 说明 | 状态 |
|---|---|---|
| 画板页面 | `/tools/svg-canvas` 独立页面 | ✅ |
| 绘制工具 | 选择、画笔、圆、矩形、直线、多边形、文字 | ✅ |
| 交互与预览 | pointerdown/move/up 交互，拖拽时黄虚线预览 | ✅ |
| 选中编辑 | 8 个拉伸手柄 + 旋转手柄，支持尺寸修改和旋转 | ✅ |
| 属性编辑 | 填充色、描边色、线宽、元素层级（上移/下移） | ✅ |
| 图层管理 | 真实图层 `<g>`：新建/重命名/删除/上下移/显隐 | ✅ |
| 画布交互 | 滚轮缩放、中键平移、浅灰 + 20px 网格 | ✅ |

### 三、新增及修改文件

| 文件 | 作用 |
|---|---|
| `frontend/src/app/(main)/tools/svg-canvas/page.tsx` | 画板页面主控，包含顶部工具栏和侧拉面板（图层/属性） |
| `frontend/src/components/svg-canvas/draw-canvas.tsx` | 绘制核心组件，支持 7 种工具、选中变换和图层逻辑 |
| `frontend/src/components/layout/header.tsx` | 导航栏增加 "SVG 画板" 入口 |
| `frontend/src/app/(main)/tools/svg-editor/page.tsx` | 布局统一调整放大（与画板视觉统一） |

---

## 附录：2026-10-26 深度交互优化与 UI 升级（下半天）

### 一、 首页趋势折线图深度重构
1. **纯 SVG 动画**：彻底抛弃第三方图表库，手写 SVG 实现三条折线（图片转SVG / AI放大 / SVG转PNG）。
2. **动画节奏**：实现“先让数据点淡入，0.4秒后连线生长”的丝滑动画。
3. **悬浮交互**：鼠标悬停数据点弹出精美 Tooltip 显示具体日期与数值，带防边缘裁切逻辑。
4. **高亮配色**：采用高饱和度的黄、天蓝、翠绿，提升暗色模式下的视觉冲击力。
5. **数据接入**：后端新增按日/月统计的 Canvas转PNG 数据流。

### 二、 工具页专业内容填充（防止页面留白）
1. **SVG 工作台**：重构为双核心卡片，移除非相关的 AI 放大，补齐底部实用信息，采用毛玻璃与纯白字体。
2. **图片转 SVG / SVG 转 PNG / AI 放大**：在页面底部新增极其硬核的“技术白皮书”级说明。
   - 包含“真实几何重建”、“极简锚点策略”、“GAN 生成对抗网络”等专业术语。
   - 用 12 宫格详细解释了底层引擎参数（Rust核心、K-Means降色、双三次插值等）。

### 三、 细节与性能修复
1. **悬停卡顿彻底修复**：移除了图片悬停时的黑色半透明遮罩重绘，丝滑如初。
2. **文件网格与留白**：恢复 `auto-fill` 逻辑，默认卡片宽度调至 240px 以适配大屏 5 列；图片增加 `p-4` 内边距与深色底板。
3. **后台双公告背景**：公告后台支持分别配置左侧欢迎卡片与右侧公告卡片的背景图与透明度，并加入实时双栏预览。

### 四、 Git 分支策略
- 正式弃用 `main` 分支开发，所有更新推送到 `znyh` 分支，并同步到组织仓库 `org/znyh`。
