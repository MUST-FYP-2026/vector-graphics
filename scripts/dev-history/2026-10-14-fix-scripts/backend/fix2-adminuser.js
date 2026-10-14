const fs = require('fs');

// 2a. AdminUserService 加 deleteUser 方法
const serviceFile = 'src/main/java/com/svgplatform/modules/admin/service/AdminUserService.java';
let stext = fs.readFileSync(serviceFile, 'utf8');

if (!stext.includes('deleteUser')) {
  // 在类的最后一个 } 之前插入
  const methodCode = `
    /**
     * 2026-10-13 管理员删除用户（软删除）。
     * 用 status='deleted' + username/email 加后缀，不物理删除避免级联问题。
     */
    @org.springframework.transaction.annotation.Transactional
    public void deleteUser(Long currentAdminId, Long targetUserId) {
        if (currentAdminId.equals(targetUserId)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "\\u4e0d\\u80fd\\u5220\\u9664\\u81ea\\u5df1");
        }
        User target = userMapper.selectById(targetUserId);
        if (target == null || "deleted".equals(target.getStatus())) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "\\u7528\\u6237\\u4e0d\\u5b58\\u5728");
        }
        if ("admin".equalsIgnoreCase(target.getRole())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "\\u4e0d\\u80fd\\u5220\\u9664\\u7ba1\\u7406\\u5458\\u8d26\\u53f7");
        }
        String suffix = "_del_" + System.currentTimeMillis();
        target.setStatus("deleted");
        target.setUsername(target.getUsername() + suffix);
        target.setEmail(target.getEmail() + suffix);
        userMapper.updateById(target);
    }
`;
  // 找最后一个 }
  const lastBrace = stext.lastIndexOf('}');
  stext = stext.slice(0, lastBrace) + methodCode + stext.slice(lastBrace);
  fs.writeFileSync(serviceFile, stext, 'utf8');
  console.log('OK 2a AdminUserService.deleteUser');
} else {
  console.log('SKIP 2a: already patched');
}

// 2b. AdminUserController 加 DELETE 端点
const ctrlFile = 'src/main/java/com/svgplatform/modules/admin/controller/AdminUserController.java';
let ctext = fs.readFileSync(ctrlFile, 'utf8');

if (!ctext.includes('@DeleteMapping')) {
  const endpointCode = `
    /**
     * 2026-10-13 删除用户（软删除，无法恢复）。
     */
    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteUser(@PathVariable("id") Long id) {
        adminUserService.deleteUser(SecurityUtils.currentUserId(), id);
        return ApiResponse.success();
    }
`;
  const lastBrace = ctext.lastIndexOf('}');
  ctext = ctext.slice(0, lastBrace) + endpointCode + ctext.slice(lastBrace);
  fs.writeFileSync(ctrlFile, ctext, 'utf8');
  console.log('OK 2b AdminUserController DELETE endpoint');
} else {
  console.log('SKIP 2b: already patched');
}

console.log('DONE 2/4 AdminUser');
