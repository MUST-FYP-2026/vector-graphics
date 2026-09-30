# 代码地图

本文件用于快速定位：**给定一个功能，涉及哪些文件**。

新会话开始时，AI 通过这张表快速找到相关代码，避免满仓库搜索。

---

## 一、后端功能定位

### 用户认证

| 层 | 文件 |
|---|---|
| 接口 | `modules/auth/controller/AuthController.java` |
| 业务 | `modules/auth/service/AuthService.java` |
| DTO | `modules/auth/dto/RegisterRequest.java`、`LoginRequest.java`、`LoginResponse.java` |
| 实体 | `modules/user/entity/User.java` |
| 数据 | `modules/user/repository/UserMapper.java` |
| JWT | `security/JwtTokenProvider.java`、`JwtAuthenticationFilter.java` |
| 安全配置 | `config/SecurityConfig.java` |

**端点**：`POST /api/auth/register`、`POST /api/auth/login`

### 用户资料

| 层 | 文件 |
|---|---|
| 接口 | `modules/user/controller/UserController.java` |
| 业务 | `modules/user/service/UserService.java` |
| DTO | `modules/user/dto/UserResponse.java`、`UpdateProfileRequest.java`、`UpdateUsernameRequest.java`、`UpdatePasswordRequest.java` |
| 转换 | `modules/user/converter/UserConverter.java` |

**端点**：`GET/PATCH /api/users/me`、`PATCH /api/users/me/username`、`PATCH /api/users/me/password`、`POST /api/users/me/avatar`、`GET /api/users/{username}`

### 图片转 SVG

| 层 | 文件 |
|---|---|
| 接口 | `modules/conversion/controller/ConversionController.java#convert` |
| 业务 | `modules/conversion/service/ConversionService.java#convert` |
| Python 客户端 | `infrastructure/vectorizer/VectorizerClient.java` |
| 配置 | `infrastructure/vectorizer/VectorizerProperties.java` |
| Python 服务 | `vectorizer/app/api/routes.py`、`app/services/engines/vtracer_engine.py` |

**端点**：`POST /api/conversions/convert`

### AI 放大（超分）

| 层 | 文件 |
|---|---|
| 接口 | `modules/conversion/controller/ConversionController.java#upscale` |
| 业务 | `modules/conversion/service/ConversionService.java#upscale` |
| Python 客户端 | `infrastructure/esrgan/EsrganClient.java` |
| 配置 | `infrastructure/esrgan/EsrganProperties.java` |
| Python 服务 | `esrgan-service/app/api/routes.py`、`app/services/engines/realesrgan_engine.py` |

**端点**：`POST /api/conversions/upscale`

### 转换记录查询

| 层 | 文件 |
|---|---|
| 接口 | `modules/conversion/controller/ConversionController.java#getById` |
| 业务 | `modules/conversion/service/ConversionService.java#getById` |
| DTO | `modules/conversion/dto/ConversionResponse.java` |

**端点**：`GET /api/conversions/{id}`

### 文件管理

| 层 | 文件 |
|---|---|
| 接口 | `modules/file/controller/FileController.java` |
| 业务 | `modules/file/service/FileService.java` |
| DTO | `modules/file/dto/FileResponse.java`、`BatchDeleteRequest.java` |
| 转换 | `modules/file/converter/FileConverter.java` |
| 实体 | `modules/file/entity/FileEntity.java` |
| 数据 | `modules/file/repository/FileMapper.java` |

**端点**：`GET /api/files/my`、`DELETE /api/files/{id}`、`POST /api/files/batch-delete`

### 文件存储

| 层 | 文件 |
|---|---|
| 接口 | `infrastructure/storage/StorageService.java` |
| 本地实现 | `infrastructure/storage/LocalStorageService.java` |
| 配置 | `infrastructure/storage/StorageProperties.java` |
| 静态映射 | `config/WebMvcConfig.java` |

---

## 二、前端功能定位

### 页面

| 路由 | 文件 |
|---|---|
| `/` | `app/page.tsx` |
| `/login` | `app/(auth)/login/page.tsx` |
| `/register` | `app/(auth)/register/page.tsx` |
| `/tools/image-to-svg` | `app/(main)/tools/image-to-svg/page.tsx` |
| `/tools/image-upscale` | `app/(main)/tools/image-upscale/page.tsx` |
| `/my/files` | `app/(main)/my/files/page.tsx` |
| `/profile/[username]` | `app/(main)/profile/[username]/page.tsx` |
| `/settings` | `app/(main)/settings/page.tsx` |

### API 调用

| 功能 | 文件 |
|---|---|
| 通用请求 | `lib/api/client.ts` |
| 认证 | `lib/api/auth.ts` |
| 用户 | `lib/api/users.ts` |
| 转换 | `lib/api/conversion.ts` |
| 超分 | `lib/api/upscale.ts` |
| 文件 | `lib/api/files.ts` |

### 状态管理

| 状态 | 文件 |
|---|---|
| 认证态 | `stores/auth-store.ts`（Zustand + localStorage 持久化） |
| 服务端状态 | TanStack Query（Provider 在 `components/providers.tsx`） |

### 关键组件

| 组件 | 文件 | 作用 |
|---|---|---|
| 导航栏 | `components/layout/header.tsx` | 卡片式导航 + 头像下拉框 |
| 全局 Provider | `components/providers.tsx` | QueryClient + hydrate |
| 登录守卫 | `components/require-auth.tsx` | 未登录跳 /login |
| 图片查看器 | `components/image-viewer.tsx` | 全屏 + 缩放 + 拖拽 |
| 头像裁剪 | `components/avatar-cropper.tsx` | react-easy-crop |
| 粒子动画 | `components/particle-progress.tsx` | 超分进度效果 |

---

## 三、数据库表定位

| 表 | 相关 Java 文件 |
|---|---|
| `users` | `modules/user/` |
| `files` | `modules/file/` |
| `conversions` | `modules/conversion/` |
| `posts` / `comments` / `likes` / `favorites` / `tags` / `post_tags` / `reports` | ⏳ 预留，无代码 |

**迁移脚本**：`backend/src/main/resources/db/migration/`

---

## 四、Python 服务定位

### vectorizer（端口 8000）

| 功能 | 文件 |
|---|---|
| 入口 | `app/main.py` |
| 路由 | `app/api/routes.py` |
| 引擎接口 | `app/services/engines/base.py` |
| VTracer 实现 | `app/services/engines/vtracer_engine.py` |
| 服务层 | `app/services/vectorizer.py` |

### esrgan-service（端口 8001）

| 功能 | 文件 |
|---|---|
| 入口 | `app/main.py` |
| 路由 | `app/api/routes.py` |
| 引擎接口 | `app/services/engines/base.py` |
| Real-ESRGAN 实现 | `app/services/engines/realesrgan_engine.py` |
| 服务层 | `app/services/upscaler.py` |
| 权重目录 | `weights/` |

---

## 五、配置文件定位

| 文件 | 作用 |
|---|---|
| `backend/src/main/resources/application.yml` | 主配置（端口、上传限制、MyBatis-Plus） |
| `backend/src/main/resources/application-dev.yml` | 开发环境（MySQL、Redis、RabbitMQ、JWT、esrgan） |
| `frontend/.env.local` | 前端环境变量（API 地址） |
| `vectorizer/.env` | 矢量化服务配置 |
| `esrgan-service/.env` | 超分服务配置 |
| `docker-compose.yml` | 中间件容器定义 |
| `scripts/start-dev.js` | 一键启动脚本 |

---

## 六、常用数据库操作

```powershell
# 查看所有表
docker exec vg-mysql mysql -uznyh -pZnyh617617 vector_graphics -e "SHOW TABLES;"

# 查看用户
docker exec vg-mysql mysql -uznyh -pZnyh617617 vector_graphics -e "SELECT id, email, username FROM users;"

# 查看最近转换
docker exec vg-mysql mysql -uznyh -pZnyh617617 vector_graphics -e "SELECT id, file_id, source_format, target_format, status FROM conversions ORDER BY id DESC LIMIT 5;"

# 查看迁移历史
docker exec vg-mysql mysql -uznyh -pZnyh617617 vector_graphics -e "SELECT version, description, success FROM flyway_schema_history;"
```

---

## 七、功能→文件速查

| 想改什么 | 打开哪个文件 |
|---|---|
| 登录逻辑 | `modules/auth/service/AuthService.java` |
| JWT 有效期 | `application-dev.yml` 的 `app.jwt.expiration` |
| 上传大小限制 | `application.yml` 的 `spring.servlet.multipart.max-file-size` |
| SVG 转换参数 | `modules/conversion/service/ConversionService.java#convert` |
| 超分模型选择 | `esrgan-service/app/api/routes.py` |
| 超分 tile 大小 | `esrgan-service/app/services/engines/realesrgan_engine.py#_detect_device` |
| 首页文案 | `app/page.tsx` |
| 导航栏 | `components/layout/header.tsx` |
| 超分粒子动画 | `components/particle-progress.tsx` |
| 数据库新字段 | `backend/src/main/resources/db/migration/V{N}__*.sql` |
| 新增 API | `modules/{模块}/controller/` + `service/` + `dto/` |




---

## 附录：2026-09-28 新增文件定位

### 后端

| 功能 | 文件 |
|---|---|
| 评分 Entity | `modules/community/entity/Rating.java` |
| 评分 Mapper | `modules/community/repository/RatingMapper.java` |
| 评分 Service | `modules/community/service/RatingService.java` |
| 评分 Controller | `modules/community/controller/RatingController.java` |
| 评分 DTO | `dto/RatingCreateRequest.java` / `RatingResponse.java` / `RatingStatsResponse.java` |
| 站点配置 Entity | `modules/community/entity/SiteConfig.java` |
| 站点配置 Service | `modules/community/service/SiteConfigService.java` |
| 站点配置 Controller | `modules/community/controller/SiteConfigController.java` |
| 公告 DTO | `dto/AnnouncementResponse.java` |
| 生产配置 | `resources/application-prod.yml` |

### 前端

| 功能 | 文件 |
|---|---|
| 评分弹窗 | `components/community/rating-modal.tsx` |
| 评分分布弹窗 | `components/community/rating-distribution-modal.tsx` |
| 背景组件 | `components/background/attractor-background.tsx` |
| 背景引擎 | `components/background/attractor-engine.ts` |
| 背景设置抽屉 | `components/background/background-settings.tsx` |
| 背景 Store | `stores/background-store.ts` |

### 部署文件

| 文件 | 用途 |
|---|---|
| `deploy/nginx.conf.example` | Nginx 反代配置 |
| `deploy/backend.Dockerfile.example` | 后端容器镜像 |
| `deploy/.env.example` | 生产环境变量 |

### 数据库迁移

| 文件 | 内容 |
|---|---|
| `V6__add_ratings.sql` | 评分表 |
| `V7__add_download_count.sql` | 下载数字段 |
| `V8__add_site_config.sql` | 站点配置表 |
| `V9__add_performance_indexes.sql` | 性能索引 |

### 快速定位

| 想改什么 | 打开哪个文件 |
|---|---|
| 评分规则（1-10 分） | `RatingService.submit` + `RatingCreateRequest` |
| 推荐统计 | `RatingService.stats` 的 `recStats` 部分 |
| 公告内容 | 数据库 `site_config` 表的 `announcement` 行 |
| 背景吸引子系统 | `attractor-engine.ts` 的 `SYSTEMS` 对象 |
| 背景参数默认值 | `background-store.ts` 的 `DEFAULT_BACKGROUND_PARAMS` |
| 每系统默认参数 | `background-store.ts` 的 `SYSTEM_DEFAULT_OVERRIDES` |
| 波纹强度 | `particle-progress.tsx` 的 `RIPPLE_FORCE` 和 `strength` |



---

## 附录：2026-09-28 管理员系统定位

### 后端

| 功能 | 文件 |
|---|---|
| 用户管理 | `modules/admin/controller/AdminUserController.java` + `service/AdminUserService.java` |
| 作品管理 | `modules/admin/controller/AdminPostController.java` + `service/AdminPostService.java` |
| 评论管理 | `modules/admin/controller/AdminCommentController.java` + `service/AdminCommentService.java` |
| 公告管理 | `modules/admin/controller/AdminSiteConfigController.java` |
| 评论 DTO | `modules/admin/dto/AdminCommentResponse.java` |
| 状态请求 | `modules/admin/dto/UpdateStatusRequest.java` |
| 管理员初始化 | `config/AdminInitializer.java` |

### 前端

| 功能 | 文件 |
|---|---|
| 管理后台 | `app/admin/page.tsx` |
| 管理员 API | `lib/api/admin.ts` |
| 管理员守卫 | `components/require-admin.tsx` |
| 导航入口 | `components/layout/header.tsx` 的 `user.role === 'admin'` 判断 |

### 快速定位

| 想改什么 | 打开哪个文件 |
|---|---|
| 管理员账号 | `config/AdminInitializer.java` |
| 封禁逻辑 | `AdminUserService.updateStatus` |
| 作品隐藏/删除 | `AdminPostService.updateStatus` |
| 评论隐藏/删除 | `AdminCommentService.updateStatus` |
| 公告 | 数据库 `site_config` 表 `announcement` 键 |




---

## 附录：2026-09-28 统计 + 部署相关

### 后端

| 功能 | 文件 |
|---|---|
| 平台统计 | `modules/stats/controller/StatsController.java` + `service/StatsService.java` |
| 统计 DTO | `modules/stats/dto/StatsOverview.java` + `DailyCount.java` |
| SVG 清洗 | `common/util/SvgSanitizer.java` |

### 前端

| 功能 | 文件 |
|---|---|
| 统计 API | `lib/api/stats.ts` |
| 统计组件 | `app/community/page.tsx` 的 `StatsBanner` |
| 公告图片上传 | `app/admin/page.tsx` 的 `AnnouncementTab` |
| 上传 API | `lib/api/admin.ts` 的 `adminUploadAnnouncementImage` |

### 部署文件

| 文件 | 用途 |
|---|---|
| `application-prod.yml` | 生产配置（环境变量驱动） |
| `deploy/nginx.conf.example` | 基础反代 |
| `deploy/nginx-https.conf.example` | HTTPS 反代 |
| `deploy/backend.Dockerfile.example` | 后端镜像 |
| `deploy/.env.example` | 环境变量模板 |

### 快速定位

| 想改什么 | 打开哪个文件 |
|---|---|
| 统计指标 | `StatsService.overview` |
| SVG 清洗规则 | `SvgSanitizer` 的正则 Pattern |
| CORS 域名 | `SecurityConfig.corsConfigurationSource`（读 `CORS_ORIGINS`） |
| 公告上传限制 | `AdminSiteConfigController.uploadImage` |










---

## 附录：2026-09-29 新增定位

### 一、管理员模块

| 功能 | 后端文件 | 前端文件 |
|---|---|---|
| 用户管理 | `modules/admin/controller/AdminUserController.java` + `service/AdminUserService.java` | `app/admin/page.tsx` |
| 作品管理 | `AdminPostController.java` + `AdminPostService.java` | 同上 |
| 评论管理 | `AdminCommentController.java` + `AdminCommentService.java` | 同上 |
| 标签管理 | `AdminTagController.java` + `AdminTagService.java` | 同上 |
| 作品标签编辑 | `AdminPostTagController.java` | 同上 |
| 公告管理 | `AdminSiteConfigController.java` | 同上 |
| 管理员初始化 | `config/AdminInitializer.java` | — |
| 管理员守卫 | — | `components/require-admin.tsx` |
| 管理员 API | — | `lib/api/admin.ts` |

### 二、统计模块

| 功能 | 后端文件 | 前端文件 |
|---|---|---|
| 平台统计 | `modules/stats/controller/StatsController.java` + `service/StatsService.java` | `components/stats-banner.tsx` |
| 统计 DTO | `modules/stats/dto/StatsOverview.java` + `DailyCount.java` | — |
| 登录日志 | `modules/stats/entity/LoginLog.java` + `repository/LoginLogMapper.java` | — |
| 统计 API | — | `lib/api/stats.ts` |

### 三、SVG 安全

| 功能 | 文件 |
|---|---|
| SVG 清洗 | `common/util/SvgSanitizer.java` |

### 四、前端新增组件

| 组件 | 作用 |
|---|---|
| `components/require-admin.tsx` | 管理员守卫 |
| `components/community/tag-editor-modal.tsx` | 标签编辑弹窗 |
| `components/favorite-folders-panel.tsx` | 收藏夹面板 |
| `components/image-cropper.tsx` | 通用图片裁剪 |
| `components/stats-banner.tsx` | 统计 Banner |
| `components/feature-intro.tsx` | 首页功能卡片（已废弃，不再使用） |

### 五、快速定位补充

| 想改什么 | 打开哪个文件 |
|---|---|
| 管理员账号密码 | `config/AdminInitializer.java` |
| 用户封禁逻辑 | `AdminUserService.updateStatus` |
| 作品隐藏 / 删除 | `AdminPostService.updateStatus` |
| 评论隐藏 / 删除 | `AdminCommentService.updateStatus` |
| 公告 | 数据库 `site_config` 表 `announcement` 键 |
| 统计指标 | `StatsService.overview` |
| SVG 清洗规则 | `SvgSanitizer` 的正则 Pattern |
| CORS 域名 | `SecurityConfig.corsConfigurationSource`（读 `CORS_ORIGINS`） |
| 登录日志记录 | `AuthService.login` 成功后 |
| 标签统计修复 | `V11__fix_tag_stats.sql` |





---

## 附录：2026-10-01 新增定位

### temp 文件机制

| 层 | 文件 |
|---|---|
| 转换改 temp | `modules/conversion/service/ConversionService.java` |
| commit 逻辑 | `modules/file/service/FileService.java#commit` |
| commit 接口 | `modules/file/controller/FileController.java` |
| 前端保存 | `app/(main)/tools/image-to-svg/page.tsx`、`image-upscale/page.tsx` |
| 清理定时任务 | `FileService#cleanupExpiredTemp` |

### 缩略图

| 层 | 文件 |
|---|---|
| 生成服务 | `modules/file/service/ThumbnailService.java` |
| 迁移 | `db/migration/V13__add_thumbnail_url.sql` |
| 前端组件 | `components/thumbnail-image.tsx` |
| 社区封面 | `PostService#pickCoverUrl` |

### 标签实时统计

| 层 | 文件 |
|---|---|
| 查询方法 | `modules/community/repository/TagMapper.java#listAllWithRealCount` |
| 接口 | `modules/community/controller/TagController.java` |

### 我的文件齿轮菜单

| 功能 | 文件 |
|---|---|
| 卡片齿轮 + 菜单 | `app/(main)/my/files/page.tsx` |
| 重命名接口 | `FileController#rename` + `RenameRequest.java` |
| 下载路径选择 | `my/files/page.tsx#handleConfirmDownload`（用 `showSaveFilePicker`） |

### SVG→PNG 面板

| 层 | 文件 |
|---|---|
| 核心工具 | `lib/utils/svg-to-png.ts` |
| 面板组件 | `components/svg-to-png-panel.tsx` |
| 进度条常量 | `lib/constants.ts` |

### 导航栏下拉 + 工作台介绍页

| 功能 | 文件 |
|---|---|
| 下拉菜单 | `components/layout/header.tsx` |
| 介绍页 | `app/(main)/tools/page.tsx` |

### 保存命名对话框

| 层 | 文件 |
|---|---|
| 组件 | `components/save-name-dialog.tsx` |
| 使用处 | `image-to-svg/page.tsx`、`image-upscale/page.tsx`、`svg-to-png-panel.tsx` |

### 通用确认弹窗

| 层 | 文件 |
|---|---|
| 组件 | `components/confirm-dialog.tsx` |
| 使用处 | `community/post/[id]/page.tsx`（删除作品） |

### VTracer 参数优化

| 层 | 文件 |
|---|---|
| 前端参数 | `app/(main)/tools/image-to-svg/page.tsx`（`MODES` 常量） |
| 饱和度预处理 | `vectorizer/app/services/engines/vtracer_engine.py` |
| 图片尺寸限制 | 同上（`MAX_IMAGE_SIZE`） |