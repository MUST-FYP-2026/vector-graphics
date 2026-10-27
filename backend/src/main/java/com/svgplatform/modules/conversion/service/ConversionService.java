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

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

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

        // 3. 补充输出大小（物理读取 SVG 文件，仅在转换成功时执行，避免轮询时频繁 IO）
        // ======== 核心修复就是下面这个 if 保护 ========
        if ("success".equals(conv.getStatus())) {
            String svgUrl = conv.getResultUrl();
            if (svgUrl != null && svgUrl.startsWith("/static/uploads")) {
                String relativePath = svgUrl.substring("/static/uploads".length());
                while (relativePath.startsWith("/") || relativePath.startsWith("\\")) {
                    relativePath = relativePath.substring(1);
                }
                try {
                    byte[] bytes = storageService.read(relativePath);
                    resp.setFileSize((long) bytes.length);
                } catch (Exception ignored) {
                    // 读取失败不影响主流程，留空即可
                }
            }
        }
        // ==============================================

        return resp;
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
        // 超分后文件为 PNG（原图格式记录在 conversions.source_format）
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
        conv.setStatus("processing");
        conv.setParamsJson("{\"model\":\"" + model + "\"}");
        conversionMapper.insert(conv);

        byte[] upscaledBytes;
        long upscaleStartMs = System.currentTimeMillis();
        long upscaleEndMs = 0;
        try {
            sseService.send(taskId, "progress", "{\"percent\":30,\"stage\":\"upscaling\"}");
            upscaledBytes = esrganClient.upscale(imageBytes, originalName, model);
            upscaleEndMs = System.currentTimeMillis();
        } catch (BusinessException e) {
            conv.setStatus("failed");
            conv.setErrorMessage(e.getMessage());
            conv.setFinishedAt(LocalDateTime.now());
            conversionMapper.updateById(conv);

            UpscaleResponse resp = new UpscaleResponse();
            resp.setFileId(fileEntity.getId());
            resp.setStatus("failed");
            resp.setOriginalUrl(fileEntity.getOriginalUrl());
            resp.setMessage(e.getMessage());
            return resp;
        }

        sseService.send(taskId, "progress", "{\"percent\":80,\"stage\":\"saving\"}");
        String upscaledRelative = datePath + "/" + baseName + "_upscaled.png";
        storageService.store(upscaledBytes, upscaledRelative);
        String upscaledUrl = storageService.getPublicUrl(upscaledRelative);

        Integer width = null, height = null;
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(upscaledBytes));
            if (img != null) {
                width = img.getWidth();
                height = img.getHeight();
            }
        } catch (Exception ignored) {
        }

        fileEntity.setSvgUrl(upscaledUrl);
        fileEntity.setWidth(width);
        fileEntity.setHeight(height);
        fileMapper.updateById(fileEntity);

        conv.setStatus("success");
        conv.setResultUrl(upscaledUrl);
        conv.setFinishedAt(LocalDateTime.now());
        conversionMapper.updateById(conv);

        UpscaleResponse resp = new UpscaleResponse();
        resp.setFileId(fileEntity.getId());
        resp.setStatus("success");
        resp.setProcessTimeMs(upscaleEndMs - upscaleStartMs);
        resp.setFileSize(upscaledBytes.length);
        resp.setOriginalUrl(fileEntity.getOriginalUrl());
        resp.setResultUrl(upscaledUrl);
        resp.setWidth(width);
        resp.setHeight(height);
        resp.setMessage("超分成功");
        return resp;
    }
}