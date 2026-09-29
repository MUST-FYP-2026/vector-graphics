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

## 附录：2026-09-26 社区模块完成

### 一、已实现功能（新增）

| 模块 | 后端 | 前端 |
|---|---|---|
| 社区发布（标题+描述+多文件+标签） | ✅ | ✅ |
| 社区广场（Banner + 三按钮 + 最新作品） | — | ✅ |
| 公开作品页（排序/热度/标签筛选/分页） | ✅ | ✅ |
| 作品详情（大图/多图切换/点赞/收藏/评论） | ✅ | ✅ |
| 标签页 + 标签筛选 | ✅ | ✅ |
| 搜索页（关键词 + 时间 + 格式 + 标签包含/排除 + 历史） | ✅ | ✅ |
| 热度排行（日/周/月/年/总） | ✅ | ✅ |
| 个人中心（左右结构 + 4 统计 + 公开作品/动态） | ✅ | ✅ |
| 收藏夹（创建/编辑/删除/按夹收藏） | ✅ | ✅ |
| 随机作品 | ✅ | ✅ |

### 二、数据库迁移

| 版本 | 内容 |
|---|---|
| V3 | 扩展社区表（view_count / post_files 快照字段 / tags.usage_count） |
| V4 | 互动索引 |
| V5 | 收藏夹表 + favorites.folder_id |

### 三、关键修复

| 问题 | 解决方案 |
|---|---|
| MyBatis-Plus 分页 total 恒为 0 | 补 `MybatisPlusConfig` 注册 `PaginationInnerInterceptor` |
| React StrictMode 双调用导致浏览量 +2 | 拆出 `POST /posts/{id}/view`，前端用 `useRef` 守卫 |
| 换账号后个人中心残留上一个用户数据 | `useEffect([username])` 清空所有状态 |

### 四、待开发

| 模块 | 状态 |
|---|---|
| 管理员后台（权限已预留） | 未开始 |
| 通知系统 | 未开始 |
| SVG 安全清洗 | 未开始 |
| 生产存储（R2/OSS） | 未开始 |
| Redis / RabbitMQ 业务接入 | 已配置未使用 |


---

## 附录：2026-09-28 社区大版本 v2

### 一、新增模块

| 模块 | 后端 | 前端 | 状态 |
|---|---|---|---|
| **评分系统**（打分 + 简评 + 推荐统计） | ✅ | ✅ | ✅ 完成 |
| **下载统计** | ✅ | ✅ | ✅ 完成 |
| **站点公告**（自定义背景/内容） | ✅ | ✅ | ✅ 完成 |
| **背景动画**（Three.js 奇异吸引子） | — | ✅ | ✅ 完成 |

### 二、数据库迁移

| 版本 | 内容 |
|---|---|
| **V6** | ratings 表（评分），`post_id + user_id` 唯一 |
| **V7** | `posts.download_count` |
| **V8** | site_config 表（key-value 配置） |
| **V9** | 性能索引（posts 多排序 + post_files 复合 + ratings 时间） |

### 三、详情页大改

- 布局：左封面（自适应高度）+ 右信息（作者底部对齐）
- 4 个并排 Tab：**作品信息 / 作品原图 / 评论 / 作品评价**
- 作品原图：大图 + 左右切换 + 缩略图横排
- 作品评价：图二布局（左综合分 / 中竖条分布 / 右推荐统计）
- 按钮：下载 / 评分 / 收藏 / 分享（**删除反馈**）
- 图标：点赞 ThumbsUp / 收藏 Heart / 评分 Star

### 四、背景动画

- 23 种奇异吸引子（Chen-Lee / Lorenz / Rössler / Chua / Sprott 系列等）
- 星云球 + 星点 + 3 层极光
- 设置抽屉：实时预览 / 20 存档槽 / 逐系统默认参数 / 确认对话框
- 参数持久化到 localStorage

### 五、粒子动画优化

- 密度提升（step 5 → 4）
- 初始位置加随机扰动
- 速度 0.5~1.5 → 0.8~2.2
- 多层波纹递减（4 层，`strength = 0.7^i`）

### 六、部署预备文件

| 文件 | 用途 |
|---|---|
| `application-prod.yml` | 生产环境配置（环境变量驱动） |
| `deploy/nginx.conf.example` | 反代 + gzip + 静态缓存 |
| `deploy/backend.Dockerfile.example` | 多阶段构建 + JVM 调优 |
| `deploy/.env.example` | 生产环境变量模板 |

### 七、上线前必做清单（未完成）

| # | 任务 | 风险 |
|---|---|---|
| 1 | **SVG 安全清洗** | 🔴 XSS |
| 2 | **JWT secret 换随机** | 🔴 token 伪造 |
| 3 | **文件存储换 R2/OSS** | 🔴 容器重启丢文件 |
| 4 | **CORS 限制域名** | 🔴 CSRF |
| 5 | **HTTPS** | 🔴 明文传输 |
| 6 | 数据库密码换强密码 | 🟡 |
| 7 | 关闭 Swagger | 🟡 |
| 8 | 前端部署 Vercel | 🟡 |
| 9 | 后端部署云主机 | 🟡 |
| 10 | 数据库托管 | 🟡 |

### 八、性能优化（未做）

Redis 缓存（可选）：
- 用户信息缓存（收益高，风险中）
- 标签列表缓存（收益高，风险中）
- 广场列表缓存（收益中，风险高）
- 热度排行缓存（收益中，风险低）




---

## 附录：2026-09-28 上线前必做项完成

### 已实现

| 模块 | 后端 | 前端 | 状态 |
|---|---|---|---|
| 平台统计（总用户/转换/作品/今日） | ✅ | ✅ | ✅ 完成 |
| 近 7 天作品趋势图 | ✅ | ✅ | ✅ 完成 |
| 公告背景图 + 透明度 | ✅ | ✅ | ✅ 完成 |
| 公告毛玻璃效果 | — | ✅ | ✅ 完成 |
| CORS 从环境变量读 | ✅ | — | ✅ 完成 |
| SVG 安全清洗（防 XSS） | ✅ | — | ✅ 完成 |
| Nginx HTTPS 模板 | — | — | ✅ 完成（文件） |

### 新增文件

| 文件 | 用途 |
|---|---|
| `modules/stats/dto/StatsOverview.java` | 统计响应 |
| `modules/stats/service/StatsService.java` | 统计业务 |
| `modules/stats/controller/StatsController.java` | `/api/stats/overview` |
| `common/util/SvgSanitizer.java` | SVG 清洗 |
| `deploy/nginx-https.conf.example` | HTTPS 反代模板 |

### 环境变量清单（生产）

| 变量 | 说明 |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `SPRING_DATASOURCE_URL` | 云 MySQL |
| `SPRING_DATASOURCE_USERNAME` | |
| `SPRING_DATASOURCE_PASSWORD` | |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` | |
| `RABBITMQ_HOST` / `RABBITMQ_USERNAME` / `RABBITMQ_PASSWORD` | |
| `APP_JWT_SECRET` | **必须换随机 32 字节** |
| `VECTORIZER_URL` | 矢量化服务地址 |
| `ESRGAN_URL` | 超分服务地址 |
| `CORS_ORIGINS` | 允许的前端域名（逗号分隔） |
| `STORAGE_TYPE` | `local` 或 `r2` |
| `NEXT_PUBLIC_API_BASE_URL` | 前端 API 地址 |

### 部署架构（推荐）

| 组件 | 平台 |
|---|---|
| 前端 | Vercel |
| 后端 | Railway / 云主机 |
| vectorizer | 云主机（CPU 即可） |
| esrgan | 云 GPU（AutoDL / RunPod） |
| MySQL | PlanetScale / 阿里云 RDS |
| Redis | Upstash / 阿里云 |
| 文件 | Cloudflare R2 / 阿里云 OSS |

### 待上线前最后确认

- [ ] `APP_JWT_SECRET` 换随机 32 字节
- [ ] `STORAGE_TYPE=r2` + 实现 `R2StorageService`
- [ ] `CORS_ORIGINS` 只允许生产域名
- [ ] 关闭 Swagger 或加密码
- [ ] HTTPS 证书配置
- [ ] 数据库强密码
- [ ] 完整链路测试：注册 → 登录 → 上传 → 转换 → 分享 → 评分

---

## 附录：2026-09-29 状态校准

> 说明：本附录由 AI 于 2026-09-29 会话首次核查代码后写入。原正文停留在 2026-09-25，此后完成了管理员模块、统计模块、登录日志等改动。

### 一、迁移版本

**最新迁移版本**：`V12__add_login_logs.sql`

完整清单：

| 版本 | 内容 |
|---|---|
| V1 | 初始 schema（11 张表） |
| V2 | files.source 字段 |
| V3 | 扩展社区表（view_count / post_files 快照 / tags.usage_count） |
| V4 | 互动索引 |
| V5 | 收藏夹表 + favorites.folder_id |
| V6 | ratings 表 |
| V7 | posts.download_count |
| V8 | site_config 表 |
| V9 | 性能索引 |
| V10 | admin 占位迁移 |
| V11 | 修复标签统计 |
| V12 | login_logs 表 |

### 二、已实现功能（补充）

| 模块 | 后端 | 前端 | 状态 |
|---|---|---|---|
| **管理员后台** | ✅ | ✅ | ✅ 完成 |
| **平台统计（StatsOverview）** | ✅ | ✅ | ✅ 完成 |
| **登录日志（LoginLog）** | ✅ | — | ✅ 完成（后端记录） |
| **管理后台标签管理** | ✅ | ✅ | ✅ 完成 |
| **管理后台评论管理** | ✅ | ✅ | ✅ 完成 |
| **管理后台公告管理** | ✅ | ✅ | ✅ 完成 |

### 三、后端模块清单（实际 9 个）

| 模块 | 说明 |
|---|---|
| `modules/admin` | 管理员：用户/作品/评论/标签/公告 管理 |
| `modules/auth` | 注册 / 登录 / JWT |
| `modules/community` | 社区：作品/评论/互动/收藏夹/评分/搜索/标签/公告 |
| `modules/conversion` | 图片转 SVG + AI 超分 |
| `modules/file` | 文件管理 |
| `modules/health` | 健康检查 |
| `modules/stats` | 平台统计（用户/作品/转换/评论/评分/收藏/点赞） |
| `modules/user` | 用户资料 |
| `modules/user` + `LoginLog` | 登录日志 |

### 四、管理员账号

启动时由 `config/AdminInitializer.java` 幂等创建：

| 项 | 值 |
|---|---|
| 邮箱 | `admin@local` |
| 用户名 | `admin` |
| 密码 | `Znyh617617` |
| 角色 | `admin` |

已存在则跳过，不覆盖。

### 五、待开发清单（2026-09-29 校准）

| 模块 | 状态 |
|---|---|
| ~~管理员后台~~ | ✅ 已完成 |
| ~~通知系统~~ | ⏳ 未开始 |
| SVG 安全清洗 | ✅ 已有 `SvgSanitizer` |
| 生产存储（R2/OSS） | ⏳ 未开始 |
| Redis 缓存应用 | 🟡 已配置未使用 |
| RabbitMQ 异步队列 | 🟡 已配置未使用 |
| **c) 矢量图形编辑模块** | ❌ 未开始 |
| **d) 2D 场景合成模块** | ❌ 未开始 |

### 六、Git 当前状态（2026-09-29）

最新提交：`1ead61d feat: 首页统计 + 详情页统计栏 + 管理员评论操作`

未提交改动：13 个 modified + 8 个 untracked（含 V12 迁移、stats 模块、tag-editor-modal、favorite-folders-panel 等）

### 七、首页说明

首页 `app/page.tsx` **不放功能卡片**，只保留：Hero 标题 + 平台统计 Banner + 登录/注册按钮。数据统计页独立在 `components/stats-banner.tsx`。

（正文中若提到"功能卡片"相关的计划，作废。）

### 八、文档错误提示

原正文"八、待开发功能"表格中"管理员后台 未开始"已过时；`06-数据库设计.md` 头部"当前版本 V2" 也过时。