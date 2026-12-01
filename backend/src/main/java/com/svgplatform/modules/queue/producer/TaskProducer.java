package com.svgplatform.modules.queue.producer;

import com.svgplatform.common.constant.QueueNames;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

/**
 * 异步任务生产者。
 * <p>
 * 业务代码通过本类发消息，不直接操作 RabbitTemplate。
 * <p>
 * <b>消息体</b>：尽量传 ID（Long），消费者从 DB 重新读数据。
 * 避免传完整实体导致跨版本序列化不兼容。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class TaskProducer {

    private final RabbitTemplate rabbitTemplate;

    /**
     * 发缩略图生成任务。
     *
     * @param fileId 文件 ID（消费者会从 DB 重新读 FileEntity）
     */
    public void sendThumbnailTask(Long fileId) {
        if (fileId == null) return;
        try {
            log.debug("[MQ] 发送缩略图任务: fileId={}", fileId);
            rabbitTemplate.convertAndSend(
                    QueueNames.EXCHANGE,
                    QueueNames.THUMBNAIL_ROUTING_KEY,
                    fileId
            );
        } catch (Exception e) {
            log.warn("[MQ] 发送缩略图任务失败 (RabbitMQ 未就绪或连接异常，降级忽略): fileId={}, error={}", fileId, e.getMessage());
        }
    }

    /**
     * 发 temp 文件清理任务（无参数）。
     * <p>
     * 多实例部署时，定时任务每实例都会发一次消息，
     * 但 RabbitMQ 保证同一条消息只被一个消费者拿到 → 只有一个实例执行清理。
     */
    public void sendCleanupTempTask() {
        try {
            log.debug("[MQ] 发送 temp 清理任务");
            rabbitTemplate.convertAndSend(
                    QueueNames.EXCHANGE,
                    QueueNames.CLEANUP_ROUTING_KEY,
                    "cleanup"
            );
        } catch (Exception e) {
            log.warn("[MQ] 发送 temp 清理任务失败 (RabbitMQ 未就绪或连接异常，降级忽略): error={}", e.getMessage());
        }
    }
    /**
     * 发图片转 SVG 异步任务。
     *
     * @param fileId       文件 ID
     * @param conversionId 转换记录 ID
     * @param params       矢量化参数 JSON
     * @param taskId       SSE 进度任务 ID
     */
    /**
     * 发 AI 超分异步任务。
     */
    public void sendUpscaleTask(Long fileId, Long conversionId, String model, String taskId) {
        log.debug("[MQ] 发送超分任务: fileId={}, conversionId={}", fileId, conversionId);
        java.util.Map<String, Object> message = new java.util.HashMap<>();
        message.put("fileId", fileId);
        message.put("conversionId", conversionId);
        message.put("model", model);
        message.put("taskId", taskId);

        rabbitTemplate.convertAndSend(
                QueueNames.EXCHANGE,
                QueueNames.UPSCALE_ROUTING_KEY,
                message
        );
    }

    public void sendConvertTask(Long fileId, Long conversionId, String params, String taskId) {
        log.debug("[MQ] 发送转换任务: fileId={}, conversionId={}", fileId, conversionId);
        
        java.util.Map<String, Object> message = new java.util.HashMap<>();
        message.put("fileId", fileId);
        message.put("conversionId", conversionId);
        message.put("params", params);
        message.put("taskId", taskId);

        rabbitTemplate.convertAndSend(
                QueueNames.EXCHANGE,
                QueueNames.CONVERT_ROUTING_KEY,
                message
        );
    }
}