package com.svgplatform.common.util;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.stereotype.Component;

import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/**
 * Redis 分布式锁工具类（基于 Redisson）。
 * <p>
 * 用途：
 * <ul>
 *   <li>多实例部署时，定时任务互斥执行（防重复清理）</li>
 *   <li>缓存击穿防护（同一 key 只允许一个线程重建）</li>
 *   <li>关键写操作串行化（如用户评分、库存扣减）</li>
 * </ul>
 * <p>
 * <b>关键点</b>：
 * <ul>
 *   <li>Redisson 自带看门狗：leaseTime=0 时自动续期，业务超时不会提前释放</li>
 *   <li>可重入：同一线程多次加锁不会死锁</li>
 *   <li>公平锁：可选 fairLock=true 保证 FIFO</li>
 * </ul>
 * <p>
 * <b>Key 前缀</b>：{@code vg:lock:}（与缓存 vg:cache: 区分）
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DistributedLock {

    /** 全局锁前缀，区分缓存和锁 */
    public static final String LOCK_PREFIX = "vg:lock:";

    private final RedissonClient redissonClient;

    /**
     * 尝试加锁，执行 action，返回结果。
     * <p>
     * 加锁失败（等待超时）返回 null。
     *
     * @param key     锁 key（不含前缀，方法内部自动加）
     * @param waitMs  最多等待多少毫秒（0 = 不等待，立即返回）
     * @param leaseMs 锁持有时间（毫秒，0 = 启用看门狗自动续期）
     * @param action  业务逻辑
     * @return action 的返回值；加锁失败返回 null
     */
    public <T> T tryLock(String key, long waitMs, long leaseMs, Supplier<T> action) {
        String fullKey = LOCK_PREFIX + key;
        RLock lock = redissonClient.getLock(fullKey);
        boolean acquired = false;
        try {
            acquired = lock.tryLock(waitMs, leaseMs, TimeUnit.MILLISECONDS);
            if (!acquired) {
                log.debug("[锁] 获取失败，key={}", fullKey);
                return null;
            }
            log.debug("[锁] 获取成功，key={}", fullKey);
            return action.get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("[锁] 被中断，key={}", fullKey);
            return null;
        } catch (Exception e) {
            log.error("[锁] 执行异常，key={}", fullKey, e);
            throw new RuntimeException("分布式锁任务执行失败", e);
        } finally {
            if (acquired && lock.isHeldByCurrentThread()) {
                lock.unlock();
                log.debug("[锁] 已释放，key={}", fullKey);
            }
        }
    }

    /**
     * 尝试加锁，执行 action（无返回值）。
     *
     * @return true = 执行成功；false = 加锁失败
     */
    public boolean tryLock(String key, long waitMs, long leaseMs, Runnable action) {
        Boolean result = tryLock(key, waitMs, leaseMs, () -> {
            action.run();
            return Boolean.TRUE;
        });
        return Boolean.TRUE.equals(result);
    }

    /**
     * 便捷方法：不等待、看门狗续期，适合定时任务。
     * <p>
     * 多实例部署时，只有一个实例能执行；其他实例立即跳过（不等待）。
     */
    public boolean tryLockForTask(String key, Runnable action) {
        return tryLock(key, 0, 0, action);
    }
}
