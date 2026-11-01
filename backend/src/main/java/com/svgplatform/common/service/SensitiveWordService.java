package com.svgplatform.common.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.admin.dto.SensitiveCheckResult;
import com.svgplatform.modules.admin.dto.SensitiveWordRequest;
import com.svgplatform.modules.admin.entity.SensitiveWord;
import com.svgplatform.modules.admin.repository.SensitiveWordMapper;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * 基于 DFA（确定有限状态自动机 / 前缀树）的敏感词自动过滤与内容合规服务。
 * <p>
 * 支持两级处置策略：
 * <ul>
 *   <li>{@code REJECT}：命中后直接抛出业务异常阻断提交，并提示具体违规字段</li>
 *   <li>{@code REPLACE}：命中后自动将敏感词片段脱敏替换为 {@code ***}</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SensitiveWordService {

    private final SensitiveWordMapper sensitiveWordMapper;

    /**
     * DFA 节点结构。
     */
    private static class DfaNode {
        final Map<Character, DfaNode> children = new HashMap<>();
        boolean isEnd = false;
        String word = null;
        String strategy = "REJECT";
    }

    /** 线程安全持有的 DFA 根节点引用 */
    private volatile DfaNode root = new DfaNode();

    @PostConstruct
    public void init() {
        reload();
    }

    /**
     * 从数据库重新加载启用状态的敏感词并重建 DFA 自动机。
     */
    public synchronized void reload() {
        DfaNode newRoot = new DfaNode();
        try {
            List<SensitiveWord> words = sensitiveWordMapper.selectList(
                    new LambdaQueryWrapper<SensitiveWord>().eq(SensitiveWord::getEnabled, 1)
            );
            for (SensitiveWord sw : words) {
                addWordToDfa(newRoot, sw.getWord(), sw.getStrategy());
            }
            this.root = newRoot;
            log.info("[敏感词引擎] DFA 状态机加载完成，共载入 {} 个启用词条", words.size());
        } catch (Exception e) {
            log.warn("[敏感词引擎] 从数据库加载敏感词失败，使用内置兜底词库: {}", e.getMessage());
            addWordToDfa(newRoot, "代开发票", "REJECT");
            addWordToDfa(newRoot, "刷单兼职", "REJECT");
            addWordToDfa(newRoot, "赌博网站", "REJECT");
            addWordToDfa(newRoot, "色情视频", "REJECT");
            addWordToDfa(newRoot, "傻逼", "REPLACE");
            addWordToDfa(newRoot, "脑残", "REPLACE");
            this.root = newRoot;
        }
    }

    private void addWordToDfa(DfaNode rootNode, String rawWord, String strategy) {
        if (rawWord == null) return;
        String w = rawWord.trim().toLowerCase(Locale.ROOT);
        if (w.isEmpty()) return;

        DfaNode curr = rootNode;
        for (int i = 0; i < w.length(); i++) {
            char c = w.charAt(i);
            if (isNoiseChar(c)) continue;
            curr = curr.children.computeIfAbsent(c, k -> new DfaNode());
        }
        curr.isEnd = true;
        curr.word = rawWord.trim();
        curr.strategy = "REPLACE".equalsIgnoreCase(strategy) ? "REPLACE" : "REJECT";
    }

    /**
     * 判断是否为干扰字符（零宽字符、空白、常见穿插符号）。
     */
    private boolean isNoiseChar(char c) {
        return Character.isWhitespace(c)
                || c == '\u200B' || c == '\u200C' || c == '\u200D' || c == '\uFEFF'
                || c == '*' || c == '·' || c == '_';
    }

    /**
     * 对输入文本执行 DFA 扫描，返回命中详情与脱敏后的文本。
     */
    public SensitiveCheckResult checkText(String text) {
        SensitiveCheckResult res = new SensitiveCheckResult();
        res.setOriginalText(text);
        if (text == null || text.isEmpty()) {
            res.setCleanedText(text);
            return res;
        }

        DfaNode dfaRoot = this.root;
        char[] chars = text.toCharArray();
        boolean[] maskFlags = new boolean[chars.length];
        Set<String> rejectSet = new LinkedHashSet<>();
        Set<String> replaceSet = new LinkedHashSet<>();

        int n = chars.length;
        for (int i = 0; i < n; i++) {
            char first = Character.toLowerCase(chars[i]);
            if (isNoiseChar(first)) continue;

            DfaNode curr = dfaRoot.children.get(first);
            if (curr == null) continue;

            int matchedEnd = -1;
            String matchedWord = null;
            String matchedStrategy = null;

            if (curr.isEnd) {
                matchedEnd = i;
                matchedWord = curr.word;
                matchedStrategy = curr.strategy;
            }

            for (int j = i + 1; j < n; j++) {
                char cj = Character.toLowerCase(chars[j]);
                if (isNoiseChar(cj)) {
                    continue;
                }
                curr = curr.children.get(cj);
                if (curr == null) break;
                if (curr.isEnd) {
                    matchedEnd = j;
                    matchedWord = curr.word;
                    matchedStrategy = curr.strategy;
                }
            }

            if (matchedEnd >= i && matchedWord != null) {
                if ("REJECT".equalsIgnoreCase(matchedStrategy)) {
                    rejectSet.add(matchedWord);
                } else {
                    replaceSet.add(matchedWord);
                }
                for (int k = i; k <= matchedEnd; k++) {
                    maskFlags[k] = true;
                }
                i = matchedEnd;
            }
        }

        res.setHitRejectWords(new ArrayList<>(rejectSet));
        res.setHitReplaceWords(new ArrayList<>(replaceSet));
        res.setPassed(rejectSet.isEmpty());

        if (replaceSet.isEmpty() && rejectSet.isEmpty()) {
            res.setCleanedText(text);
        } else {
            StringBuilder sb = new StringBuilder(chars.length);
            int idx = 0;
            while (idx < chars.length) {
                if (maskFlags[idx]) {
                    sb.append("***");
                    while (idx < chars.length && maskFlags[idx]) {
                        idx++;
                    }
                } else {
                    sb.append(chars[idx]);
                    idx++;
                }
            }
            res.setCleanedText(sb.toString());
        }

        return res;
    }

    /**
     * 业务调用入口：校验文本是否包含 REJECT 敏感词，并将 REPLACE 敏感词自动脱敏为 {@code ***}。
     */
    public String validateAndClean(String text, String fieldLabel) {
        if (text == null || text.isBlank()) {
            return text;
        }
        SensitiveCheckResult result = checkText(text);
        if (!result.isPassed()) {
            throw new BusinessException(
                    ErrorCode.BAD_REQUEST,
                    fieldLabel + "包含违规敏感词「" + String.join("、", result.getHitRejectWords()) + "」，请修改后重试"
            );
        }
        return result.getCleanedText();
    }

    // ==================== 管理员 CRUD ====================

    public PageResponse<SensitiveWord> listForAdmin(String category, String keyword, int page, int size) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), 100);

        LambdaQueryWrapper<SensitiveWord> qw = new LambdaQueryWrapper<>();
        if (category != null && !category.isBlank() && !"all".equalsIgnoreCase(category)) {
            qw.eq(SensitiveWord::getCategory, category.trim());
        }
        if (keyword != null && !keyword.isBlank()) {
            qw.like(SensitiveWord::getWord, keyword.trim());
        }
        qw.orderByDesc(SensitiveWord::getCreatedAt).orderByDesc(SensitiveWord::getId);

        Page<SensitiveWord> pager = new Page<>(p, s);
        Page<SensitiveWord> result = sensitiveWordMapper.selectPage(pager, qw);
        return PageResponse.of(result.getRecords(), result.getTotal(), p, s);
    }

    @Transactional
    public int addWords(SensitiveWordRequest req) {
        if (req.getWord() == null || req.getWord().isBlank()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请输入敏感词");
        }
        String category = (req.getCategory() == null || req.getCategory().isBlank())
                ? "other" : req.getCategory().trim();
        String strategy = "REPLACE".equalsIgnoreCase(req.getStrategy()) ? "REPLACE" : "REJECT";
        int enabled = (req.getEnabled() != null && req.getEnabled() == 0) ? 0 : 1;

        String[] rawTokens = req.getWord().split("[\\r\\n,，;；]+");
        int added = 0;
        for (String token : rawTokens) {
            String w = token.trim();
            if (w.isEmpty() || w.length() > 64) continue;

            SensitiveWord existing = sensitiveWordMapper.selectOne(
                    new LambdaQueryWrapper<SensitiveWord>().eq(SensitiveWord::getWord, w).last("LIMIT 1")
            );
            if (existing != null) {
                existing.setCategory(category);
                existing.setStrategy(strategy);
                existing.setEnabled(enabled);
                sensitiveWordMapper.updateById(existing);
                added++;
            } else {
                SensitiveWord sw = new SensitiveWord();
                sw.setWord(w);
                sw.setCategory(category);
                sw.setStrategy(strategy);
                sw.setEnabled(enabled);
                sensitiveWordMapper.insert(sw);
                added++;
            }
        }
        reload();
        return added;
    }

    @Transactional
    public SensitiveWord updateWord(Long id, SensitiveWordRequest req) {
        SensitiveWord sw = sensitiveWordMapper.selectById(id);
        if (sw == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "敏感词不存在");
        }
        if (req.getWord() != null && !req.getWord().isBlank()) {
            sw.setWord(req.getWord().trim());
        }
        if (req.getCategory() != null && !req.getCategory().isBlank()) {
            sw.setCategory(req.getCategory().trim());
        }
        if (req.getStrategy() != null && !req.getStrategy().isBlank()) {
            sw.setStrategy("REPLACE".equalsIgnoreCase(req.getStrategy()) ? "REPLACE" : "REJECT");
        }
        if (req.getEnabled() != null) {
            sw.setEnabled(req.getEnabled() == 0 ? 0 : 1);
        }
        sensitiveWordMapper.updateById(sw);
        reload();
        return sw;
    }

    @Transactional
    public void deleteWord(Long id) {
        sensitiveWordMapper.deleteById(id);
        reload();
    }
}
