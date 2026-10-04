package com.svgplatform.infrastructure.vectorizer;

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
 * 矢量化服务（vectorizer）的 HTTP 客户端。
 *
 * <p>调用 Python 端的 VTracer 服务，将栅格图转为 SVG。
 *
 * <p><b>异常分类</b>：为了让前端能给出友好提示，所有异常都被归类为以下关键词前缀之一：
 * <ul>
 *   <li>{@code 网络异常} - 无法连接服务（连接被拒绝、DNS 失败等）</li>
 *   <li>{@code 服务繁忙} - 响应超时</li>
 *   <li>{@code 服务返回错误} - 服务返回非 2xx 状态码</li>
 *   <li>{@code 服务内部异常} - 服务返回 success=false 或响应解析失败</li>
 * </ul>
 */
@Slf4j
@Component
public class VectorizerClient {

    /** WebClient 最大内存缓冲：200MB，容纳大 SVG */
    private static final int MAX_IN_MEMORY_SIZE = 200 * 1024 * 1024;

    /** Jackson 单个字符串最大长度：200MB，容纳大 SVG 字段 */
    private static final int MAX_STRING_LENGTH = 200 * 1024 * 1024;

    private final VectorizerProperties props;
    private final ObjectMapper objectMapper;

    public VectorizerClient(VectorizerProperties props) {
        this.props = props;

        // 关键：调大 Jackson 的字符串长度限制，否则解析大 SVG 时抛 StreamConstraintsException
        this.objectMapper = new ObjectMapper(
                com.fasterxml.jackson.core.JsonFactory.builder()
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
     * 调用矢量化服务。
     *
     * @param imageBytes 原图字节
     * @param filename   原图文件名（用于 multipart）
     * @param paramsJson 矢量化参数 JSON 字符串
     * @return SVG 字符串
     * @throws BusinessException 分类后的失败原因（关键词前缀见类注释）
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
                log.warn("矢量化服务返回 success=false：{}", msg);
                throw new BusinessException("服务内部异常：" + msg);
            }
            return root.path("svg").asText();
        } catch (BusinessException e) {
            // 应用层已分类，直接抛出
            throw e;
        } catch (WebClientResponseException e) {
            // 非 2xx 响应
            log.warn("矢量化服务返回 {}：{}", e.getStatusCode(), e.getResponseBodyAsString());
            throw new BusinessException("服务返回错误(status=" + e.getStatusCode().value() + ")");
        } catch (WebClientRequestException e) {
            // 连接失败、DNS 失败等
            log.warn("无法连接矢量化服务：{}", e.getMessage());
            throw new BusinessException("网络异常：无法连接转换服务");
        } catch (Exception e) {
            // 兼容 Reactor 包裹的 TimeoutException（cause 是 TimeoutException）
            Throwable cause = e.getCause();
            if (cause instanceof TimeoutException
                    || e.getClass().getSimpleName().contains("Timeout")) {
                log.warn("矢量化服务响应超时（{}ms）", props.getTimeoutMs());
                throw new BusinessException("服务繁忙：转换服务响应超时");
            }
            log.error("矢量化服务未知异常", e);
            throw new BusinessException("服务内部异常：" + e.getMessage());
        }
    }
}