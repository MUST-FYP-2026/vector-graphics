package com.svgplatform.config;

import com.svgplatform.security.JwtAuthenticationFilter;
import com.svgplatform.security.RestAccessDeniedHandler;
import com.svgplatform.security.RestAuthenticationEntryPoint;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final RestAuthenticationEntryPoint restAuthenticationEntryPoint;
    private final RestAccessDeniedHandler restAccessDeniedHandler;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint(restAuthenticationEntryPoint)
                .accessDeniedHandler(restAccessDeniedHandler)
            )
            .authorizeHttpRequests(auth -> auth
                // 基础白名单
                .requestMatchers(
                    "/api/health",
                    "/actuator/**",
                    "/api/auth/register",
                    "/api/auth/login",
                    "/v3/api-docs/**",
                    "/swagger-ui/**",
                    "/swagger-ui.html",
                    "/static/**",
                    "/error",
                    "/api/sse/**",
                    "/api/v1/**"
                ).permitAll()

                // 社区读接口（广场、详情、排行、某用户作品、评论列表、关注计数与列表）公开
                .requestMatchers(HttpMethod.GET, "/api/community/posts", "/api/community/posts/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/community/tags/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/community/posts/*/ratings").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/community/posts/*/ratings/stats").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/community/search/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/community/follows/status/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/community/follows/*/followers").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/community/follows/*/following").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/site-config/announcement").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/stats/overview").permitAll()

                // 浏览量上报与 SVG 压缩工具：未登录也可调用
                .requestMatchers(HttpMethod.POST, "/api/community/posts/*/view").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/community/posts/*/download").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/conversions/optimize-svg").permitAll()

                // 管理员专用接口
                .requestMatchers("/api/admin/**").hasRole("ADMIN")

                // 其余全部需要登录
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        String corsOrigins = System.getenv("CORS_ORIGINS");
        if (corsOrigins == null || corsOrigins.isEmpty()) {
            corsOrigins = "http://localhost:3000,https://vector-graphics.de5.net";
        }
        config.setAllowedOrigins(List.of(corsOrigins.split(",")));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setExposedHeaders(List.of(
                "X-RateLimit-Limit",
                "X-RateLimit-Remaining",
                "X-Quota-Daily-Limit",
                "X-Quota-Daily-Remaining",
                "Content-Disposition"
        ));
        config.setAllowCredentials(true);
        // 2026-10-14 preflight 缓存 24 小时（避免每次请求都 OPTIONS 预检）
        config.setMaxAge(86400L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}