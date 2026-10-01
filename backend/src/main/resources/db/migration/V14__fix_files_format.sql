-- 修正 files.format 字段：按文件名后缀重设
--
-- 背景：早期代码把"原图格式"误写进 format 字段，
-- 导致 xxx.svg 文件的 format='JPEG'，前端只能按文件名后缀判断。
--
-- 修正逻辑：按 name 后缀重置为正确的实际格式。
-- conversions.source_format 字段不变（它记录的是原图格式，语义正确）。

UPDATE files SET format = 'SVG'  WHERE LOWER(name) LIKE '%.svg'  AND format != 'SVG';
UPDATE files SET format = 'PNG'  WHERE LOWER(name) LIKE '%.png'  AND format != 'PNG';
UPDATE files SET format = 'JPG'  WHERE (LOWER(name) LIKE '%.jpg' OR LOWER(name) LIKE '%.jpeg') AND format != 'JPG';
UPDATE files SET format = 'WEBP' WHERE LOWER(name) LIKE '%.webp' AND format != 'WEBP';