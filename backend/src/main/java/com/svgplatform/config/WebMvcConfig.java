package com.svgplatform.config;

import com.svgplatform.infrastructure.storage.StorageProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.config.annotation.CorsRegistry;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.TimeUnit;
import java.util.Arrays;
import java.util.List;

@Slf4j
@Configuration
@RequiredArgsConstructor
public class WebMvcConfig implements WebMvcConfigurer {

    private final StorageProperties storageProperties;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path base = Paths.get(storageProperties.getLocal().getBaseDir())
                .toAbsolutePath().normalize();

        // 目录必须提前存在，否则 Path.toUri() 不会补尾斜杠，
        // Spring 会把该位置当成文件而非目录，导致静态资源全部 404
        try {
            Files.createDirectories(base);
        } catch (IOException e) {
            log.warn("创建上传目录失败: {}", base, e);
        }

        String baseDir = base.toUri().toString();
        if (!baseDir.endsWith("/")) baseDir = baseDir + "/";   // 兜底，显式确保以 / 结尾

        String prefix = storageProperties.getLocal().getPublicPrefix();
        if (!prefix.endsWith("/")) prefix = prefix + "/";

        long maxAge = storageProperties.getLocal().getCacheMaxAgeSeconds();
        // 2026-10-16 新增：静态资源缓存头（配合 CDN 加速）
        // - public：允许 CDN / 中间代理缓存
        // - immutable：明确告诉浏览器此 URL 内容永不变（UUID 文件名保证）
        CacheControl cc = CacheControl.maxAge(maxAge, TimeUnit.SECONDS)
                .cachePublic()
                .immutable();
        log.info("静态资源缓存策略: prefix={}, maxAge={}s", prefix, maxAge);

        // SVG 放大查看器会将跨域图片绘制到 Canvas；静态资源也必须返回 CORS 头。
        // 与 SecurityConfig 共用 CORS_ORIGINS，避免主站改域名后静态图仍被浏览器拦截。
        String configuredOrigins = System.getenv("CORS_ORIGINS");
        if (configuredOrigins == null || configuredOrigins.isBlank()) {
            configuredOrigins = "http://localhost:3000,https://vector-graphics.de5.net";
        }
        List<String> allowedOrigins = Arrays.stream(configuredOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList();
        registry.addResourceHandler(prefix + "**")
                .addResourceLocations(baseDir)
                .setCacheControl(cc);
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String configuredOrigins = System.getenv("CORS_ORIGINS");
        if (configuredOrigins == null || configuredOrigins.isBlank()) {
            configuredOrigins = "http://localhost:3000,https://vector-graphics.de5.net";
        }
        String prefix = storageProperties.getLocal().getPublicPrefix();
        if (!prefix.endsWith("/")) prefix += "/";

        registry.addMapping(prefix + "**")
                .allowedOrigins(Arrays.stream(configuredOrigins.split(","))
                        .map(String::trim)
                        .filter(origin -> !origin.isEmpty())
                        .toArray(String[]::new))
                .allowedMethods("GET", "HEAD", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true)
                .maxAge(86400L);
    }
}
