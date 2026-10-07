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




## 附录：2026-10-01 大版本迭代（详细版）

> **给下一个 AI 会话的重要提示**：本附录信息量较大，覆盖了 2026-09-30 ~ 10-01 两天的大量改动。阅读本附录后，你应该对项目当前状态有完整理解。

### 一、本轮改动总览

**主题**：从"能用"到"好用"的一轮大迭代。**新增 5 个模块**，**修复 8 个 bug**，**调整 3 个技术方案**。

### 二、新增/改造模块（10 个）

| 模块 | 后端 | 前端 | 状态 |
|---|---|---|---|
| **temp 文件机制** | ✅ | ✅ | 转换不落库，用户点保存才写入 |
| **缩略图服务** | ✅ | ✅ | SVG 用 Batik，位图用 ImageIO，200px PNG |
| **社区封面用缩略图** | ✅ | — | `posts.cover_url` 优先缩略图 |
| **标签实时统计** | ✅ | — | JOIN 实时计算，不依赖 `usage_count` |
| **SVG→PNG 面板** | — | ✅ | 三段式：idle / generating / result |
| **保存命名对话框** | — | ✅ | `SaveNameDialog` 组件 |
| **我的文件齿轮菜单** | ✅ | ✅ | 重命名 / 下载 / 删除 |
| **导航栏下拉 + 介绍页** | — | ✅ | `SVG 工作台` 下拉 + `/tools` 介绍 |
| **编辑器折叠面板** | — | ✅ | 构图调整 + 色彩调整 |
| **进度条多重判定** | — | ✅ | 保底 3.2s + 重组 3.5s |

### 三、新增接口（2 个）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/files/{id}/commit` | 提交 temp 文件为 normal |
| PATCH | `/api/files/{id}/rename` | 重命名文件 |

### 四、数据库迁移

| 版本 | 内容 |
|---|---|
| **V13** | `files.thumbnail_url` VARCHAR(512) |

**当前最新迁移版本**：`V13__add_thumbnail_url.sql`

### 五、新增文件清单

**后端**：

| 文件 | 作用 |
|---|---|
| `modules/file/dto/CommitRequest.java` | 提交 temp 请求 |
| `modules/file/dto/RenameRequest.java` | 重命名请求 |
| `modules/file/service/ThumbnailService.java` | 缩略图生成（异步 + `@Async`） |
| `db/migration/V13__add_thumbnail_url.sql` | 加字段 |

**前端**：

| 文件 | 作用 |
|---|---|
| `app/(main)/tools/page.tsx` | SVG 工作台介绍页 |
| `components/svg-to-png-panel.tsx` | SVG→PNG 面板（三段式） |
| `components/confirm-dialog.tsx` | 通用确认弹窗 |
| `components/save-name-dialog.tsx` | 保存命名弹窗 |
| `components/thumbnail-image.tsx` | 缩略图组件（骨架 + 淡入） |
| `lib/constants.ts` | 全局常量（进度条时长） |
| `lib/utils/svg-to-png.ts` | SVG 栅格化工具 |

### 六、关键修复（8 个）

| # | 问题 | 解决方案 |
|---|---|---|
| 1 | VTracer `cutout` 模式产生大量黑点 | 恢复 `hierarchical: stacked` |
| 2 | 大图被 `MAX_IMAGE_SIZE=1500` 压糊 | 提到 2500 |
| 3 | 转换后饱和度偏低 | Python 预处理 +15% `ImageEnhance.Color` |
| 4 | 进度条半路切走 | `MIN_PROGRESS_MS=3200` + `PROGRESS_FINISH_BUFFER_MS=3500` |
| 5 | 撤销/重做无效 | `handleCommit` 用 `transformRef.current` |
| 6 | 导航栏两个模块同时高亮 | `isActive` 对 `/tools` 精确匹配 |
| 7 | 社区裂图 | `cover_url` 优先缩略图 + SQL 修正 |
| 8 | `files.format` 字段不准 | 筛选改用文件名 `.svg` 后缀 |

### 七、技术方案调整

| 原方案 | 新方案 | 原因 |
|---|---|---|
| SVG→PNG 分栏布局 | 单卡片三段式 | 与图片转 SVG 统一 |
| 转换直接写入 files | temp 机制 + 手动 commit | 用户不想自动保存 |
| `tags.usage_count` 冗余 | 实时 JOIN 计算 | 冗余字段容易不一致 |
| SVG 编辑器"上传本地 / 我的文件"双按钮 | "重新选择"下拉 | UI 简化 |

### 八、VTracer 三档参数（最终版）

| 参数 | 标准 | 高精度 | 超高清 |
|---|---|---|---|
| `color_precision` | 6 | 8 | 8 |
| `layer_difference` | 16 | 6 | 4 |
| `length_threshold` | 4.0 | 2.0 | 1.5 |
| `filter_speckle` | 4 | 4 | 2 |
| `max_iterations` | 10 | 20 | 30 |
| `splice_threshold` | 45 | 30 | 20 |
| `colormode` | color | color | color |
| `hierarchical` | stacked | stacked | stacked |
| `mode` | spline | spline | spline |
| `corner_threshold` | 60 | 60 | 60 |
| `path_precision` | 未传（默认 3） | 未传 | 未传 |

**Python 侧预处理**：
- `MAX_IMAGE_SIZE = 2500`
- `ImageEnhance.Color(img).enhance(1.15)`（+15% 饱和度）

### 九、进度条机制

**常量**（`lib/constants.ts`）：
```typescript
export const MIN_PROGRESS_MS = 3200;             // 保底动画时长
export const PROGRESS_FINISH_BUFFER_MS = 3500;   // 100% 后缓冲
```

**逻辑**：
```
后端返回 + 前端算完 → 等两图都 onload + 保底 3.2s
  → setProgress(100) + 等 3.5s（粒子重组）
  → setResult
```

### 十、temp 文件机制

| 场景 | 行为 |
|---|---|
| 转换/超分完成 | 写 files 表，status='temp'，**不出现在列表** |
| 用户点"保存到我的文件" | 调 `/commit` → status='normal' |
| 定时清理 | 后端每 10 分钟扫一次，删除超 10 分钟的 temp |

### 十一、缩略图机制

| 项 | 值 |
|---|---|
| 尺寸 | 200px 最长边 |
| 格式 | PNG（保留透明） |
| 位置 | `/static/uploads/{年}/{月}/thumbs/{uuid}.png` |
| SVG 处理 | Apache Batik `PNGTranscoder` |
| 位图处理 | JDK `ImageIO` |
| 生成时机 | `@Async` 异步，转换后立即触发 |
| 失败降级 | 前端 `ThumbnailImage` 用 `fallbackSrc` 加载原图 |

### 十二、Git 提交计划（本轮）

| # | Commit | 内容 |
|---|---|---|
| 1 | `feat: temp + 缩略图 + 标签实时统计 + 重命名 + VTracer 优化` | 后端 + Python |
| 2 | `feat: 我的文件齿轮 + SVG→PNG 面板 + 导航下拉 + 编辑器折叠 + 进度条` | 前端 |
| 3 | `docs: 2026-10-01 文档更新` | md |

### 十三、未完成事项（重要）

**性能问题（用户反馈过，未修）**：

| # | 问题 |
|---|---|
| A1 | 图片转 SVG 结果页原图显示比 SVG 慢 |
| A2 | 图片查看器缩放/拖拽卡顿 |
| A3 | 上传时本地文件夹弹窗响应慢 |
| A4 | 粒子动画帧率低 |

**功能未完成**：

| # | 功能 |
|---|---|
| B1 | SVG 编辑器图层面板 |
| B2 | 转换完跳回后图片延迟显示 |
| B3 | 通知系统 |
| B4 | 管理员后台举报处理 |
| B5 | 敏感词过滤 |
| B6 | Redis 缓存应用（已配置未使用） |
| B7 | RabbitMQ 异步队列（已配置未使用） |
| B8 | 生产存储（R2/OSS） |

**数据问题**：

| # | 问题 |
|---|---|
| C1 | `files.format` 字段被错标（`.svg` 标成 `JPEG`），前端规避，未修底层 |
| C2 | 转换历史查询接口（conversions 表）未做 |

**用户体验待优化**：

| # | 项目 |
|---|---|
| D1 | 进度条显示"预计剩余秒数" |
| D2 | 抽 `GenerationProgress` 组件（三处复用） |
| D3 | 删除 toast 改用组件内浮层（代替 URL query） |
| D4 | `/tools` 介绍页入场动画 |
| D5 | `?tab=` URL 同步（切 tab 时更新 URL） |

**上线前必做**：

| # | 任务 | 风险 |
|---|---|---|
| E1 | JWT secret 换随机 32 字节 | 🔴 token 伪造 |
| E2 | 文件存储换 R2/OSS | 🔴 容器重启丢文件 |
| E3 | HTTPS 证书 | 🔴 明文传输 |
| E4 | CORS 只允许生产域名 | 🟡 |
| E5 | 关闭 / 保护 Swagger | 🟡 |
| E6 | 数据库强密码 | 🟡 |

### 十四、新会话开始时的必读清单

**必读文档**：
1. `00-project-status.md`（本文件）
2. `07-ai开发规范.md`
3. **本附录（2026-10-01）**

**快速恢复上下文**：
- 项目路径：`C:\Users\z1804\Desktop\vector-graphics`
- 数据库账号：`znyh / Znyh617617`
- 管理员：`admin / Znyh617617`
- 测试用户：`111@qq.com / 111111`
- 一键启动：`node scripts/start-dev.js`
- 前端端口：3000，后端：8080，vectorizer：8000，esrgan：8001

**核心原则**：
1. 输出 md 用**四条反引号**包裹
2. 写文件**不要用** `Set-Content -Encoding UTF8`（会加 BOM）
3. 修文件前**先读原文件**
4. 每步**先确认输出**，再进下一步
5. 代码注释**写全**：Java 类头 Javadoc，Python 函数 docstring

---

## 附录：2026-10-02 T25 曲线编辑模块完成

### 一、本轮改动总览

**主题**：从"能看 SVG"到"能改 SVG"。在 SVG 编辑器里新增**曲线编辑模式**，与现有"图像变换"并列，通过右上角 Tab 切换。

### 二、新增功能（10 项）

| 功能 | 说明 | 状态 |
|---|---|---|
| 曲线编辑模式 | SVG 编辑器第二模式 | ✅ |
| 路径解析 | d 属性 ↔ 命令数组 | ✅ |
| 贝塞尔控制点 | 显示锚点（白方块）+ 控制柄（黄圆点） | ✅ |
| 拖动编辑 | 拖动控制点实时改曲线 | ✅ |
| 撤销/重做 | 路径编辑历史（50 步） | ✅ |
| 恢复原图 | 一键还原所有编辑 | ✅ |
| 图层显隐 | 眼睛图标切换 | ✅ |
| 一键/按类型隐藏 | 批量操作 | ✅ |
| 删除元素 | 行内垃圾桶按钮 | ✅ |
| 保存修改 | 保存编辑后的 SVG（隐藏元素自动移除） | ✅ |
| 元素过多警告 | 大 SVG 提示卡片（> 2000 元素） | ✅ |

### 三、新增文件

| 文件 | 行数 | 作用 |
|---|---|---|
| `frontend/src/lib/svg-path-parser.ts` | 317 | d 属性解析 / 序列化 / 编辑点提取 |
| `frontend/src/components/svg-editor/layer-panel.tsx` | 291 | 图层列表（显隐/删除/分页/按类型） |
| `frontend/src/components/svg-editor/path-edit-canvas.tsx` | 716 | 曲线编辑画布 |

### 四、关键修复

| 问题 | 解决方案 |
|---|---|
| 缩略图 MIN_SIZE 判断错（用原图大小判断） | 改用源文件真实大小判断 |
| SVG 显示不全（无 viewBox 时撑满裁切） | 从 width/height 生成 viewBox |
| useImperativeHandle 空依赖闭包 bug | 用 `selectedIdRef` 追踪最新值 |
| FilePickerModal 加载原图卡顿 | 改用 `thumbnailUrl` + `ThumbnailImage` |
| PowerShell 写文件吞掉 `${}` | 脚本用单引号字符串 |

### 五、已知问题

| 问题 | 状态 |
|---|---|
| 从本地选文件 → 刷新页面丢失状态 | 未修（可用 sessionStorage 恢复） |
| 圆/矩形/椭圆/线不能拖改属性 | 未做（下一步） |

### 六、下一步规划

| 任务 | 优先级 |
|---|---|
| **SVG 画板（从零创建）** | 下一模块 |
| 基本图形属性编辑（拖圆改半径） | T25 补充 |
| 快捷键（Ctrl+Z/Y、Delete） | 体验优化 |
| 文本 → SVG | 课程 deliverable b) |
| 2D 场景合成 | 课程 deliverable d) |

---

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