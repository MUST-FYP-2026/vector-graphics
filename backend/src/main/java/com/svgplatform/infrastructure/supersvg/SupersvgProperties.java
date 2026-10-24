package com.svgplatform.infrastructure.supersvg;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * SuperSVG GPU 矢量化服务的连接配置。
 *
 * <p>对应配置文件中的 {@code app.supersvg} 节点。服务实际运行在 AutoDL 云机上，
 * 本机通过 VS Code Remote-SSH 端口转发（或 AutoDL 自定义服务）把云机端口映射到本机，
 * 因此这里的 baseUrl 通常填 {@code http://localhost:8002}。
 */
@Data
@Component
@ConfigurationProperties(prefix = "app.supersvg")
public class SupersvgProperties {

    /** 服务地址，经隧道映射后指向云机 */
    private String baseUrl = "http://localhost:8002";

    /** 单次转换超时（毫秒）。高精细档耗时可达 30 分钟以上，默认 60 分钟 */
    private int timeoutMs = 3600000;

    /** 健康检查超时（毫秒） */
    private int healthTimeoutMs = 5000;
}
