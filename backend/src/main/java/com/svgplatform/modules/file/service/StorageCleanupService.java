package com.svgplatform.modules.file.service;

import com.svgplatform.common.util.DistributedLock;
import com.svgplatform.infrastructure.storage.StorageProperties;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.PostFile;
import com.svgplatform.modules.community.entity.SiteConfig;
import com.svgplatform.modules.community.repository.PostFileMapper;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.community.repository.SiteConfigMapper;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Stream;

/**
 * 存储清理服务。
 * <p>
 * 职责：扫描 uploads/ 目录下的孤儿文件（数据库无引用），按策略移入 .trash 或删除。
 * <p>
 * <b>孤儿判定</b>：文件在 uploads/ 下、数据库任何表都未引用、修改时间超宽限期。
 * <p>
 * <b>删除策略</b>：
 * <ol>
 *   <li>扫到的孤儿 → 移到 uploads/.trash/YYYYMMDD/（不直接删）</li>
 *   <li>.trash 下超保留天数的文件 → 真删</li>
 *   <li>宽限期内（默认 1 天）的文件不动，避免误判"刚上传还没入库"的文件</li>
 * </ol>
 * <p>
 * <b>触发时机</b>：① 每天凌晨 3 点（@Scheduled）② 应用启动后 30 秒（补停机期间）③ 管理员手动接口
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StorageCleanupService {

    /** 配置：是否启用自动清理 */
    @Value("${app.cleanup.enabled:true}")
    private boolean enabled;

    /** 配置：宽限期（小时），修改时间在此之内的文件不动 */
    @Value("${app.cleanup.grace-period-hours:24}")
    private long gracePeriodHours;

    /** 配置：trash 保留天数，超期真删 */
    @Value("${app.cleanup.trash-retention-days:7}")
    private long trashRetentionDays;

    /** trash 目录名（隐藏目录，放在 uploads 下） */
    private static final String TRASH_DIR = ".trash";

    private final StorageProperties storageProperties;
    private final DistributedLock distributedLock;
    private final FileMapper fileMapper;
    private final UserMapper userMapper;
    private final PostMapper postMapper;
    private final PostFileMapper postFileMapper;
    private final SiteConfigMapper siteConfigMapper;

    // ==================== 触发入口 ====================

    /**
     * 定时任务：每天凌晨 3 点执行清理。
     */
    @Scheduled(cron = "0 0 3 * * ?")
    public void scheduledCleanup() {
        if (!enabled) {
            log.debug("[清理] 已禁用，跳过定时任务");
            return;
        }
        // 多实例部署时，只有一个实例能执行（其他实例立即跳过）
        boolean executed = distributedLock.tryLockForTask("cleanup:scheduled", () -> {
            log.info("[清理] 定时任务启动（已获锁）");
            CleanupResult r = cleanup();
            log.info("[清理] 定时任务完成：扫描 {} 个文件，孤儿 {} 个，移 trash {} 个，真删 {} 个",
                    r.scanned, r.orphans, r.movedToTrash, r.deleted);
        });
        if (!executed) {
            log.debug("[清理] 定时任务：未获得锁，跳过（其他实例在执行）");
        }
    }

    /**
     * 应用启动后跑一次（延迟 30 秒，避免启动时数据库未就绪）。
     * 覆盖场景：服务停机期间累积的孤儿文件。
     */
    @EventListener(ApplicationReadyEvent.class)
    public void onStartup() {
        if (!enabled) return;
        CompletableFuture.runAsync(() -> {
            try {
                Thread.sleep(30_000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            }
            log.info("[清理] 启动后清理开始");
            try {
                CleanupResult r = cleanup();
                log.info("[清理] 启动后清理完成：扫描 {} 个文件，孤儿 {} 个，移 trash {} 个，真删 {} 个",
                        r.scanned, r.orphans, r.movedToTrash, r.deleted);
            } catch (Exception e) {
                log.warn("[清理] 启动后清理失败", e);
            }
        });
    }

    // ==================== 核心逻辑 ====================

    /**
     * 执行一次完整清理，返回统计结果。
     *
     * @return 清理统计
     */
    public CleanupResult cleanup() {
        CleanupResult result = new CleanupResult();
        Path baseDir = Paths.get(storageProperties.getLocal().getBaseDir())
                .toAbsolutePath().normalize();
        Path trashRoot = baseDir.resolve(TRASH_DIR);

        if (!Files.exists(baseDir)) {
            log.info("[清理] uploads 目录不存在，跳过：{}", baseDir);
            return result;
        }

        // ① 收集数据库所有引用
        Set<String> refs = new HashSet<>();
        List<String> rawValues = new ArrayList<>();   // site_config 全文，宽松匹配
        collectReferences(refs, rawValues);
        log.debug("[清理] 收集到 {} 条 URL 引用 + {} 条原文配置", refs.size(), rawValues.size());

        // ② 扫描 + 移 trash
        scanAndMoveToTrash(baseDir, trashRoot, refs, rawValues, result);

        // ③ 清理 trash 里超期的
        cleanOldTrash(trashRoot, result);

        return result;
    }

    /**
     * 收集所有表里可能引用文件 URL 的字段。
     */
    private void collectReferences(Set<String> refs, List<String> rawValues) {
        // files 表
        for (FileEntity f : fileMapper.selectList(null)) {
            addIfNotBlank(refs, f.getOriginalUrl());
            addIfNotBlank(refs, f.getSvgUrl());
            addIfNotBlank(refs, f.getThumbnailUrl());
        }
        // posts.cover_url
        for (Post p : postMapper.selectList(null)) {
            addIfNotBlank(refs, p.getCoverUrl());
        }
        // post_files.url & thumbnail_url（快照字段）
        for (PostFile pf : postFileMapper.selectList(null)) {
            addIfNotBlank(refs, pf.getUrl());
            addIfNotBlank(refs, pf.getThumbnailUrl());
        }
        // users.avatar_url
        for (User u : userMapper.selectList(null)) {
            addIfNotBlank(refs, u.getAvatarUrl());
        }
        // site_config.config_value（JSON 里可能嵌 URL，整体当作原文宽松匹配）
        for (SiteConfig sc : siteConfigMapper.selectList(null)) {
            String v = sc.getConfigValue();
            if (v != null && !v.isBlank()) rawValues.add(v);
        }
    }

    /**
     * 扫描 uploads/ 下的所有文件，判定孤儿并移入 trash。
     */
    private void scanAndMoveToTrash(Path baseDir, Path trashRoot,
                                    Set<String> refs, List<String> rawValues,
                                    CleanupResult result) {
        long now = System.currentTimeMillis();
        long graceMs = gracePeriodHours * 3600_000L;

        try (Stream<Path> walk = Files.walk(baseDir)) {
            List<Path> files = walk
                    .filter(Files::isRegularFile)
                    .filter(p -> !p.startsWith(trashRoot))   // 跳过 .trash 自身
                    .toList();

            for (Path file : files) {
                result.scanned++;

                // 宽限期检查
                try {
                    long mtime = Files.getLastModifiedTime(file).toMillis();
                    if (now - mtime < graceMs) continue;
                } catch (IOException e) {
                    continue;
                }

                // 引用检查
                if (isReferenced(file, baseDir, refs, rawValues)) continue;

                // 孤儿 → 移 trash
                result.orphans++;
                Path rel = baseDir.relativize(file);
                Path target = trashRoot.resolve(todayStr()).resolve(rel);
                try {
                    Files.createDirectories(target.getParent());
                    Files.move(file, target, StandardCopyOption.REPLACE_EXISTING);
                    // 关键：move 不改变 mtime，显式刷新为当前时间，
                    // 否则老文件的 mtime 还在几周前，会被 cleanOldTrash 立即真删
                    Files.setLastModifiedTime(target, java.nio.file.attribute.FileTime.fromMillis(now));
                    result.movedToTrash++;
                    log.info("[清理] 移入 trash: {}", rel);
                } catch (IOException e) {
                    log.warn("[清理] 移入 trash 失败: {} err={}", rel, e.getMessage());
                }
            }
        } catch (IOException e) {
            log.warn("[清理] 扫描 uploads 失败: {}", e.getMessage());
        }
    }

    /**
     * 判断文件是否被数据库引用。
     * <p>
     * 匹配规则：用相对路径（如 {@code 2026/10/xxx.png}）去比对引用 URL 后缀。
     * 这样同时兼容相对 URL（{@code /static/uploads/2026/10/xxx.png}）
     * 和完整 URL（{@code http://host/static/uploads/2026/10/xxx.png}）。
     */
    private boolean isReferenced(Path file, Path baseDir, Set<String> refs, List<String> rawValues) {
        String rel = baseDir.relativize(file).toString().replace('\\', '/');
        String relWithSlash = "/" + rel;
        for (String r : refs) {
            if (r == null) continue;
            if (r.endsWith(relWithSlash) || r.endsWith(rel)) return true;
        }
        // site_config 里宽松匹配（只测相对路径出现）
        for (String v : rawValues) {
            if (v.contains(rel)) return true;
        }
        return false;
    }

    /**
     * 清理 .trash 里超保留天数的文件。
     */
    private void cleanOldTrash(Path trashRoot, CleanupResult result) {
        if (!Files.exists(trashRoot)) return;
        long cutoff = System.currentTimeMillis() - trashRetentionDays * 86400_000L;

        try (Stream<Path> walk = Files.walk(trashRoot)) {
            List<Path> files = walk.filter(Files::isRegularFile).toList();
            for (Path f : files) {
                try {
                    long mtime = Files.getLastModifiedTime(f).toMillis();
                    if (mtime < cutoff) {
                        Files.delete(f);
                        result.deleted++;
                        log.info("[清理] trash 真删: {}", trashRoot.relativize(f));
                    }
                } catch (IOException ignored) {
                }
            }
        } catch (IOException e) {
            log.warn("[清理] 扫描 trash 失败: {}", e.getMessage());
        }

        // 删空的 trash 子目录
        deleteEmptyDirs(trashRoot);
    }

    /**
     * 递归删除空目录（trash 内保留根，删子级）。
     */
    private void deleteEmptyDirs(Path root) {
        try (Stream<Path> walk = Files.walk(root)) {
            List<Path> dirs = walk
                    .filter(Files::isDirectory)
                    .filter(p -> !p.equals(root))
                    .sorted((a, b) -> b.getNameCount() - a.getNameCount())  // 从深到浅
                    .toList();
            for (Path d : dirs) {
                try (Stream<Path> s = Files.list(d)) {
                    if (s.findAny().isEmpty()) {
                        Files.delete(d);
                    }
                } catch (IOException ignored) {
                }
            }
        } catch (IOException ignored) {
        }
    }

    // ==================== 工具 ====================

    private static void addIfNotBlank(Set<String> set, String v) {
        if (v != null && !v.isBlank()) set.add(v);
    }

    private static String todayStr() {
        return LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
    }

    /**
     * 清理统计结果。
     */
    public static class CleanupResult {
        public int scanned;         // 扫描文件数
        public int orphans;         // 判定为孤儿的数量
        public int movedToTrash;    // 成功移入 trash 的数量
        public int deleted;         // 从 trash 真删的数量
    }
}