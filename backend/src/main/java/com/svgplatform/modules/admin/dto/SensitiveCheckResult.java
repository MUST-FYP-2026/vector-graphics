package com.svgplatform.modules.admin.dto;

import lombok.Data;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

/**
 * DFA 敏感词检测结果。
 */
@Data
public class SensitiveCheckResult implements Serializable {

    /** 是否通过（未命中任何 REJECT 拦截级敏感词） */
    private boolean passed = true;

    /** 原始文本 */
    private String originalText;

    /** 经过 REPLACE 级敏感词脱敏（替换为 ***）后的文本 */
    private String cleanedText;

    /** 命中的 REJECT（拦截级）敏感词列表 */
    private List<String> hitRejectWords = new ArrayList<>();

    /** 命中的 REPLACE（脱敏级）敏感词列表 */
    private List<String> hitReplaceWords = new ArrayList<>();
}
