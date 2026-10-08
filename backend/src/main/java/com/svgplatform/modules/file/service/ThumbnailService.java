package com.svgplatform.modules.file.service;

import com.svgplatform.infrastructure.storage.StorageService;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.batik.transcoder.TranscoderInput;
import org.apache.batik.transcoder.TranscoderOutput;
import org.apache.batik.transcoder.image.PNGTranscoder;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 缩略图生成服务。
 * <p>
 * 用 Apache Batik 把 SVG 渲染成 200px 最长边的 PNG，
 * 存到 /static/uploads/thumbs/{uuid}.png，并回写 files.thumbnail_url。
 * <p>
 * 异步执行（@Async），不阻塞转换主流程。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ThumbnailService {

    /** 缩略图最长边（像素） */
    private static final int MAX_DIM = 400;

    /** 原文件小于此大小不生成缩略图（直接加载原图即可） */
    private static final long MIN_SIZE = 5 * 1024L;   // 5KB：小于此大小的图没必要生成缩略图

    private static final Pattern SVG_WIDTH = Pattern.compile(
            "width\\s*=\\s*[\"'](\\d+(?:\\.\\d+)?)(?:px)?[\"']");
    private static final Pattern SVG_HEIGHT = Pattern.compile(
            "height\\s*=\\s*[\"'](\\d+(?:\\.\\d+)?)(?:px)?[\"']");
    private static final Pattern SVG_VIEWBOX = Pattern.compile(
            "viewBox\\s*=\\s*[\"']([^\"']+)[\"']");

    private final FileMapper fileMapper;
    private final StorageService storageService;

    /**
     * 异步生成缩略图。
     * <p>
     * 如果文件已经有缩略图，或源文件小于 5KB，直接跳过。
     *
     * @param file 已经 insert 的文件实体（必须有 id 和 svgUrl / originalUrl）
     */
    @Async
    public void generateAsync(FileEntity file) {
        if (file == null || file.getId() == null) return;
        if (file.getThumbnailUrl() != null && !file.getThumbnailUrl().isBlank()) return;

        // 优先用 svgUrl，其次 originalUrl
        // 源选择策略：
        // 1) SVG 文件（转换结果）：用 svgUrl（矢量图，缩略清晰）
        // 2) 位图文件（原图/超分结果）：优先 originalUrl（干净无伪影），
        //    避免用超分结果生成缩略图（Real-ESRGAN 在浅色区域会产生黑点伪影）
        String format = file.getFormat() == null ? "" : file.getFormat().toUpperCase();
        String srcUrl;
        if ("SVG".equals(format)) {
            srcUrl = file.getSvgUrl() != null && !file.getSvgUrl().isBlank()
                    ? file.getSvgUrl()
                    : file.getOriginalUrl();
        } else {
            srcUrl = file.getOriginalUrl() != null && !file.getOriginalUrl().isBlank()
                    ? file.getOriginalUrl()
                    : file.getSvgUrl();
        }
        if (srcUrl == null || srcUrl.isBlank()) return;

        boolean isSvg = srcUrl.toLowerCase().endsWith(".svg")
                || "SVG".equals(format);

        try {
            byte[] srcBytes = readFromStorage(srcUrl);
            if (srcBytes == null || srcBytes.length == 0) return;
            // 只跳过真正的极小文件（缩略图没意义）；其余一律生成
            if (srcBytes.length < MIN_SIZE) {
                log.debug("源文件过小，跳过缩略图: fileId={}, srcSize={}", file.getId(), srcBytes.length);
                return;
            }

            byte[] pngBytes;
            if (isSvg) {
                pngBytes = renderSvgToPng(srcBytes);
            } else {
                pngBytes = renderImageToThumb(srcBytes);
            }
            if (pngBytes == null || pngBytes.length == 0) return;

            String thumbRelative = buildThumbPath();
            storageService.store(pngBytes, thumbRelative);
            String thumbUrl = storageService.getPublicUrl(thumbRelative);

            // 回写数据库
            FileEntity update = new FileEntity();
            update.setId(file.getId());
            update.setThumbnailUrl(thumbUrl);
            fileMapper.updateById(update);

            log.info("缩略图生成成功: fileId={}, size={}B", file.getId(), pngBytes.length);
        } catch (Exception e) {
            log.warn("缩略图生成失败: fileId={}, err={}", file.getId(), e.getMessage());
        }
    }

    /**
     * 同步生成缩略图（供管理员补生成历史数据使用）。
     * <p>
     * 与 {@link #generateAsync(FileEntity)} 逻辑相同，但同步执行并返回是否成功。
     *
     * @param file 文件实体
     * @return true = 生成成功（或已有缩略图跳过），false = 失败
     */
    public boolean generateSync(FileEntity file) {
        if (file == null || file.getId() == null) return false;
        if (file.getThumbnailUrl() != null && !file.getThumbnailUrl().isBlank()) return true;

        String srcUrl = file.getSvgUrl() != null && !file.getSvgUrl().isBlank()
                ? file.getSvgUrl()
                : file.getOriginalUrl();
        if (srcUrl == null || srcUrl.isBlank()) return false;

        boolean isSvg = srcUrl.toLowerCase().endsWith(".svg")
                || "SVG".equalsIgnoreCase(file.getFormat());

        try {
            byte[] srcBytes = readFromStorage(srcUrl);
            if (srcBytes == null || srcBytes.length == 0) return false;
            if (srcBytes.length < MIN_SIZE) {
                log.debug("源文件过小，跳过缩略图: fileId={}, srcSize={}", file.getId(), srcBytes.length);
                return false;
            }

            byte[] pngBytes;
            if (isSvg) {
                pngBytes = renderSvgToPng(srcBytes);
            } else {
                pngBytes = renderImageToThumb(srcBytes);
            }
            if (pngBytes == null || pngBytes.length == 0) return false;

            String thumbRelative = buildThumbPath();
            storageService.store(pngBytes, thumbRelative);
            String thumbUrl = storageService.getPublicUrl(thumbRelative);

            FileEntity update = new FileEntity();
            update.setId(file.getId());
            update.setThumbnailUrl(thumbUrl);
            fileMapper.updateById(update);

            log.info("缩略图（同步）生成成功: fileId={}, size={}B", file.getId(), pngBytes.length);
            return true;
        } catch (Exception e) {
            log.warn("缩略图（同步）生成失败: fileId={}, err={}", file.getId(), e.getMessage());
            return false;
        }
    }

    /**
     * 从存储 URL 读取字节内容。
     */
    private byte[] readFromStorage(String publicUrl) {
        String prefix = "/static/uploads/";
        if (!publicUrl.startsWith(prefix)) return null;
        String relative = publicUrl.substring(prefix.length());
        try {
            return storageService.read(relative);
        } catch (Exception e) {
            log.warn("读取源文件失败: {}", relative, e);
            return null;
        }
    }

    /**
     * 用 JDK ImageIO 把位图（JPG/PNG）缩到最长边 200px。
     */
    private byte[] renderImageToThumb(byte[] srcBytes) throws Exception {
        java.awt.image.BufferedImage src = javax.imageio.ImageIO.read(new ByteArrayInputStream(srcBytes));
        if (src == null) {
            log.warn("ImageIO 无法解析图片");
            return null;
        }
        int w = src.getWidth();
        int h = src.getHeight();
        int tw, th;
        if (w >= h) {
            tw = MAX_DIM;
            th = Math.max(1, (int) Math.round((double) h * MAX_DIM / w));
        } else {
            th = MAX_DIM;
            tw = Math.max(1, (int) Math.round((double) w * MAX_DIM / h));
        }
        java.awt.image.BufferedImage dst = new java.awt.image.BufferedImage(
                tw, th, java.awt.image.BufferedImage.TYPE_INT_ARGB);
        java.awt.Graphics2D g = dst.createGraphics();
        g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION,
                java.awt.RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.drawImage(src, 0, 0, tw, th, null);
        g.dispose();

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        javax.imageio.ImageIO.write(dst, "png", out);
        return out.toByteArray();
    }

    /**
     * 用 Batik 把 SVG 渲染成 PNG。
     * 按最长边缩放到 MAX_DIM，保持宽高比。
     */
    private byte[] renderSvgToPng(byte[] svgBytes) throws Exception {
        String svg = new String(svgBytes, StandardCharsets.UTF_8);
        int[] dims = parseSvgSize(svg);
        int srcW = dims[0];
        int srcH = dims[1];

        PNGTranscoder transcoder = new PNGTranscoder();

        // 按最长边缩放，保持比例
        if (srcW > 0 && srcH > 0) {
            if (srcW >= srcH) {
                transcoder.addTranscodingHint(PNGTranscoder.KEY_WIDTH, (float) MAX_DIM);
            } else {
                transcoder.addTranscodingHint(PNGTranscoder.KEY_HEIGHT, (float) MAX_DIM);
            }
        } else {
            // 无法解析尺寸，只限最大边
            transcoder.addTranscodingHint(PNGTranscoder.KEY_WIDTH, (float) MAX_DIM);
            transcoder.addTranscodingHint(PNGTranscoder.KEY_HEIGHT, (float) MAX_DIM);
        }

        TranscoderInput input = new TranscoderInput(new ByteArrayInputStream(svgBytes));
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        TranscoderOutput output = new TranscoderOutput(out);

        transcoder.transcode(input, output);
        return out.toByteArray();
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

    private String buildThumbPath() {
        LocalDate now = LocalDate.now();
        String uuid = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        return String.format("%d/%02d/thumbs/%s.png",
                now.getYear(), now.getMonthValue(), uuid);
    }
}
