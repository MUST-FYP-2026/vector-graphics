-- V15: post_files 加缩略图快照列
-- 背景：作品详情页「作品原图」Tab 直接 <img src={svgUrl}> 会走 CPU 光栅化，大 SVG 卡。
--       post_files 是快照设计（源文件删除也要能展示），缩略图也应存快照。
-- 回填：从 files 表按 file_id join 一次，源文件已删的保持 NULL。

ALTER TABLE post_files
ADD COLUMN thumbnail_url VARCHAR(512) NULL COMMENT '缩略图 URL 快照' AFTER url;

UPDATE post_files pf
INNER JOIN files f ON pf.file_id = f.id
SET pf.thumbnail_url = f.thumbnail_url
WHERE f.thumbnail_url IS NOT NULL AND f.thumbnail_url != '';