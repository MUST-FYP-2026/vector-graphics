package com.svgplatform.modules.admin.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.user.converter.UserConverter;
import com.svgplatform.modules.user.dto.UserResponse;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 管理员 - 用户管理。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserMapper userMapper;

    /**
     * 分页列出用户。
     *
     * @param keyword 关键词（匹配邮箱或用户名，可空）
     * @param status  状态过滤（active / disabled，可空）
     * @param role    角色过滤（user / admin，可空）
     */
    public PageResponse<UserResponse> list(String keyword, String status, String role, int page, int size) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), 100);

        LambdaQueryWrapper<User> qw = new LambdaQueryWrapper<>();
        if (keyword != null && !keyword.trim().isEmpty()) {
            String kw = keyword.trim();
            qw.and(w -> w.like(User::getEmail, kw).or().like(User::getUsername, kw));
        }
        if (status != null && !status.isEmpty()) {
            qw.eq(User::getStatus, status);
        }
        if (role != null && !role.isEmpty()) {
            qw.eq(User::getRole, role);
        }
        qw.orderByDesc(User::getCreatedAt);

        Page<User> pager = new Page<>(p, s);
        Page<User> result = userMapper.selectPage(pager, qw);

        return PageResponse.of(
                result.getRecords().stream().map(UserConverter::toResponse).toList(),
                result.getTotal(), p, s);
    }

    /**
     * 封禁/解封用户。
     *
     * @param currentAdminId 当前管理员 ID（不能封禁自己）
     * @param targetUserId   目标用户 ID
     * @param newStatus      active / disabled
     */
    @Transactional
    public UserResponse updateStatus(Long currentAdminId, Long targetUserId, String newStatus) {
        if (!"active".equals(newStatus) && !"disabled".equals(newStatus)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "状态只能是 active 或 disabled");
        }
        if (currentAdminId.equals(targetUserId)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "不能封禁自己");
        }

        User user = userMapper.selectById(targetUserId);
        if (user == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "用户不存在");
        }

        // 不允许封禁其他管理员（防止误操作）
        if ("disabled".equals(newStatus) && "admin".equals(user.getRole())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "不能封禁管理员账号");
        }

        user.setStatus(newStatus);
        userMapper.updateById(user);
        log.info("管理员 {} 将用户 {} 状态改为 {}", currentAdminId, targetUserId, newStatus);

        return UserConverter.toResponse(user);
    }
}