package com.svgplatform.common.constant;

/**
 * RabbitMQ 队列 / 交换机 / 路由键常量。
 * <p>
 * 命名规范：
 * <ul>
 *   <li>交换机：{@code vg.exchange.<用途>}</li>
 *   <li>队列：{@code vg.queue.<业务>}</li>
 *   <li>路由键：{@code <业务>.<动作>}</li>
 * </ul>
 */
public final class QueueNames {

    /** 业务交换机（Topic 类型，方便按路由键分发） */
    public static final String EXCHANGE = "vg.exchange";

    // ==================== 缩略图生成 ====================
    /** 缩略图队列 */
    public static final String THUMBNAIL_QUEUE = "vg.queue.thumbnail";
    /** 缩略图路由键 */
    public static final String THUMBNAIL_ROUTING_KEY = "thumbnail.generate";

    // ==================== temp 文件清理 ====================
    /** temp 清理队列 */
    public static final String CLEANUP_QUEUE = "vg.queue.cleanup.temp";
    /** temp 清理路由键 */
    public static final String CLEANUP_ROUTING_KEY = "cleanup.temp";

    // ==================== SVG 转换任务 ====================
    /** 转换队列 */
    public static final String CONVERT_QUEUE = "vg.queue.convert";
    /** 转换路由键 */
    public static final String CONVERT_ROUTING_KEY = "convert.execute";

    // ==================== 超分任务 ====================
    /** 超分队列 */
    public static final String UPSCALE_QUEUE = "vg.queue.upscale";
    /** 超分路由键 */
    public static final String UPSCALE_ROUTING_KEY = "upscale.execute";

    // ==================== 死信队列 ====================
    /** 死信交换机（Direct 类型） */
    public static final String DLX_EXCHANGE = "vg.exchange.dlx";
    /** 死信队列（所有重试失败的消息进这里） */
    public static final String DLQ_QUEUE = "vg.queue.dlq";
    /** 死信路由键 */
    public static final String DLQ_ROUTING_KEY = "dlq";

    private QueueNames() {
    }
}
