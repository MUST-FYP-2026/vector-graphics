package com.svgplatform.infrastructure.esrgan;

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
import java.util.Base64;
import java.util.concurrent.TimeoutException;

/**
 * 超分服务（esrgan-service）的 HTTP 客户端。
 *
 * <p>调用 Python 端的 Real-ESRGAN 服务，将图片放大。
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
public class EsrganClient {

    private static final int MAX_IN_MEMORY_SIZE = 500 * 1024 * 1024;
    private static final int MAX_STRING_LENGTH = 500 * 1024 * 1024;

    private final EsrganProperties props;
    private final ObjectMapper objectMapper;

    public EsrganClient(EsrganProperties props) {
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
        return WebClient.builder().baseUrl(props.getBaseUrl()).exchangeStrategies(strategies).build();
    }

    /**
     * 调用超分服务。
     *
     * @param imageBytes 原图字节
     * @param filename   原图文件名
     * @param model      模型 key（anime / general / x2）
     * @return 超分后的 PNG 字节
     * @throws BusinessException 分类后的失败原因（关键词前缀见类注释）
     */
    public byte[] upscale(byte[] imageBytes, String filename, String model) {
        WebClient client = buildClient();
        MultipartBodyBuilder builder = new MultipartBodyBuilder();
        builder.part("file", new ByteArrayResource(imageBytes) {
            @Override public String getFilename() { return filename; }
        });
        builder.part("model", model == null ? "anime" : model);

        try {
            String response = client.post()
                .uri("/api/upscale")
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(BodyInserters.fromMultipartData(builder.build()))
                .retrieve().bodyToMono(String.class)
                .timeout(Duration.ofMillis(props.getTimeoutMs())).block();

            JsonNode root = objectMapper.readTree(response);
            if (!root.path("success").asBoolean(false)) {
                String msg = root.path("message").asText("未知");
                log.warn("超分服务返回 success=false：{}", msg);
                throw new BusinessException("服务内部异常：" + msg);
            }
            return Base64.getDecoder().decode(root.path("image_base64").asText());
        } catch (BusinessException e) {
            throw e;
        } catch (WebClientResponseException e) {
            log.warn("超分服务返回 {}：{}", e.getStatusCode(), e.getResponseBodyAsString());
            throw new BusinessException("服务返回错误(status=" + e.getStatusCode().value() + ")");
        } catch (WebClientRequestException e) {
            log.warn("无法连接超分服务：{}", e.getMessage());
            throw new BusinessException("网络异常：无法连接超分服务");
        } catch (Exception e) {
            // 兼容 Reactor 包裹的 TimeoutException（cause 是 TimeoutException）
            Throwable cause = e.getCause();
            if (cause instanceof TimeoutException
                    || e.getClass().getSimpleName().contains("Timeout")) {
                log.warn("超分服务响应超时（{}ms）", props.getTimeoutMs());
                throw new BusinessException("服务繁忙：超分服务响应超时");
            }
            log.error("超分服务未知异常", e);
            throw new BusinessException("服务内部异常：" + e.getMessage());
        }
    }
}