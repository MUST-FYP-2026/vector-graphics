package com.svgplatform.modules.conversion.service;

import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.util.SvgSanitizer;
import com.svgplatform.common.util.SvgStatsUtil;
import com.svgplatform.modules.conversion.dto.SvgOptimizeRequest;
import com.svgplatform.modules.conversion.dto.SvgOptimizeResponse;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 服务端 SVG 安全清洗与结构压缩优化服务。
 */
@Service
public class SvgOptimizerService {

    private static final int MAX_SVG_LENGTH = 20 * 1024 * 1024; // 20MB 保护上限

    private static final Pattern XML_DECL_PATTERN = Pattern.compile("<\\?xml[^>]*\\?>", Pattern.CASE_INSENSITIVE);
    private static final Pattern DOCTYPE_PATTERN = Pattern.compile("<!DOCTYPE[^>]*>", Pattern.CASE_INSENSITIVE);
    private static final Pattern COMMENT_PATTERN = Pattern.compile("<!--[\\s\\S]*?-->");
    private static final Pattern METADATA_PATTERN = Pattern.compile("<(?:metadata|title|desc)\\b[^>]*>[\\s\\S]*?</(?:metadata|title|desc)>", Pattern.CASE_INSENSITIVE);
    private static final Pattern EDITOR_ATTR_PATTERN = Pattern.compile("\\s+(?:inkscape|sodipodi|sketch|illustrator|xmlns:(?:inkscape|sodipodi|sketch|xlink))(?::[\\w-]+)?\\s*=\\s*\"[^\"]*\"", Pattern.CASE_INSENSITIVE);

    private static final Pattern RGB_PATTERN = Pattern.compile("rgb\\(\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})\\s*\\)", Pattern.CASE_INSENSITIVE);
    private static final Pattern HEX6_SHORTENABLE_PATTERN = Pattern.compile("#([0-9a-fA-F])\\1([0-9a-fA-F])\\2([0-9a-fA-F])\\3(?![0-9a-fA-F])");

    private static final Pattern DEFAULT_ATTR_PATTERN = Pattern.compile(
            "\\s+(?:(?:fill-opacity|stroke-opacity|opacity)\\s*=\\s*\"1(?:\\.0+)?\"|stroke\\s*=\\s*\"none\"|fill-rule\\s*=\\s*\"nonzero\"|stroke-dashoffset\\s*=\\s*\"0(?:px)?\"|stroke-miterlimit\\s*=\\s*\"4\")",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern EMPTY_GROUP_PATTERN = Pattern.compile("<(?:g|defs)\\b[^>]*>\\s*</(?:g|defs)>", Pattern.CASE_INSENSITIVE);
    private static final Pattern NUMERIC_ATTR_PATTERN = Pattern.compile(
            "(\\b(?:d|points|viewBox|transform|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|stroke-width)\\s*=\\s*\")([^\"]+)(\")",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern FLOAT_PATTERN = Pattern.compile("(-?\\d+\\.\\d+)");

    public SvgOptimizeResponse optimize(SvgOptimizeRequest req) {
        if (req == null || req.getSvgContent() == null || req.getSvgContent().isBlank()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "SVG 内容不能为空");
        }
        String raw = req.getSvgContent();
        if (raw.length() > MAX_SVG_LENGTH) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "SVG 文件过大（最大支持 20MB）");
        }
        if (!raw.toLowerCase().contains("<svg")) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "未检测到有效的 <svg> 根节点");
        }

        long originalBytes = raw.getBytes(StandardCharsets.UTF_8).length;
        SvgStatsUtil.SvgStats origStats = SvgStatsUtil.parse(raw);

        List<String> appliedRules = new ArrayList<>();
        // 1. 先执行 XSS 安全清洗
        String svg = SvgSanitizer.sanitize(raw);
        appliedRules.add("安全清洗：过滤 script/foreignObject/事件属性");

        // 2. 移除注释、声明与编辑器元数据
        if (Boolean.TRUE.equals(req.getRemoveCommentsAndMetadata())) {
            String before = svg;
            svg = XML_DECL_PATTERN.matcher(svg).replaceAll("");
            svg = DOCTYPE_PATTERN.matcher(svg).replaceAll("");
            svg = COMMENT_PATTERN.matcher(svg).replaceAll("");
            svg = METADATA_PATTERN.matcher(svg).replaceAll("");
            svg = EDITOR_ATTR_PATTERN.matcher(svg).replaceAll("");
            if (!svg.equals(before)) {
                appliedRules.add("清理 XML 声明、注释与设计软件元数据");
            }
        }

        // 3. 颜色格式标准化与压缩
        if (Boolean.TRUE.equals(req.getShortenColors())) {
            int[] colorOps = {0};
            svg = shortenColors(svg, colorOps);
            if (colorOps[0] > 0) {
                appliedRules.add("颜色压缩：标准化并缩短 " + colorOps[0] + " 处颜色表示");
            }
        }

        // 4. 移除默认冗余属性
        if (Boolean.TRUE.equals(req.getRemoveDefaultAttrs())) {
            Matcher m = DEFAULT_ATTR_PATTERN.matcher(svg);
            int count = 0;
            StringBuffer sb = new StringBuffer();
            while (m.find()) {
                count++;
                m.appendReplacement(sb, "");
            }
            m.appendTail(sb);
            svg = sb.toString();
            if (count > 0) {
                appliedRules.add("属性精简：移除 " + count + " 处默认冗余属性");
            }
        }

        // 5. 坐标浮点精度裁剪
        int precision = req.getPrecision() == null ? 2 : Math.max(0, Math.min(4, req.getPrecision()));
        int[] numCount = {0};
        svg = roundNumericAttributes(svg, precision, numCount);
        if (numCount[0] > 0) {
            appliedRules.add("数值裁剪：保留 " + precision + " 位小数（优化 " + numCount[0] + " 处浮点坐标）");
        }

        // 6. 递归移除空容器 <g> / <defs>
        if (Boolean.TRUE.equals(req.getRemoveEmptyContainers())) {
            int removed = 0;
            for (int pass = 0; pass < 5; pass++) {
                Matcher m = EMPTY_GROUP_PATTERN.matcher(svg);
                int passCount = 0;
                StringBuffer sb = new StringBuffer();
                while (m.find()) {
                    passCount++;
                    m.appendReplacement(sb, "");
                }
                m.appendTail(sb);
                svg = sb.toString();
                removed += passCount;
                if (passCount == 0) break;
            }
            if (removed > 0) {
                appliedRules.add("结构折叠：移除 " + removed + " 个空容器节点");
            }
        }

        // 7. 空白与换行压缩
        if (Boolean.TRUE.equals(req.getMinifyWhitespace())) {
            svg = svg.replaceAll(">\\s+<", "><")
                    .replaceAll("\\s{2,}", " ")
                    .replaceAll("\\s+/>", "/>")
                    .trim();
            appliedRules.add("空白压缩：移除标签间多余缩进与换行");
        }

        long optimizedBytes = svg.getBytes(StandardCharsets.UTF_8).length;
        long savedBytes = originalBytes - optimizedBytes;
        double reduction = originalBytes > 0
                ? BigDecimal.valueOf((savedBytes * 100.0) / originalBytes).setScale(2, RoundingMode.HALF_UP).doubleValue()
                : 0.0;

        SvgStatsUtil.SvgStats optStats = SvgStatsUtil.parse(svg);

        SvgOptimizeResponse resp = new SvgOptimizeResponse();
        resp.setOptimizedSvg(svg);
        resp.setOriginalBytes(originalBytes);
        resp.setOptimizedBytes(optimizedBytes);
        resp.setSavedBytes(savedBytes);
        resp.setReductionPercent(reduction);
        resp.setOriginalPathCount(origStats.pathCount);
        resp.setOriginalNodeCount(origStats.nodeCount);
        resp.setOriginalColorCount(origStats.colorCount);
        resp.setOptimizedPathCount(optStats.pathCount);
        resp.setOptimizedNodeCount(optStats.nodeCount);
        resp.setOptimizedColorCount(optStats.colorCount);
        resp.setAppliedRules(appliedRules);
        return resp;
    }

    private String shortenColors(String svg, int[] counter) {
        // rgb(r, g, b) -> #rrggbb
        Matcher rgbMatcher = RGB_PATTERN.matcher(svg);
        StringBuffer rgbBuf = new StringBuffer();
        while (rgbMatcher.find()) {
            int r = Math.min(255, Integer.parseInt(rgbMatcher.group(1)));
            int g = Math.min(255, Integer.parseInt(rgbMatcher.group(2)));
            int b = Math.min(255, Integer.parseInt(rgbMatcher.group(3)));
            String hex = String.format("#%02x%02x%02x", r, g, b);
            rgbMatcher.appendReplacement(rgbBuf, Matcher.quoteReplacement(hex));
            counter[0]++;
        }
        rgbMatcher.appendTail(rgbBuf);

        // #aabbcc -> #abc
        Matcher hexMatcher = HEX6_SHORTENABLE_PATTERN.matcher(rgbBuf.toString());
        StringBuffer hexBuf = new StringBuffer();
        while (hexMatcher.find()) {
            String shortHex = "#" + hexMatcher.group(1).toLowerCase()
                    + hexMatcher.group(2).toLowerCase()
                    + hexMatcher.group(3).toLowerCase();
            hexMatcher.appendReplacement(hexBuf, Matcher.quoteReplacement(shortHex));
            counter[0]++;
        }
        hexMatcher.appendTail(hexBuf);
        return hexBuf.toString();
    }

    private String roundNumericAttributes(String svg, int precision, int[] counter) {
        Matcher attrMatcher = NUMERIC_ATTR_PATTERN.matcher(svg);
        StringBuffer attrBuf = new StringBuffer();
        while (attrMatcher.find()) {
            String prefix = attrMatcher.group(1);
            String val = attrMatcher.group(2);
            String suffix = attrMatcher.group(3);

            Matcher numMatcher = FLOAT_PATTERN.matcher(val);
            StringBuffer numBuf = new StringBuffer();
            while (numMatcher.find()) {
                String orig = numMatcher.group(1);
                String formatted = formatDecimal(orig, precision);
                if (!formatted.equals(orig)) {
                    counter[0]++;
                }
                numMatcher.appendReplacement(numBuf, Matcher.quoteReplacement(formatted));
            }
            numMatcher.appendTail(numBuf);

            // 同步压缩 path d 属性中的冗余空格
            String cleanedVal = numBuf.toString().replaceAll("\\s{2,}", " ").trim();
            attrMatcher.appendReplacement(attrBuf, Matcher.quoteReplacement(prefix + cleanedVal + suffix));
        }
        attrMatcher.appendTail(attrBuf);
        return attrBuf.toString();
    }

    private String formatDecimal(String numStr, int precision) {
        try {
            BigDecimal bd = new BigDecimal(numStr).setScale(precision, RoundingMode.HALF_UP).stripTrailingZeros();
            if (bd.compareTo(BigDecimal.ZERO) == 0) {
                return "0";
            }
            String s = bd.toPlainString();
            if (s.startsWith("0.")) {
                return s.substring(1); // 0.5 -> .5
            }
            if (s.startsWith("-0.")) {
                return "-" + s.substring(2); // -0.5 -> -.5
            }
            return s;
        } catch (NumberFormatException e) {
            return numStr;
        }
    }
}
