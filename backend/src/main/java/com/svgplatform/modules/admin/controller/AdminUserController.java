package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.admin.dto.UpdateStatusRequest;
import com.svgplatform.modules.admin.service.AdminUserService;
import com.svgplatform.modules.user.dto.UserResponse;
import com.svgplatform.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 管理员 - 用户管理接口。
 * <p>
 * 仅 admin 角色可访问（在 SecurityConfig 中限制）。
 */
@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AdminUserController {

    private final AdminUserService adminUserService;

    /**
     * 分页列出用户。
     *
     * @param keyword 邮箱/用户名关键词（可空）
     * @param status  active / disabled（可空）
     * @param role    user / admin（可空）
     */
    @GetMapping
    public ApiResponse<PageResponse<UserResponse>> list(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "role", required = false) String role,
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "size", required = false, defaultValue = "20") int size) {
        return ApiResponse.success(adminUserService.list(keyword, status, role, page, size));
    }

    /**
     * 修改用户状态。
     */
    @PatchMapping("/{id}/status")
    public ApiResponse<UserResponse> updateStatus(
            @PathVariable("id") Long id,
            @Valid @RequestBody UpdateStatusRequest req) {
        return ApiResponse.success(
                adminUserService.updateStatus(SecurityUtils.currentUserId(), id, req.getStatus()));
    }

    /**
     * 2026-10-13 删除用户（软删除，无法恢复）。
     */
    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteUser(@PathVariable("id") Long id) {
        adminUserService.deleteUser(SecurityUtils.currentUserId(), id);
        return ApiResponse.success();
    }
}