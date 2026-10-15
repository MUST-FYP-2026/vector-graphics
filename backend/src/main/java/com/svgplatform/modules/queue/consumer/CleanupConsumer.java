package com.svgplatform.modules.queue.consumer;

import com.svgplatform.common.constant.QueueNames;
import com.svgplatform.modules.file.service.FileService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/**
 * temp 文件清理消费者。
 * <p>
 * 定时任务发消息后，由本消费者执行实际清理。
 * <p>
 * 多实例部署时：
 * <ul>
 *   <li>每个实例的 @Scheduled 都发一次消息（可能重复）</li>
 *   <li>但 RabbitMQ 保证每条消息只被一个消费者拿到</li>
 *   <li>所以实际清理只执行一次（同一时刻）</li>
 * </ul>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CleanupConsumer {

    private final FileService fileService;

    @RabbitListener(queues = QueueNames.CLEANUP_QUEUE)
    public void handle(String ignored) {
        log.debug("[MQ] temp 清理任务开始");
        fileService.doCleanupExpiredTemp();
    }
}
