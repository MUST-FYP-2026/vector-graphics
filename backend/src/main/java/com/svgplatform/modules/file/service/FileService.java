package com.svgplatform.modules.file.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.util.SvgSanitizer;
import com.svgplatform.infrastructure.storage.StorageService;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

    private static final Pattern SVG_WIDTH = Pattern.compile("width\\s*=\\s*[\"'](\\d+(?:\\.\\d+)?)(?:px)?[\"']");
    private static final Pattern SVG_HEIGHT = Pattern.compile("height\\s*=\\s*[\"'](\\d+(?:\\.\\d+)?)(?:px)?[\"']");
    private static final Pattern SVG_VIEWBOX = Pattern.compile("viewBox\\s*=\\s*[\"']([^\"']+)[\"']");

    private final FileMapper fileMapper;
    private final StorageService storageService;

    public List<FileEntity> listMine(Long userId) {
        return fileMapper.selectList(
                new LambdaQueryWrapper<FileEntity>()
                        .eq(FileEntity::getUserId, userId)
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
     * 保存编辑后的 SVG 为新文件。
     * <p>
     * 流程：清洗 SVG → 解析宽高 → 生成路径 → 存盘 → 写库。
     * source 固定为 "edit"，格式固定为 "SVG"，originalUrl 与 svgUrl 相同。
     *
     * @param userId     当前用户 ID
     * @param name       文件名（不含扩展名）
     * @param svgContent SVG 完整字符串
     * @return 新创建的文件记录
     */
    @Transactional
    public FileEntity saveSvg(Long userId, String name, String svgContent) {
        String cleaned = SvgSanitizer.sanitize(svgContent);
        if (cleaned == null || cleaned.isBlank()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "SVG 内容为空");
        }

        int[] dims = parseSvgSize(cleaned);

        String baseName = sanitizeName(name);
        String filename = baseName + ".svg";
        String relative = buildRelativePath(baseName);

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
        return file;
    }

    private String sanitizeName(String name) {
        if (name == null || name.isBlank()) return "edited";
        String s = name.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
        if (s.length() > 100) s = s.substring(0, 100);
        return s.isEmpty() ? "edited" : s;
    }

    private String buildRelativePath(String baseName) {
        LocalDate now = LocalDate.now();
        String uuid = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        return String.format("%d/%02d/%s_%s.svg",
                now.getYear(), now.getMonthValue(), baseName, uuid);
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