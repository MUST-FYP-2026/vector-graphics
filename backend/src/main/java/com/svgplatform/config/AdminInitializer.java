package com.svgplatform.config;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * 启动时初始化管理员账号。
 * <p>
 * 管理员：admin / Znyh617617
 * <p>
 * 幂等：已存在则跳过（不改密码、不改 role，避免覆盖生产环境的手动修改）。
 * <p>
 * 如需重置管理员密码：手动改数据库或临时删掉此账号后重启。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminInitializer implements ApplicationRunner {

    private static final String ADMIN_EMAIL = "admin@local";
    private static final String ADMIN_USERNAME = "admin";
    private static final String ADMIN_PASSWORD = "Znyh617617";

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(ApplicationArguments args) {
        try {
            User existing = userMapper.selectOne(
                    new LambdaQueryWrapper<User>()
                            .eq(User::getEmail, ADMIN_EMAIL)
                            .last("LIMIT 1"));

            if (existing != null) {
                log.info("管理员账号已存在，跳过初始化");
                return;
            }

            User admin = new User();
            admin.setEmail(ADMIN_EMAIL);
            admin.setUsername(ADMIN_USERNAME);
            admin.setPasswordHash(passwordEncoder.encode(ADMIN_PASSWORD));
            admin.setRole("admin");
            admin.setStatus("active");
            admin.setBio("系统管理员");
            userMapper.insert(admin);

            log.info("✅ 管理员账号已创建：{} / {}", ADMIN_USERNAME, ADMIN_PASSWORD);
        } catch (Exception e) {
            log.error("初始化管理员账号失败", e);
        }
    }
}