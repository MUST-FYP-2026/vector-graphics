package com.svgplatform.modules.conversion.service;

import com.svgplatform.common.util.SvgStatsUtil;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.util.SvgSanitizer;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.infrastructure.storage.StorageService;
import com.svgplatform.infrastructure.vectorizer.VectorizerClient;
import com.svgplatform.infrastructure.esrgan.EsrganClient;
import com.svgplatform.infrastructure.supersvg.SupersvgClient;
import com.svgplatform.modules.sse.service.SseEmitterService;
import com.svgplatform.modules.conversion.dto.BatchConvertItemResponse;
import com.svgplatform.modules.conversion.dto.BatchConvertResponse;
import com.svgplatform.modules.conversion.dto.ConversionResponse;
import com.svgplatform.modules.conversion.dto.UpscaleResponse;
import com.svgplatform.modules.conversion.dto.ConvertResponse;
import com.svgplatform.modules.conversion.entity.Conversion;
import com.svgplatform.modules.conversion.repository.ConversionMapper;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Slf4j
@Service
@RequiredArgsConstructor
public class ConversionService {

    private static final Set<String> ALLOWED_FORMATS = Set.of("PNG", "JPEG", "JPG", "WEBP");
    private static final long MAX_SIZE = 50 * 1024 * 1024L;

    private final FileMapper fileMapper;
    private final ConversionMapper conversionMapper;
    private final StorageService storageService;
    private final VectorizerClient vectorizerClient;
    private final EsrganClient esrganClient;
    private final SupersvgClient supersvgClient;
    private final SseEmitterService sseService;
    private final com.svgplatform.modules.queue.producer.TaskProducer taskProducer;

    /**
     * 统一的「调用远程服务拿 SVG」抽象。
     * VTracer 跑在本机 8000，SuperSVG 跑在云机 8002，两者接口契约一致，
     * 因此共用一套落库 / 清洗 / 存储流程。
     */
    @FunctionalInterface
    private interface SvgProducer {
        String produce(byte[] imageBytes, String filename, String params);
    }

    /** 
     * 异步图片转 SVG（VTracer 本机 CPU 服务）。
     * 仅落库并发送 MQ 消息，立即返回。实际耗时逻辑在 ConvertConsumer 中。
     */
    public ConvertResponse convert(Long userId, MultipartFile file, String params, String taskId) {
        sseService.send(taskId, "progress", "{\"percent\":5,\"stage\":\"uploading\"}");
        validate(file);

        String originalName = file.getOriginalFilename() == null ? "upload" : file.getOriginalFilename();
        String ext = extractExt(originalName);
        String format = ext.toUpperCase();
        String datePath = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy/MM"));
        String baseName = UUID.randomUUID().toString().replace("-", "");

        byte[] imageBytes;
        try {
            imageBytes = file.getBytes();
        } catch (Exception e) {
            throw new BusinessException("读取文件失败");
        }

        String originalRelative = datePath + "/" + baseName + "." + ext.toLowerCase();
        storageService.store(imageBytes, originalRelative);

        FileEntity fileEntity = new FileEntity();
        fileEntity.setUserId(userId);
        fileEntity.setName(originalName);
        fileEntity.setOriginalUrl(storageService.getPublicUrl(originalRelative));
        fileEntity.setFormat("SVG");
        fileEntity.setSource("convert");
        fileEntity.setSize((long) imageBytes.length);
        fileEntity.setStatus("temp");
        fileMapper.insert(fileEntity);

        Conversion conv = new Conversion();
        conv.setUserId(userId);
        conv.setFileId(fileEntity.getId());
        conv.setSourceFormat(format);
        conv.setTargetFormat("SVG");
        conv.setStatus("pending");
        conv.setParamsJson(params);
        conversionMapper.insert(conv);

        // 发送消息到 RabbitMQ
        taskProducer.sendConvertTask(fileEntity.getId(), conv.getId(), params, taskId);

        ConvertResponse resp = new ConvertResponse();
        resp.setConversionId(conv.getId());
        resp.setFileId(fileEntity.getId());
        resp.setStatus("processing"); // 标识已受理，正在后台处理
        resp.setOriginalUrl(fileEntity.getOriginalUrl());
        resp.setMessage("任务已提交，正在后台处理");
        return resp;
    }

    /** SuperSVG 矢量化（AutoDL 云机 GPU 服务，经端口转发隧道访问） */
    public ConvertResponse convertSupersvg(Long userId, MultipartFile file, String params, String taskId) {
        return doConvert(userId, file, params, taskId, supersvgClient::vectorize);
    }

    /**
     * 探测云机 GPU 服务是否就绪。
     * 云机关机、隧道未建立时返回 false，前端可据此提示用户先开机。
     */
    public boolean isSupersvgAvailable() {
        return supersvgClient.isAvailable();
    }

    private ConvertResponse doConvert(Long userId, MultipartFile file, String params,
                                      String taskId, SvgProducer producer) {
        sseService.send(taskId, "progress", "{\"percent\":5,\"stage\":\"uploading\"}");
        validate(file);

        String originalName = file.getOriginalFilename() == null ? "upload" : file.getOriginalFilename();
        String ext = extractExt(originalName);
        String format = ext.toUpperCase();
        String datePath = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy/MM"));
        String baseName = UUID.randomUUID().toString().replace("-", "");

        byte[] imageBytes;
        try {
            imageBytes = file.getBytes();
        } catch (Exception e) {
            throw new BusinessException("读取文件失败");
        }

        String originalRelative = datePath + "/" + baseName + "." + ext.toLowerCase();
        storageService.store(imageBytes, originalRelative);

        FileEntity fileEntity = new FileEntity();
        fileEntity.setUserId(userId);
        fileEntity.setName(originalName);
        fileEntity.setOriginalUrl(storageService.getPublicUrl(originalRelative));
        // 转换后文件为 SVG（原图格式记录在 conversions.source_format）
        fileEntity.setFormat("SVG");
        fileEntity.setSource("convert");
        // 转换完成后先标记为 temp，用户点"保存到我的文件"后再改 normal
        fileEntity.setSize((long) imageBytes.length);
        fileEntity.setStatus("temp");
        fileMapper.insert(fileEntity);

        Conversion conv = new Conversion();
        conv.setUserId(userId);
        conv.setFileId(fileEntity.getId());
        conv.setSourceFormat(format);
        conv.setTargetFormat("SVG");
        conv.setStatus("processing");
        conv.setParamsJson(params);
        conversionMapper.insert(conv);

        String svg;
        long startMs = 0;
        long endMs = 0;
        try {
            sseService.send(taskId, "progress", "{\"percent\":30,\"stage\":\"vectorizing\"}");
            startMs = System.currentTimeMillis();
            svg = producer.produce(imageBytes, originalName, params);
            endMs = System.currentTimeMillis();
        // 安全清洗：移除潜在 XSS 载体
        svg = SvgSanitizer.sanitize(svg);
        } catch (BusinessException e) {
            conv.setStatus("failed");
            conv.setErrorMessage(e.getMessage());
            conv.setFinishedAt(LocalDateTime.now());
            conversionMapper.updateById(conv);

            ConvertResponse resp = new ConvertResponse();
            resp.setConversionId(conv.getId());
            resp.setFileId(fileEntity.getId());
            resp.setStatus("failed");
            resp.setMessage(e.getMessage()); return resp;
        }

        sseService.send(taskId, "progress", "{\"percent\":80,\"stage\":\"saving\"}");
        String svgRelative = datePath + "/" + baseName + ".svg";
        storageService.store(svg.getBytes(StandardCharsets.UTF_8), svgRelative);
        String svgUrl = storageService.getPublicUrl(svgRelative);

        fileEntity.setSvgUrl(svgUrl);
        Integer width = parseDimension(svg, "width");
        Integer height = parseDimension(svg, "height");
        fileEntity.setWidth(width);
        fileEntity.setHeight(height);
        fileMapper.updateById(fileEntity);

        conv.setStatus("success");
        conv.setResultUrl(svgUrl);
        conv.setFinishedAt(LocalDateTime.now());
        conversionMapper.updateById(conv);

        ConvertResponse resp = new ConvertResponse();
        resp.setConversionId(conv.getId());
        resp.setFileId(fileEntity.getId());
        resp.setStatus("success");
        
        resp.setProcessTimeMs(endMs - startMs);
        if (svg != null) {
            resp.setFileSize(svg.getBytes(java.nio.charset.StandardCharsets.UTF_8).length);
            if (svg.length() < 100 * 1024 * 1024) {
                SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
                resp.setPathCount(svgStats.pathCount);
                resp.setNodeCount(svgStats.nodeCount);
                resp.setColorCount(svgStats.colorCount);
            }
        }
        resp.setSvgUrl(svgUrl);
        resp.setOriginalUrl(fileEntity.getOriginalUrl());
        resp.setWidth(width);
        resp.setHeight(height);
        resp.setMessage("转换成功");
        return resp;
    }

    public ConversionResponse getById(Long userId, Long id) {
        Conversion conv = conversionMapper.selectOne(
                new LambdaQueryWrapper<Conversion>()
                        .eq(Conversion::getId, id)
                        .eq(Conversion::getUserId, userId)
        );
        if (conv == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "转换记录不存在");
        }
        ConversionResponse resp = toResponse(conv);

        // 1. 补充宽高（从 files 表拿）
        if (conv.getFileId() != null) {
            FileEntity file = fileMapper.selectById(conv.getFileId());
            if (file != null) {
                resp.setWidth(file.getWidth());
                resp.setHeight(file.getHeight());
            }
        }

        // 2. 补充耗时（毫秒）
        if (conv.getCreatedAt() != null && conv.getFinishedAt() != null) {
            resp.setProcessTimeMs(
                    java.time.Duration.between(conv.getCreatedAt(), conv.getFinishedAt()).toMillis()
            );
        }

        // 3. 补充输出大小与矢量统计（物理读取 SVG 文件，仅在转换成功时执行，避免轮询时频繁 IO）
        if ("success".equals(conv.getStatus())) {
            populateSvgMetrics(conv.getResultUrl(), resp);
        }

        return resp;
    }

    /**
     * 批量提交图片转 SVG 任务（单次最多 20 张），经 RabbitMQ 异步并行处理。
     */
    public BatchConvertResponse batchConvert(Long userId, MultipartFile[] files, String params, String[] taskIds) {
        if (files == null || files.length == 0) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请至少选择一张图片");
        }
        if (files.length > 20) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "单次批量转换最多支持 20 张图片");
        }

        BatchConvertResponse batchResp = new BatchConvertResponse();
        batchResp.setBatchId("batch_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12));
        batchResp.setTotal(files.length);

        int accepted = 0;
        int failed = 0;
        for (int i = 0; i < files.length; i++) {
            MultipartFile f = files[i];
            String itemTaskId = (taskIds != null && i < taskIds.length && taskIds[i] != null && !taskIds[i].isBlank())
                    ? taskIds[i]
                    : ("batch_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16));
            BatchConvertItemResponse item = new BatchConvertItemResponse();
            item.setIndex(i);
            item.setOriginalName(f != null && f.getOriginalFilename() != null ? f.getOriginalFilename() : ("image_" + (i + 1) + ".png"));
            item.setTaskId(itemTaskId);
            try {
                ConvertResponse single = convert(userId, f, params, itemTaskId);
                item.setFileId(single.getFileId());
                item.setConversionId(single.getConversionId());
                item.setStatus(single.getStatus());
                item.setOriginalUrl(single.getOriginalUrl());
                accepted++;
            } catch (Exception e) {
                item.setStatus("failed");
                item.setErrorMessage(e.getMessage() != null ? e.getMessage() : "提交失败");
                failed++;
            }
            batchResp.getItems().add(item);
        }

        batchResp.setAccepted(accepted);
        batchResp.setFailed(failed);
        return batchResp;
    }

    /**
     * 批量查询当前用户的转换记录状态与矢量指标（供批量转换工作台同步）。
     */
    public List<ConversionResponse> getBatchStatus(Long userId, List<Long> conversionIds) {
        if (conversionIds == null || conversionIds.isEmpty()) {
            return List.of();
        }
        List<Conversion> convs = conversionMapper.selectList(
                new LambdaQueryWrapper<Conversion>()
                        .eq(Conversion::getUserId, userId)
                        .in(Conversion::getId, conversionIds)
        );
        if (convs.isEmpty()) {
            return List.of();
        }

        List<Long> fileIds = convs.stream()
                .map(Conversion::getFileId)
                .filter(id -> id != null)
                .distinct()
                .toList();
        Map<Long, FileEntity> fileMap = new HashMap<>();
        if (!fileIds.isEmpty()) {
            for (FileEntity fe : fileMapper.selectBatchIds(fileIds)) {
                fileMap.put(fe.getId(), fe);
            }
        }

        List<ConversionResponse> result = new ArrayList<>(convs.size());
        for (Conversion conv : convs) {
            ConversionResponse resp = toResponse(conv);
            FileEntity fe = conv.getFileId() != null ? fileMap.get(conv.getFileId()) : null;
            if (fe != null) {
                resp.setWidth(fe.getWidth());
                resp.setHeight(fe.getHeight());
            }
            if (conv.getCreatedAt() != null && conv.getFinishedAt() != null) {
                resp.setProcessTimeMs(
                        java.time.Duration.between(conv.getCreatedAt(), conv.getFinishedAt()).toMillis()
                );
            }
            if ("success".equals(conv.getStatus())) {
                populateSvgMetrics(conv.getResultUrl(), resp);
            }
            result.add(resp);
        }
        return result;
    }

    /**
     * 将批量转换完成的 SVG 文件流式打包为 ZIP。
     */
    public byte[] buildBatchZip(Long userId, List<Long> fileIds) {
        if (fileIds == null || fileIds.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请选择要打包的文件");
        }
        List<FileEntity> files = fileMapper.selectList(
                new LambdaQueryWrapper<FileEntity>()
                        .eq(FileEntity::getUserId, userId)
                        .in(FileEntity::getId, fileIds)
                        .ne(FileEntity::getStatus, "deleted")
        );
        if (files.isEmpty()) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "未找到可打包的 SVG 文件");
        }

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        Set<String> usedNames = new HashSet<>();
        int packagedCount = 0;

        try (ZipOutputStream zos = new ZipOutputStream(baos, StandardCharsets.UTF_8)) {
            for (FileEntity file : files) {
                String svgUrl = file.getSvgUrl();
                if (svgUrl == null || svgUrl.isBlank()) {
                    continue;
                }
                String relativePath = extractRelativePath(svgUrl);
                if (relativePath == null) {
                    continue;
                }
                byte[] svgBytes;
                try {
                    svgBytes = storageService.read(relativePath);
                } catch (Exception ex) {
                    log.warn("打包跳过不可读 SVG: fileId={}, path={}", file.getId(), relativePath);
                    continue;
                }

                String entryName = buildUniqueSvgEntryName(file.getName(), usedNames);
                zos.putNextEntry(new ZipEntry(entryName));
                zos.write(svgBytes);
                zos.closeEntry();
                packagedCount++;
            }
        } catch (Exception e) {
            log.error("打包 ZIP 失败: userId={}", userId, e);
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "ZIP 打包失败，请重试");
        }

        if (packagedCount == 0) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "没有已完成且可读取的 SVG 文件");
        }
        return baos.toByteArray();
    }

    private void populateSvgMetrics(String svgUrl, ConversionResponse resp) {
        String relativePath = extractRelativePath(svgUrl);
        if (relativePath == null) return;
        try {
            byte[] bytes = storageService.read(relativePath);
            resp.setFileSize((long) bytes.length);
            if (bytes.length < 20 * 1024 * 1024) {
                SvgStatsUtil.SvgStats stats = SvgStatsUtil.parse(new String(bytes, StandardCharsets.UTF_8));
                resp.setPathCount(stats.pathCount);
                resp.setNodeCount(stats.nodeCount);
                resp.setColorCount(stats.colorCount);
            }
        } catch (Exception ignored) {
            // 读取失败不影响主流程
        }
    }

    private String extractRelativePath(String url) {
        if (url == null || !url.startsWith("/static/uploads")) {
            return null;
        }
        String relativePath = url.substring("/static/uploads".length());
        while (relativePath.startsWith("/") || relativePath.startsWith("\\")) {
            relativePath = relativePath.substring(1);
        }
        return relativePath.isEmpty() ? null : relativePath;
    }

    private String buildUniqueSvgEntryName(String originalName, Set<String> usedNames) {
        String base = (originalName == null || originalName.isBlank()) ? "vector" : originalName.trim();
        // 去掉非法路径字符
        base = base.replaceAll("[\\\\/:*?\"<>|]", "_");
        int dot = base.lastIndexOf('.');
        if (dot > 0) {
            base = base.substring(0, dot);
        }
        String candidate = base + ".svg";
        int seq = 2;
        while (usedNames.contains(candidate.toLowerCase())) {
            candidate = base + "_" + seq + ".svg";
            seq++;
        }
        usedNames.add(candidate.toLowerCase());
        return candidate;
    }

    private ConversionResponse toResponse(Conversion conv) {
        ConversionResponse resp = new ConversionResponse();
        resp.setId(conv.getId());
        resp.setFileId(conv.getFileId());
        resp.setSourceFormat(conv.getSourceFormat());
        resp.setTargetFormat(conv.getTargetFormat());
        resp.setStatus(conv.getStatus());
        resp.setParamsJson(conv.getParamsJson());
        resp.setResultUrl(conv.getResultUrl());
        resp.setErrorMessage(conv.getErrorMessage());
        resp.setCreatedAt(conv.getCreatedAt());
        resp.setFinishedAt(conv.getFinishedAt());
        return resp;
    }

    private void validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("文件不能为空");
        }
        if (file.getSize() > MAX_SIZE) {
            throw new BusinessException("文件超过 50MB");
        }
        String name = file.getOriginalFilename();
        String ext = extractExt(name);
        if (!ALLOWED_FORMATS.contains(ext.toUpperCase())) {
            throw new BusinessException("仅支持 PNG / JPG / WebP");
        }
    }

    private String extractExt(String name) {
        if (name == null) return "png";
        int dot = name.lastIndexOf('.');
        if (dot < 0 || dot == name.length() - 1) return "png";
        return name.substring(dot + 1);
    }

    private Integer parseDimension(String svg, String attr) {
        Matcher m = Pattern.compile(attr + "=\"(\\d+)\"").matcher(svg);
        if (m.find()) {
            try {
                return Integer.parseInt(m.group(1));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }
    public UpscaleResponse upscale(Long userId, MultipartFile file, String model, String taskId) {
        sseService.send(taskId, "progress", "{\"percent\":5,\"stage\":\"uploading\"}");
        validate(file);

        String originalName = file.getOriginalFilename() == null ? "upload" : file.getOriginalFilename();
        String ext = extractExt(originalName);
        String format = ext.toUpperCase();
        String datePath = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy/MM"));
        String baseName = UUID.randomUUID().toString().replace("-", "");

        byte[] imageBytes;
        try {
            imageBytes = file.getBytes();
        } catch (Exception e) {
            throw new BusinessException("读取文件失败");
        }

        String originalRelative = datePath + "/" + baseName + "." + ext.toLowerCase();
        storageService.store(imageBytes, originalRelative);

        FileEntity fileEntity = new FileEntity();
        fileEntity.setUserId(userId);
        fileEntity.setName(originalName);
        fileEntity.setOriginalUrl(storageService.getPublicUrl(originalRelative));
        fileEntity.setFormat("PNG");
        fileEntity.setSource("upscale");
        fileEntity.setSize((long) imageBytes.length);
        fileEntity.setStatus("temp");
        fileMapper.insert(fileEntity);

        Conversion conv = new Conversion();
        conv.setUserId(userId);
        conv.setFileId(fileEntity.getId());
        conv.setSourceFormat(format);
        conv.setTargetFormat("UPSCALED");
        conv.setStatus("pending");
        conv.setParamsJson("{\"model\":\"" + model + "\"}");
        conversionMapper.insert(conv);

        // 发送 MQ 消息
        taskProducer.sendUpscaleTask(fileEntity.getId(), conv.getId(), model, taskId);

        UpscaleResponse resp = new UpscaleResponse();
        resp.setFileId(fileEntity.getId());
        resp.setConversionId(conv.getId());
        resp.setStatus("processing");
        resp.setOriginalUrl(fileEntity.getOriginalUrl());
        resp.setMessage("超分任务已提交，正在后台处理");
        return resp;
    }
}