package com.svgplatform.config;

import com.svgplatform.infrastructure.storage.StorageProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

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

        registry.addResourceHandler(prefix + "**")
                .addResourceLocations(baseDir);
    }
}
