package com.svgplatform.modules.queue.consumer;

import com.svgplatform.common.constant.QueueNames;
import com.svgplatform.common.util.SvgSanitizer;
import com.svgplatform.infrastructure.storage.StorageService;
import com.svgplatform.infrastructure.vectorizer.VectorizerClient;
import com.svgplatform.modules.conversion.entity.Conversion;
import com.svgplatform.modules.conversion.repository.ConversionMapper;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import com.svgplatform.modules.sse.service.SseEmitterService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 异步转换消费者。
 * <p>
 * 替代原同步转换逻辑，接替耗时的 Python 算力调用。
 * 
 * 2026-10-27 压测改造引入。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ConvertConsumer {

    private final FileMapper fileMapper;
    private final ConversionMapper conversionMapper;
    private final StorageService storageService;
    private final VectorizerClient vectorizerClient;
    private final SseEmitterService sseService;

    @RabbitListener(queues = QueueNames.CONVERT_QUEUE)
    public void handleConvertTask(Map<String, Object> message) {
        Long fileId = Long.valueOf(message.get("fileId").toString());
        Long conversionId = Long.valueOf(message.get("conversionId").toString());
        String params = message.get("params") != null ? message.get("params").toString() : "{}";
        String taskId = message.get("taskId") != null ? message.get("taskId").toString() : null;

        log.info("[MQ Consumer] 开始处理转换: fileId={}, convId={}", fileId, conversionId);

        FileEntity file = fileMapper.selectById(fileId);
        Conversion conv = conversionMapper.selectById(conversionId);
        
        if (file == null || conv == null) {
            log.warn("[MQ Consumer] 找不到文件或记录: fileId={}, convId={}", fileId, conversionId);
            return;
        }

        // 幂等：MQ 重复投递时直接跳过，避免重复生成 SVG
        if ("success".equals(conv.getStatus())) {
            log.info("[MQ Consumer] 跳过已完成任务: convId={}", conversionId);
            if (taskId != null) sseService.complete(taskId);
            return;
        }

        try {
            // 更新状态为处理中
            conv.setStatus("processing");
            conversionMapper.updateById(conv);

            if (taskId != null) sseService.send(taskId, "progress", "{\"percent\":30,\"stage\":\"vectorizing\"}");

            // 从公共 URL 中提取真实的相对路径，防止 Windows 下前导斜杠被解析为绝对路径
            String originalUrl = file.getOriginalUrl();
            String relativePath = originalUrl;
            String prefix = "/static/uploads";
            if (relativePath.startsWith(prefix)) {
                relativePath = relativePath.substring(prefix.length());
            }
            // 剔除可能遗留的前导斜杠或反斜杠（兼容 Windows 环境）
            while (relativePath.startsWith("/") || relativePath.startsWith("\\")) {
                relativePath = relativePath.substring(1);
            }

            byte[] imageBytes = storageService.read(relativePath);

            // 调用 Python
            String svg = vectorizerClient.vectorize(imageBytes, file.getName(), params);
            svg = SvgSanitizer.sanitize(svg);

            // 保存 SVG
            String datePath = conv.getCreatedAt().format(java.time.format.DateTimeFormatter.ofPattern("yyyy/MM"));
            String baseName = java.util.UUID.randomUUID().toString().replace("-", "");
            String svgRelative = datePath + "/" + baseName + ".svg";
            storageService.store(svg.getBytes(StandardCharsets.UTF_8), svgRelative);
            String svgUrl = storageService.getPublicUrl(svgRelative);

            // 更新 File
            file.setSvgUrl(svgUrl);
            file.setWidth(parseDimension(svg, "width"));
            file.setHeight(parseDimension(svg, "height"));
            fileMapper.updateById(file);

            // 更新 Conversion
            conv.setStatus("success");
            conv.setResultUrl(svgUrl);
            conv.setFinishedAt(LocalDateTime.now());
            conversionMapper.updateById(conv);

            if (taskId != null) sseService.send(taskId, "progress", "{\"percent\":100,\"stage\":\"done\"}");
            log.info("[MQ Consumer] 转换成功: fileId={}", fileId);
            if (taskId != null) sseService.complete(taskId);

        } catch (Exception e) {
            log.error("[MQ Consumer] 转换失败: fileId={}", fileId, e);
            conv.setStatus("failed");
            conv.setErrorMessage(e.getMessage());
            conv.setFinishedAt(LocalDateTime.now());
            conversionMapper.updateById(conv);
            
            if (taskId != null) sseService.send(taskId, "error", "{\"message\":\"" + e.getMessage() + "\"}");
            if (taskId != null) sseService.complete(taskId);
            // 压测改造：不抛出异常，避免 MQ 无限重投引发雪崩。记录日志并作为异常业务处理完毕。
            // 如果生产环境需要重试，应使用死信队列（DLX）延迟重试，而不是死循环重投。
        }
    }

    private Integer parseDimension(String svg, String attr) {
        Matcher m = Pattern.compile(attr + "=\"(\\d+(?:\\.\\d+)?)").matcher(svg);
        return m.find() ? (int) Double.parseDouble(m.group(1)) : null;
    }
}