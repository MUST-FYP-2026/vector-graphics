package com.svgplatform.config;

import com.svgplatform.common.constant.QueueNames;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * RabbitMQ 配置。
 * <p>
 * <b>结构</b>：
 * <pre>
 * vg.exchange (Topic)
 *   ├─ thumbnail.generate → vg.queue.thumbnail
 *   └─ cleanup.temp       → vg.queue.cleanup.temp
 *
 * 消息重试 3 次仍失败 → vg.exchange.dlx (Direct) → vg.queue.dlq
 * </pre>
 * <p>
 * <b>关键配置</b>：
 * <ul>
 *   <li>Queue / Exchange 全部 durable（持久化，RabbitMQ 重启不丢）</li>
 *   <li>队列绑定 DLX（死信交换机），重试耗尽自动转 DLQ</li>
 *   <li>消息体用 Jackson 序列化（支持 POJO / Long / String）</li>
 * </ul>
 */
@Configuration
public class RabbitMQConfig {

    // ==================== 业务交换机 ====================

    @Bean
    public TopicExchange vgExchange() {
        return new TopicExchange(QueueNames.EXCHANGE, true, false);
    }

    // ==================== 缩略图队列 ====================

    @Bean
    public Queue thumbnailQueue() {
        return QueueBuilder.durable(QueueNames.THUMBNAIL_QUEUE)
                .withArgument("x-dead-letter-exchange", QueueNames.DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", QueueNames.DLQ_ROUTING_KEY)
                .build();
    }

    @Bean
    public Binding thumbnailBinding(Queue thumbnailQueue, TopicExchange vgExchange) {
        return BindingBuilder.bind(thumbnailQueue).to(vgExchange)
                .with(QueueNames.THUMBNAIL_ROUTING_KEY);
    }

    // ==================== temp 清理队列 ====================

    @Bean
    public Queue cleanupQueue() {
        return QueueBuilder.durable(QueueNames.CLEANUP_QUEUE)
                .withArgument("x-dead-letter-exchange", QueueNames.DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", QueueNames.DLQ_ROUTING_KEY)
                .build();
    }

    @Bean
    public Binding cleanupBinding(Queue cleanupQueue, TopicExchange vgExchange) {
        return BindingBuilder.bind(cleanupQueue).to(vgExchange)
                .with(QueueNames.CLEANUP_ROUTING_KEY);
    }

    // ==================== 转换队列 ====================

    @Bean
    public Queue convertQueue() {
        return QueueBuilder.durable(QueueNames.CONVERT_QUEUE)
                .withArgument("x-dead-letter-exchange", QueueNames.DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", QueueNames.DLQ_ROUTING_KEY)
                .build();
    }

    @Bean
    public Binding convertBinding(Queue convertQueue, TopicExchange vgExchange) {
        return BindingBuilder.bind(convertQueue).to(vgExchange)
                .with(QueueNames.CONVERT_ROUTING_KEY);
    }

    // ==================== 超分队列 ====================

    @Bean
    public Queue upscaleQueue() {
        return QueueBuilder.durable(QueueNames.UPSCALE_QUEUE)
                .withArgument("x-dead-letter-exchange", QueueNames.DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", QueueNames.DLQ_ROUTING_KEY)
                .build();
    }

    @Bean
    public Binding upscaleBinding(Queue upscaleQueue, TopicExchange vgExchange) {
        return BindingBuilder.bind(upscaleQueue).to(vgExchange)
                .with(QueueNames.UPSCALE_ROUTING_KEY);
    }

    // ==================== 死信交换机 + 死信队列 ====================

    @Bean
    public DirectExchange dlxExchange() {
        return new DirectExchange(QueueNames.DLX_EXCHANGE, true, false);
    }

    @Bean
    public Queue dlqQueue() {
        return QueueBuilder.durable(QueueNames.DLQ_QUEUE).build();
    }

    @Bean
    public Binding dlqBinding(Queue dlqQueue, DirectExchange dlxExchange) {
        return BindingBuilder.bind(dlqQueue).to(dlxExchange).with(QueueNames.DLQ_ROUTING_KEY);
    }

    // ==================== 消息序列化 ====================

    /**
     * 用 Jackson 序列化为 JSON，支持任意 POJO。
     * <p>
     * 默认是 Java 序列化（需要类实现 Serializable），改成 JSON 更通用。
     */
    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
