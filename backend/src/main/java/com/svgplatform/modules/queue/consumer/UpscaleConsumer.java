package com.svgplatform.modules.queue.consumer;

import com.svgplatform.common.constant.QueueNames;
import com.svgplatform.infrastructure.esrgan.EsrganClient;
import com.svgplatform.infrastructure.storage.StorageService;
import com.svgplatform.modules.conversion.entity.Conversion;
import com.svgplatform.modules.conversion.repository.ConversionMapper;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import com.svgplatform.modules.sse.service.SseEmitterService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class UpscaleConsumer {

    private final FileMapper fileMapper;
    private final ConversionMapper conversionMapper;
    private final StorageService storageService;
    private final EsrganClient esrganClient;
    private final SseEmitterService sseService;

    @RabbitListener(queues = QueueNames.UPSCALE_QUEUE)
    public void handleUpscaleTask(Map<String, Object> message) {
        Long fileId = Long.valueOf(message.get("fileId").toString());
        Long conversionId = Long.valueOf(message.get("conversionId").toString());
        String model = message.get("model") != null ? message.get("model").toString() : "anime";
        String taskId = message.get("taskId") != null ? message.get("taskId").toString() : null;

        log.info("[MQ Upscale] 开始处理超分: fileId={}, convId={}", fileId, conversionId);

        FileEntity file = fileMapper.selectById(fileId);
        Conversion conv = conversionMapper.selectById(conversionId);

        if (file == null || conv == null) {
            log.warn("[MQ Upscale] 找不到文件或记录: fileId={}, convId={}", fileId, conversionId);
            return;
        }

        if ("success".equals(conv.getStatus())) {
            log.info("[MQ Upscale] 跳过已完成任务: convId={}", conversionId);
            if (taskId != null) sseService.complete(taskId);
            return;
        }

        try {
            conv.setStatus("processing");
            conversionMapper.updateById(conv);

            if (taskId != null) sseService.send(taskId, "progress", "{\"percent\":30,\"stage\":\"upscaling\"}");

            String originalUrl = file.getOriginalUrl();
            String relativePath = originalUrl;
            String prefix = "/static/uploads";
            if (relativePath.startsWith(prefix)) {
                relativePath = relativePath.substring(prefix.length());
            }
            while (relativePath.startsWith("/") || relativePath.startsWith("\\")) {
                relativePath = relativePath.substring(1);
            }

            byte[] imageBytes = storageService.read(relativePath);

            long startMs = System.currentTimeMillis();
            byte[] upscaledBytes = esrganClient.upscale(imageBytes, file.getName(), model);
            long endMs = System.currentTimeMillis();

            if (taskId != null) sseService.send(taskId, "progress", "{\"percent\":80,\"stage\":\"saving\"}");

            String datePath = conv.getCreatedAt().format(DateTimeFormatter.ofPattern("yyyy/MM"));
            String baseName = UUID.randomUUID().toString().replace("-", "");
            String upscaledRelative = datePath + "/" + baseName + "_upscaled.png";
            storageService.store(upscaledBytes, upscaledRelative);
            String upscaledUrl = storageService.getPublicUrl(upscaledRelative);

            Integer width = null, height = null;
            try {
                BufferedImage img = ImageIO.read(new ByteArrayInputStream(upscaledBytes));
                if (img != null) {
                    width = img.getWidth();
                    height = img.getHeight();
                }
            } catch (Exception ignored) {}

            file.setSvgUrl(upscaledUrl);
            file.setWidth(width);
            file.setHeight(height);
            fileMapper.updateById(file);

            conv.setStatus("success");
            conv.setResultUrl(upscaledUrl);
            conv.setFinishedAt(LocalDateTime.now());
            conversionMapper.updateById(conv);

            if (taskId != null) sseService.send(taskId, "progress", "{\"percent\":100,\"stage\":\"done\"}");
            log.info("[MQ Upscale] 超分成功: fileId={}, 耗时={}ms", fileId, endMs - startMs);
            if (taskId != null) sseService.complete(taskId);

        } catch (Exception e) {
            log.error("[MQ Upscale] 超分失败: fileId={}", fileId, e);
            conv.setStatus("failed");
            conv.setErrorMessage(e.getMessage());
            conv.setFinishedAt(LocalDateTime.now());
            conversionMapper.updateById(conv);

            if (taskId != null) sseService.send(taskId, "error", "{\"message\":\"" + e.getMessage() + "\"}");
            if (taskId != null) sseService.complete(taskId);
        }
    }
}