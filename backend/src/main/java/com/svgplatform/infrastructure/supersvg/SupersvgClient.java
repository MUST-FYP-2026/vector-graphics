package com.svgplatform.infrastructure.supersvg;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.StreamReadConstraints;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.svgplatform.common.exception.BusinessException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.ExchangeStrategies;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientRequestException;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.time.Duration;
import java.util.concurrent.TimeoutException;

/**
 * SuperSVG GPU 矢量化服务（supersvg-service）的 HTTP 客户端。
 *
 * <p>该服务运行在 AutoDL 云机（RTX 4090D）上，本机通过端口转发隧道访问。
 * 接口契约与 {@code VectorizerClient} 完全一致（multipart 上传 + JSON 返回），
 * 仅推理参数不同。
 *
 * <p><b>异常分类</b>（与 VectorizerClient 保持一致，便于前端统一提示）：
 * <ul>
 *   <li>{@code 网络异常} - 无法连接服务（云机未开机 / 隧道未建立 / DNS 失败）</li>
 *   <li>{@code 服务繁忙} - 响应超时</li>
 *   <li>{@code 服务返回错误} - 服务返回非 2xx 状态码</li>
 *   <li>{@code 服务内部异常} - 服务返回 success=false 或响应解析失败</li>
 * </ul>
 */
@Slf4j
@Component
public class SupersvgClient {

    private static final int MAX_IN_MEMORY_SIZE = 200 * 1024 * 1024;
    private static final int MAX_STRING_LENGTH = 200 * 1024 * 1024;

    private final SupersvgProperties props;
    private final ObjectMapper objectMapper;

    public SupersvgClient(SupersvgProperties props) {
        this.props = props;
        this.objectMapper = new ObjectMapper(
                JsonFactory.builder()
                        .streamReadConstraints(
                                StreamReadConstraints.builder()
                                        .maxStringLength(MAX_STRING_LENGTH)
                                        .build()
                        )
                        .build()
        );
    }

    private WebClient buildClient() {
        ExchangeStrategies strategies = ExchangeStrategies.builder()
                .codecs(c -> c.defaultCodecs().maxInMemorySize(MAX_IN_MEMORY_SIZE))
                .build();
        return WebClient.builder()
                .baseUrl(props.getBaseUrl())
                .exchangeStrategies(strategies)
                .build();
    }

    /**
     * 调用云机上的 SuperSVG 服务做矢量化。
     *
     * @param imageBytes 原图字节
     * @param filename   原图文件名（用于 multipart）
     * @param paramsJson SuperSVG 参数 JSON 字符串，例如 {@code {"path_num":1000}}
     * @return SVG 字符串
     * @throws BusinessException 分类后的失败原因
     */
    public String vectorize(byte[] imageBytes, String filename, String paramsJson) {
        WebClient client = buildClient();

        MultipartBodyBuilder builder = new MultipartBodyBuilder();
        builder.part("file", new ByteArrayResource(imageBytes) {
            @Override
            public String getFilename() {
                return filename;
            }
        });
        builder.part("params", paramsJson == null ? "{}" : paramsJson);

        try {
            String response = client.post()
                    .uri("/api/vectorize")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(BodyInserters.fromMultipartData(builder.build()))
                    .retrieve()
                    .bodyToMono(String.class)
                    .timeout(Duration.ofMillis(props.getTimeoutMs()))
                    .block();

            JsonNode root = objectMapper.readTree(response);
            if (!root.path("success").asBoolean(false)) {
                String msg = root.path("message").asText("未知错误");
                log.warn("SuperSVG 服务返回 success=false：{}", msg);
                throw new BusinessException("服务内部异常：" + msg);
            }
            return root.path("svg").asText();
        } catch (BusinessException e) {
            throw e;
        } catch (WebClientResponseException e) {
            log.warn("SuperSVG 服务返回 {}：{}", e.getStatusCode(), e.getResponseBodyAsString());
            throw new BusinessException("服务返回错误(status=" + e.getStatusCode().value() + ")");
        } catch (WebClientRequestException e) {
            // 云机关机、隧道断开时走这里
            log.warn("无法连接 SuperSVG 服务（{}）：{}", props.getBaseUrl(), e.getMessage());
            throw new BusinessException("网络异常：无法连接 GPU 转换服务，请确认云机已开机且隧道已建立");
        } catch (Exception e) {
            Throwable cause = e.getCause();
            if (cause instanceof TimeoutException
                    || e.getClass().getSimpleName().contains("Timeout")) {
                log.warn("SuperSVG 服务响应超时（{}ms）", props.getTimeoutMs());
                throw new BusinessException("服务繁忙：GPU 转换服务响应超时");
            }
            log.error("SuperSVG 服务未知异常", e);
            throw new BusinessException("服务内部异常：" + e.getMessage());
        }
    }

    /**
     * 健康检查：判断云机服务是否可用。
     *
     * <p>用于前端在转换前先探测「GPU 服务是否就绪」，避免用户等超时才报错。
     *
     * @return true 表示云机在线且服务正常
     */
    public boolean isAvailable() {
        try {
            String body = buildClient().get()
                    .uri("/api/health")
                    .retrieve()
                    .bodyToMono(String.class)
                    .timeout(Duration.ofMillis(props.getHealthTimeoutMs()))
                    .block();
            return body != null && objectMapper.readTree(body).path("status").asText("").equals("ok");
        } catch (Exception e) {
            log.debug("SuperSVG 健康检查失败：{}", e.getMessage());
            return false;
        }
    }
}
