package com.svgplatform.modules.admin.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.svgplatform.common.constant.CacheNames;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.admin.dto.AdminReportHandleRequest;
import com.svgplatform.modules.admin.dto.AdminReportResponse;
import com.svgplatform.modules.community.entity.Comment;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.Report;
import com.svgplatform.modules.community.repository.CommentMapper;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.community.repository.ReportMapper;
import com.svgplatform.modules.notification.service.NotificationService;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * 管理员 - 举报审核与内容治理服务。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminReportService {

    private final ReportMapper reportMapper;
    private final PostMapper postMapper;
    private final CommentMapper commentMapper;
    private final UserMapper userMapper;
    private final AdminPostService adminPostService;
    private final AdminCommentService adminCommentService;
    private final NotificationService notificationService;
    private final AdminAuditLogService auditLogService;

    /**
     * 分页查询举报列表。
     */
    public PageResponse<AdminReportResponse> list(String status, String targetType, String keyword, int page, int size) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), 100);

        LambdaQueryWrapper<Report> qw = new LambdaQueryWrapper<>();
        if (status != null && !status.trim().isEmpty() && !"all".equalsIgnoreCase(status.trim())) {
            qw.eq(Report::getStatus, status.trim().toLowerCase());
        }
        if (targetType != null && !targetType.trim().isEmpty() && !"all".equalsIgnoreCase(targetType.trim())) {
            qw.eq(Report::getTargetType, targetType.trim().toUpperCase());
        }
        if (keyword != null && !keyword.trim().isEmpty()) {
            qw.like(Report::getReason, keyword.trim());
        }
        qw.orderByDesc(Report::getCreatedAt);

        Page<Report> pager = new Page<>(p, s);
        Page<Report> result = reportMapper.selectPage(pager, qw);

        List<Report> reports = result.getRecords();
        if (reports.isEmpty()) {
            return PageResponse.of(List.of(), 0, p, s);
        }

        // 1. 收集作品 ID 与评论 ID
        Set<Long> postIds = reports.stream()
                .filter(r -> "POST".equalsIgnoreCase(r.getTargetType()))
                .map(Report::getTargetId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Set<Long> commentIds = reports.stream()
                .filter(r -> "COMMENT".equalsIgnoreCase(r.getTargetType()))
                .map(Report::getTargetId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, Comment> commentMap = commentIds.isEmpty()
                ? Collections.emptyMap()
                : commentMapper.selectBatchIds(commentIds).stream()
                        .collect(Collectors.toMap(Comment::getId, c -> c));

        // 评论所属的帖子也一并查出，方便展示和跳转
        for (Comment c : commentMap.values()) {
            if (c.getPostId() != null) {
                postIds.add(c.getPostId());
            }
        }

        Map<Long, Post> postMap = postIds.isEmpty()
                ? Collections.emptyMap()
                : postMapper.selectBatchIds(postIds).stream()
                        .collect(Collectors.toMap(Post::getId, post -> post));

        // 2. 收集所有涉及的用户 ID（举报人 + 被举报作者）
        Set<Long> userIds = new HashSet<>();
        for (Report r : reports) {
            if (r.getReporterId() != null) userIds.add(r.getReporterId());
        }
        for (Post post : postMap.values()) {
            if (post.getUserId() != null) userIds.add(post.getUserId());
        }
        for (Comment c : commentMap.values()) {
            if (c.getUserId() != null) userIds.add(c.getUserId());
        }

        Map<Long, User> userMap = userIds.isEmpty()
                ? Collections.emptyMap()
                : userMapper.selectBatchIds(userIds).stream()
                        .collect(Collectors.toMap(User::getId, u -> u));

        // 3. 组装响应 DTO
        List<AdminReportResponse> items = reports.stream().map(r -> {
            AdminReportResponse dto = new AdminReportResponse();
            dto.setId(r.getId());
            dto.setReporterId(r.getReporterId());
            dto.setTargetType(r.getTargetType());
            dto.setTargetId(r.getTargetId());
            dto.setReason(r.getReason());
            dto.setStatus(r.getStatus());
            dto.setCreatedAt(r.getCreatedAt());

            User reporter = userMap.get(r.getReporterId());
            if (reporter != null) {
                dto.setReporterName(reporter.getUsername());
                dto.setReporterAvatar(reporter.getAvatarUrl());
            }

            if ("POST".equalsIgnoreCase(r.getTargetType())) {
                Post post = postMap.get(r.getTargetId());
                if (post != null) {
                    dto.setTargetPostId(post.getId());
                    dto.setTargetTitle(post.getTitle());
                    dto.setTargetCoverUrl(post.getCoverUrl());
                    dto.setTargetStatus(post.getStatus());
                    dto.setTargetAuthorId(post.getUserId());
                    User author = userMap.get(post.getUserId());
                    if (author != null) {
                        dto.setTargetAuthorName(author.getUsername());
                    }
                } else {
                    dto.setTargetTitle("（已彻底删除的作品 #" + r.getTargetId() + "）");
                    dto.setTargetStatus("deleted");
                }
            } else if ("COMMENT".equalsIgnoreCase(r.getTargetType())) {
                Comment comment = commentMap.get(r.getTargetId());
                if (comment != null) {
                    dto.setTargetPostId(comment.getPostId());
                    dto.setTargetTitle(comment.getContent());
                    dto.setTargetStatus(comment.getStatus());
                    dto.setTargetAuthorId(comment.getUserId());
                    User author = userMap.get(comment.getUserId());
                    if (author != null) {
                        dto.setTargetAuthorName(author.getUsername());
                    }
                    Post parentPost = postMap.get(comment.getPostId());
                    if (parentPost != null) {
                        dto.setTargetCoverUrl(parentPost.getCoverUrl());
                    }
                } else {
                    dto.setTargetTitle("（已彻底删除的评论 #" + r.getTargetId() + "）");
                    dto.setTargetStatus("deleted");
                }
            }

            return dto;
        }).toList();

        return PageResponse.of(items, result.getTotal(), p, s);
    }

    /**
     * 获取待处理举报总数（用于后台角标展示）。
     */
    public long countPending() {
        Long count = reportMapper.selectCount(
                new LambdaQueryWrapper<Report>().eq(Report::getStatus, "pending")
        );
        return count != null ? count : 0L;
    }

    /**
     * 处理举报（违规隐藏 / 违规删除 / 驳回举报），并联动发送站内系统通知。
     */
    @Transactional
    @CacheEvict(value = { "posts", CacheNames.POST_LIST, CacheNames.POST_DETAIL, CacheNames.SEARCH_RESULT, "ranking", CacheNames.STATS_OVERVIEW }, allEntries = true)
    public void handleReport(Long reportId, AdminReportHandleRequest req) {
        Report report = reportMapper.selectById(reportId);
        if (report == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "举报记录不存在");
        }

        String action = req.getAction() != null ? req.getAction().trim().toLowerCase() : "";
        String note = req.getNote() != null ? req.getNote().trim() : "";
        if (!List.of("resolve_hide", "resolve_delete", "reject").contains(action)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "无效的处理动作");
        }

        boolean isPost = "POST".equalsIgnoreCase(report.getTargetType());
        Long targetId = report.getTargetId();

        // 获取目标内容与作者信息（在执行删除前先读取，用于发送通知）
        Long authorId = null;
        Long relatedPostId = null;
        String targetDisplay = "";

        if (isPost) {
            Post post = postMapper.selectById(targetId);
            if (post != null) {
                authorId = post.getUserId();
                relatedPostId = post.getId();
                targetDisplay = "作品《" + post.getTitle() + "》";
            } else {
                targetDisplay = "作品 #" + targetId;
            }
        } else {
            Comment comment = commentMapper.selectById(targetId);
            if (comment != null) {
                authorId = comment.getUserId();
                relatedPostId = comment.getPostId();
                String snippet = comment.getContent() != null && comment.getContent().length() > 30
                        ? comment.getContent().substring(0, 30) + "..."
                        : comment.getContent();
                targetDisplay = "评论「" + snippet + "」";
            } else {
                targetDisplay = "评论 #" + targetId;
            }
        }

        String noteSuffix = note.isEmpty() ? "" : "（管理员备注：" + note + "）";

        if ("reject".equals(action)) {
            report.setStatus("rejected");
            reportMapper.updateById(report);

            // 通知举报人：举报已核实驳回
            notificationService.sendNotification(
                    report.getReporterId(),
                    null,
                    "SYSTEM",
                    "举报审核结果通知",
                    "您对" + targetDisplay + "的举报经管理员审核，暂未发现明显违规，感谢您共同维护社区秩序。" + noteSuffix,
                    relatedPostId != null ? "POST" : null,
                    relatedPostId
            );
            log.info("管理员驳回举报 {}", reportId);
            auditLogService.record(
                    "REPORT",
                    "REPORT_REJECT",
                    report.getTargetType(),
                    targetId,
                    "举报 #" + reportId + " → " + targetDisplay,
                    "核实驳回举报（原举报原因：" + report.getReason() + "）" + noteSuffix
            );
            return;
        }

        // resolve_hide 或 resolve_delete：找出针对同一目标的所有待处理举报，一并结案并通知对应举报人
        List<Report> pendingReports = reportMapper.selectList(
                new LambdaQueryWrapper<Report>()
                        .eq(Report::getTargetType, report.getTargetType())
                        .eq(Report::getTargetId, targetId)
                        .eq(Report::getStatus, "pending")
        );
        if (pendingReports.isEmpty()) {
            pendingReports = List.of(report);
        }

        boolean isDelete = "resolve_delete".equals(action);
        String actionLabel = isDelete ? "删除" : "隐藏";

        // 执行目标内容治理动作
        if (isPost) {
            Post post = postMapper.selectById(targetId);
            if (post != null) {
                if (isDelete) {
                    adminPostService.delete(targetId);
                } else {
                    adminPostService.updateStatus(targetId, "hidden");
                }
            }
        } else {
            Comment comment = commentMapper.selectById(targetId);
            if (comment != null) {
                if (isDelete) {
                    adminCommentService.delete(targetId);
                } else {
                    adminCommentService.updateStatus(targetId, "hidden");
                }
            }
        }

        // 批量将针对该目标的 pending 举报设为 resolved
        reportMapper.update(null,
                new LambdaUpdateWrapper<Report>()
                        .eq(Report::getTargetType, report.getTargetType())
                        .eq(Report::getTargetId, targetId)
                        .eq(Report::getStatus, "pending")
                        .set(Report::getStatus, "resolved")
        );
        // 若当前操作的举报原本不是 pending，也确保更新为 resolved
        if (!"pending".equals(report.getStatus())) {
            report.setStatus("resolved");
            reportMapper.updateById(report);
        }

        // 1. 通知所有举报人：举报已受理并处理
        Set<Long> notifiedReporters = new HashSet<>();
        for (Report pr : pendingReports) {
            if (pr.getReporterId() != null && notifiedReporters.add(pr.getReporterId())) {
                notificationService.sendNotification(
                        pr.getReporterId(),
                        null,
                        "SYSTEM",
                        "举报处理完成通知",
                        "感谢您的反馈！您举报的" + targetDisplay + "经管理员核实存在违规，现已作" + actionLabel + "处理。" + noteSuffix,
                        (!isDelete || !isPost) && relatedPostId != null ? "POST" : null,
                        (!isDelete || !isPost) ? relatedPostId : null
                );
            }
        }

        // 2. 通知被举报内容作者：内容因违规被隐藏或删除
        if (authorId != null) {
            notificationService.sendNotification(
                    authorId,
                    null,
                    "SYSTEM",
                    "内容违规处理通知",
                    "您的" + targetDisplay + "因被社区举报并经管理员核实违反社区规范，已被" + actionLabel + "处理。" + noteSuffix,
                    (!isDelete || !isPost) && relatedPostId != null ? "POST" : null,
                    (!isDelete || !isPost) ? relatedPostId : null
            );
        }

        log.info("管理员处理举报 {} 完成: action={}, targetType={}, targetId={}", reportId, action, report.getTargetType(), targetId);

        auditLogService.record(
                "REPORT",
                isDelete ? "REPORT_RESOLVE_DELETE" : "REPORT_RESOLVE_HIDE",
                report.getTargetType(),
                targetId,
                "举报 #" + reportId + " → " + targetDisplay,
                "审核认定违规并执行【" + actionLabel + "】处置（关联结案 " + pendingReports.size() + " 条）" + noteSuffix
        );
    }

    /**
     * 删除单条举报记录。
     */
    @Transactional
    public void delete(Long reportId) {
        Report report = reportMapper.selectById(reportId);
        reportMapper.deleteById(reportId);
        auditLogService.record(
                "REPORT",
                "REPORT_DELETE",
                "REPORT",
                reportId,
                "举报记录 #" + reportId,
                report != null ? "删除举报记录（原举报原因：" + report.getReason() + "）" : "删除举报记录"
        );
    }
}
