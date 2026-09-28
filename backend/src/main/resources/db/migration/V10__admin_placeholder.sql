-- V10: 管理员账号由 AdminInitializer 在启动时创建
-- 账号：admin
-- 密码：Znyh617617
-- 说明：BCrypt hash 每次生成都不同，无法直接写在 SQL 里，因此改用 Java 初始化器
-- 详见：backend/src/main/java/com/svgplatform/config/AdminInitializer.java

SELECT 1;