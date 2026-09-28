package com.svgplatform.common.util;

import java.util.regex.Pattern;

/**
 * SVG 安全清洗工具。
 * 移除 script、on* 事件、javascript: 等 XSS 载体。
 */
public final class SvgSanitizer {

    private SvgSanitizer() {}

    private static final Pattern SCRIPT_TAG = Pattern.compile("(?is)<script[^>]*>.*?</script>");
    private static final Pattern FOREIGN_OBJECT = Pattern.compile("(?is)<foreignObject[^>]*>.*?</foreignObject>");
    private static final Pattern ON_EVENT_DQ = Pattern.compile("(?i)\\son\\w+\\s*=\\s*\"[^\"]*\"");
    private static final Pattern ON_EVENT_SQ = Pattern.compile("(?i)\\son\\w+\\s*=\\s*'[^']*'");
    private static final Pattern ON_EVENT_NQ = Pattern.compile("(?i)\\son\\w+\\s*=\\s*[^\\s>]+");
    private static final Pattern JS_PROTOCOL = Pattern.compile("(?i)javascript:");
    private static final Pattern DATA_HTML = Pattern.compile("(?i)data:text/html");

    public static String sanitize(String svg) {
        if (svg == null || svg.isEmpty()) return svg;
        String s = svg;
        s = SCRIPT_TAG.matcher(s).replaceAll("");
        s = FOREIGN_OBJECT.matcher(s).replaceAll("");
        s = ON_EVENT_DQ.matcher(s).replaceAll("");
        s = ON_EVENT_SQ.matcher(s).replaceAll("");
        s = ON_EVENT_NQ.matcher(s).replaceAll("");
        s = JS_PROTOCOL.matcher(s).replaceAll("");
        s = DATA_HTML.matcher(s).replaceAll("");
        return s;
    }
}