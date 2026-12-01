package com.svgplatform.modules.community.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.modules.community.dto.ReportCreateRequest;
import com.svgplatform.modules.community.entity.Comment;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.Report;
import com.svgplatform.modules.community.repository.CommentMapper;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.community.repository.ReportMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * 社区举报业务服务。
 * <p>
 * 支持用户对社区作品（POST）和评论（COMMENT）发起违规举报。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReportService {

    private final ReportMapper reportMapper;
    private final PostMapper postMapper;
    private final CommentMapper commentMapper;

    /**
     * 提交举报记录。
     *
     * @param reporterId 举报人用户 ID
     * @param req        举报请求体
     */
    @Transactional
    public void createReport(Long reporterId, ReportCreateRequest req) {
        String targetType = req.getTargetType() != null ? req.getTargetType().trim().toUpperCase() : "";
        Long targetId = req.getTargetId();
        String reason = req.getReason() != null ? req.getReason().trim() : "";

        if (!"POST".equals(targetType) && !"COMMENT".equals(targetType)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "不支持的举报类型");
        }
        if (reason.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请填写举报原因");
        }

        if ("POST".equals(targetType)) {
            Post post = postMapper.selectById(targetId);
            if (post == null || "deleted".equals(post.getStatus())) {
                throw new BusinessException(ErrorCode.NOT_FOUND, "举报的作品不存在或已被删除");
            }
            if (reporterId.equals(post.getUserId())) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "不能举报自己的作品");
            }
        } else {
            Comment comment = commentMapper.selectById(targetId);
            if (comment == null || "deleted".equals(comment.getStatus())) {
                throw new BusinessException(ErrorCode.NOT_FOUND, "举报的评论不存在或已被删除");
            }
            if (reporterId.equals(comment.getUserId())) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "不能举报自己的评论");
            }
        }

        // 防重复举报：同一用户对同一目标若已有 pending 状态的举报，则提示等待处理
        Long existingPending = reportMapper.selectCount(
                new LambdaQueryWrapper<Report>()
                        .eq(Report::getReporterId, reporterId)
                        .eq(Report::getTargetType, targetType)
                        .eq(Report::getTargetId, targetId)
                        .eq(Report::getStatus, "pending")
        );
        if (existingPending != null && existingPending > 0) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "您已举报过该内容，管理员正在审核中");
        }

        Report report = new Report();
        report.setReporterId(reporterId);
        report.setTargetType(targetType);
        report.setTargetId(targetId);
        report.setReason(reason.length() > 500 ? reason.substring(0, 500) : reason);
        report.setStatus("pending");
        report.setCreatedAt(LocalDateTime.now());
        reportMapper.insert(report);

        log.info("用户 {} 提交举报: targetType={}, targetId={}, reason={}", reporterId, targetType, targetId, reason);
    }
}
