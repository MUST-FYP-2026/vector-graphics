package com.svgplatform.infrastructure.storage;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "app.storage")
public class StorageProperties {

    private String type = "local";
    private Local local = new Local();

    @Data
    public static class Local {
        private String baseDir = "./data/uploads";
        private String publicPrefix = "/static/uploads";

        /**
         * 静态资源 HTTP 缓存时长（秒）。
         *
         * 2026-10-16 新增（CDN/浏览器缓存）：
         * - 上传文件用 UUID 命名，URL 天然唯一，可以长期缓存
         * - dev 建议 60（方便调试），prod 建议 31536000（1 年）
         */
        private long cacheMaxAgeSeconds = 31536000;
    }
}