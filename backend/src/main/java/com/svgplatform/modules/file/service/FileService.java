package com.svgplatform.modules.file.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.util.DistributedLock;
import com.svgplatform.common.util.SvgSanitizer;
import com.svgplatform.modules.queue.producer.TaskProducer;
import com.svgplatform.infrastructure.storage.StorageService;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class FileService {

    private static final String PUBLIC_PREFIX = "/static/uploads/";
    private static final long MAX_PNG_SIZE = 20 * 1024 * 1024;

    private static final Pattern SVG_WIDTH = Pattern.compile("width\\s*=\\s*[\"'](\\d+(?:\\.\\d+)?)(?:px)?[\"']");
    private static final Pattern SVG_HEIGHT = Pattern.compile("height\\s*=\\s*[\"'](\\d+(?:\\.\\d+)?)(?:px)?[\"']");
    private static final Pattern SVG_VIEWBOX = Pattern.compile("viewBox\\s*=\\s*[\"']([^\"']+)[\"']");

    private final FileMapper fileMapper;
    private final StorageService storageService;
    private final ThumbnailService thumbnailService;
    private final DistributedLock distributedLock;
    private final TaskProducer taskProducer;

    /**
     * 我的文件列表。只返回 status='normal' 的文件。
     * temp 状态是转换/超分完成但用户还没点保存的临时文件。
     */
    public List<FileEntity> listMine(Long userId) {
        return fileMapper.selectList(
                new LambdaQueryWrapper<FileEntity>()
                        .eq(FileEntity::getUserId, userId)
                        .eq(FileEntity::getStatus, "normal")
                        .orderByDesc(FileEntity::getCreatedAt)
                        .last("LIMIT 200")
        );
    }

    @Transactional
    public void delete(Long userId, Long fileId) {
        FileEntity file = fileMapper.selectById(fileId);
        if (file == null || !file.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文件不存在");
        }
        removePhysicalFiles(file);
        fileMapper.deleteById(fileId);
    }

    @Transactional
    public void batchDelete(Long userId, List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return;
        }
        List<FileEntity> list = fileMapper.selectList(
                new LambdaQueryWrapper<FileEntity>()
                        .eq(FileEntity::getUserId, userId)
                        .in(FileEntity::getId, ids)
        );
        for (FileEntity f : list) {
            removePhysicalFiles(f);
        }
        if (!list.isEmpty()) {
            fileMapper.deleteBatchIds(list.stream().map(FileEntity::getId).toList());
        }
    }

    /**
     * 把 temp 文件"提交"为正式文件（用户点了"保存到我的文件"）。
     */
    @Transactional
    public FileEntity commit(Long userId, Long fileId, String newName) {
        FileEntity file = fileMapper.selectById(fileId);
        if (file == null || !file.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文件不存在");
        }
        if (newName != null && !newName.isBlank()) {
            file.setName(sanitizeName(newName));
        }
        file.setStatus("normal");
        fileMapper.updateById(file);
        log.info("提交临时文件: userId={}, fileId={}, name={}", userId, fileId, file.getName());
        taskProducer.sendThumbnailTask(file.getId());
        return file;
    }

    /**
     * 批量把多个 temp 文件提交为正式文件（供批量转 SVG 一键保存到「我的文件」）。
     */
    @Transactional
    public List<FileEntity> batchCommit(Long userId, List<Long> fileIds) {
        if (fileIds == null || fileIds.isEmpty()) {
            return List.of();
        }
        List<FileEntity> files = fileMapper.selectList(
                new LambdaQueryWrapper<FileEntity>()
                        .eq(FileEntity::getUserId, userId)
                        .in(FileEntity::getId, fileIds)
                        .ne(FileEntity::getStatus, "deleted")
        );
        for (FileEntity file : files) {
            if (!"normal".equals(file.getStatus())) {
                file.setStatus("normal");
                fileMapper.updateById(file);
                taskProducer.sendThumbnailTask(file.getId());
            }
        }
        log.info("批量提交临时文件: userId={}, count={}", userId, files.size());
        return files;
    }

    /**
     * 重命名文件（只改数据库 name 字段，不动物理文件）。
     */
    @Transactional
    public FileEntity rename(Long userId, Long fileId, String newName) {
        FileEntity file = fileMapper.selectById(fileId);
        if (file == null || !file.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "文件不存在");
        }
        if (newName == null || newName.isBlank()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "文件名不能为空");
        }
        file.setName(sanitizeName(newName));
        fileMapper.updateById(file);
        log.info("重命名文件: userId={}, fileId={}, newName={}", userId, fileId, newName);
        return file;
    }

    /**
     * 定时清理超过 1 小时的 temp 文件（DB + 物理文件）。
     * 每 30 分钟跑一次。
     */
    @Scheduled(fixedDelay = 10 * 60 * 1000L, initialDelay = 2 * 60 * 1000L)
    public void cleanupExpiredTemp() {
        // 2026-10-13 改为发 MQ 消息，多实例部署时消费者只执行一次
        taskProducer.sendCleanupTempTask();
    }

    /**
     * 实际的 temp 清理逻辑（由 cleanupExpiredTemp 加锁后调用）。
     * <p>
     * 注意：不加 @Transactional——同类内部调用不生效，且清理逻辑主要是
     * 文件删除 + DB 删除，逐条独立提交无副作用。
     */
    public void doCleanupExpiredTemp() {
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(10);
        List<FileEntity> temps = fileMapper.selectList(
                new LambdaQueryWrapper<FileEntity>()
                        .eq(FileEntity::getStatus, "temp")
                        .lt(FileEntity::getCreatedAt, cutoff)
        );
        if (temps.isEmpty()) return;
        for (FileEntity f : temps) {
            removePhysicalFiles(f);
            fileMapper.deleteById(f.getId());
        }
        log.info("清理过期 temp 文件 {} 个", temps.size());
    }

    @Transactional
    public FileEntity saveSvg(Long userId, String name, String svgContent) {
        String cleaned = SvgSanitizer.sanitize(svgContent);
        if (cleaned == null || cleaned.isBlank()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "SVG 内容为空");
        }

        int[] dims = parseSvgSize(cleaned);

        String baseName = sanitizeName(name);
        String filename = baseName + ".svg";
        String relative = buildRelativePath(baseName, "svg");

        byte[] bytes = cleaned.getBytes(StandardCharsets.UTF_8);
        storageService.store(bytes, relative);
        String url = storageService.getPublicUrl(relative);

        FileEntity file = new FileEntity();
        file.setUserId(userId);
        file.setName(filename);
        file.setOriginalUrl(url);
        file.setSvgUrl(url);
        file.setFormat("SVG");
        file.setSource("edit");
        file.setSize((long) bytes.length);
        file.setWidth(dims[0]);
        file.setHeight(dims[1]);
        file.setStatus("normal");
        file.setCreatedAt(LocalDateTime.now());
        fileMapper.insert(file);

        log.info("保存编辑 SVG: userId={}, fileId={}, size={}B", userId, file.getId(), bytes.length);
        taskProducer.sendThumbnailTask(file.getId());
        return file;
    }

    @Transactional
    public FileEntity savePng(Long userId, String name, MultipartFile file,
                              Integer width, Integer height) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "文件不能为空");
        }
        if (file.getSize() > MAX_PNG_SIZE) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "PNG 文件超过 20MB");
        }

        String baseName = sanitizeName(name);
        String filename = baseName + ".png";
        String relative = buildRelativePath(baseName, "png");

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            log.error("读取上传 PNG 失败", e);
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "读取文件失败");
        }

        storageService.store(bytes, relative);
        String url = storageService.getPublicUrl(relative);

        FileEntity entity = new FileEntity();
        entity.setUserId(userId);
        entity.setName(filename);
        entity.setOriginalUrl(url);
        entity.setSvgUrl(url);
        entity.setFormat("PNG");
        entity.setSource("svg2png");
        entity.setSize((long) bytes.length);
        entity.setWidth(width);
        entity.setHeight(height);
        entity.setStatus("normal");
        entity.setCreatedAt(LocalDateTime.now());
        fileMapper.insert(entity);

        log.info("保存栅格化 PNG: userId={}, fileId={}, size={}B, {}x{}",
                userId, entity.getId(), bytes.length, width, height);
        taskProducer.sendThumbnailTask(entity.getId());
        return entity;
    }

    private String sanitizeName(String name) {
        if (name == null || name.isBlank()) return "export";
        String s = name.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
        if (s.length() > 100) s = s.substring(0, 100);
        return s.isEmpty() ? "export" : s;
    }

    private String buildRelativePath(String baseName, String ext) {
        LocalDate now = LocalDate.now();
        String uuid = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        return String.format("%d/%02d/%s_%s.%s",
                now.getYear(), now.getMonthValue(), baseName, uuid, ext);
    }

    private int[] parseSvgSize(String svg) {
        Matcher wm = SVG_WIDTH.matcher(svg);
        Matcher hm = SVG_HEIGHT.matcher(svg);
        if (wm.find() && hm.find()) {
            try {
                return new int[]{
                        (int) Math.round(Double.parseDouble(wm.group(1))),
                        (int) Math.round(Double.parseDouble(hm.group(1)))
                };
            } catch (NumberFormatException ignored) {
            }
        }
        Matcher vbm = SVG_VIEWBOX.matcher(svg);
        if (vbm.find()) {
            String[] parts = vbm.group(1).trim().split("\\s+");
            if (parts.length == 4) {
                try {
                    return new int[]{
                            (int) Math.round(Double.parseDouble(parts[2])),
                            (int) Math.round(Double.parseDouble(parts[3]))
                    };
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return new int[]{0, 0};
    }

    private void removePhysicalFiles(FileEntity file) {
        deleteByUrl(file.getOriginalUrl());
        deleteByUrl(file.getSvgUrl());
        deleteByUrl(file.getThumbnailUrl());
    }

    private void deleteByUrl(String url) {
        if (url == null || !url.startsWith(PUBLIC_PREFIX)) {
            return;
        }
        String relative = url.substring(PUBLIC_PREFIX.length());
        try {
            storageService.delete(relative);
        } catch (Exception e) {
            log.warn("删除本地文件失败: {}", relative, e);
        }
    }
}