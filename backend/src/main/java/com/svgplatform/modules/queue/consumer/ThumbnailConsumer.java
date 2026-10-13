package com.svgplatform.modules.queue.consumer;

import com.svgplatform.common.constant.QueueNames;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import com.svgplatform.modules.file.service.ThumbnailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/**
 * 缩略图生成消费者。
 * <p>
 * 从队列收到 fileId → 从 DB 读 FileEntity → 调 ThumbnailService 同步生成。
 * <p>
 * 消息重试由 Spring AMQP 处理（application-dev.yml 配置 3 次），
 * 重试耗尽自动进死信队列。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ThumbnailConsumer {

    private final FileMapper fileMapper;
    private final ThumbnailService thumbnailService;

    @RabbitListener(queues = QueueNames.THUMBNAIL_QUEUE)
    public void handle(Long fileId) {
        if (fileId == null) return;
        FileEntity file = fileMapper.selectById(fileId);
        if (file == null) {
            log.warn("[MQ] 缩略图任务：文件不存在，fileId={}", fileId);
            return;
        }
        log.debug("[MQ] 缩略图任务开始：fileId={}", fileId);
        thumbnailService.generateSync(file);
    }
}
