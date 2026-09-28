-- V11: 补充预设标签 + 修正 usage_count 统计
INSERT IGNORE INTO tags (name, slug, usage_count) VALUES
('插画', 'illustration-x1', 0),
('图标', 'icon-x1', 0),
('Logo', 'logo-x1', 0),
('海报', 'poster-x1', 0),
('UI', 'ui-x1', 0),
('动漫', 'anime-x1', 0),
('人物', 'person-x1', 0),
('风景', 'landscape-x2', 0),
('建筑', 'building-x1', 0),
('抽象', 'abstract-x1', 0),
('极简', 'minimal-x1', 0),
('复古', 'retro-x1', 0),
('科幻', 'scifi-x1', 0),
('像素', 'pixel-x1', 0),
('手绘', 'sketch-x1', 0);

-- 全量重算 usage_count
UPDATE tags t SET usage_count = (
    SELECT COUNT(*) FROM post_tags pt
    INNER JOIN posts p ON p.id = pt.post_id AND p.status = 'normal'
    WHERE pt.tag_id = t.id
);