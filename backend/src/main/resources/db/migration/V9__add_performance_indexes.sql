-- V9: 性能优化索引
-- 日期：2026-09-28

-- ============ posts 表 ============
-- 按"最多浏览"排序
CREATE INDEX idx_posts_status_view ON posts (status, view_count DESC);

-- 按"最多下载"排序
CREATE INDEX idx_posts_status_download ON posts (status, download_count DESC);

-- 按"最多收藏"排序
CREATE INDEX idx_posts_status_favorite ON posts (status, favorite_count DESC);

-- 按"最多评论"排序
CREATE INDEX idx_posts_status_comment ON posts (status, comment_count DESC);

-- 按"发布时间 + 用户"复合查询（个人主页）
CREATE INDEX idx_posts_user_status_created ON posts (user_id, status, created_at DESC);

-- ============ post_files 表 ============
-- 详情页按 sort_order 取文件
CREATE INDEX idx_post_files_post_sort ON post_files (post_id, sort_order);

-- ============ ratings 表 ============
-- 评分列表按时间倒序
CREATE INDEX idx_ratings_post_created ON ratings (post_id, created_at DESC);