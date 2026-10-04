-- files 表加缩略图字段
ALTER TABLE files
ADD COLUMN thumbnail_url VARCHAR(512) DEFAULT NULL
COMMENT '缩略图 URL（200px 最长边 PNG）'
AFTER svg_url;