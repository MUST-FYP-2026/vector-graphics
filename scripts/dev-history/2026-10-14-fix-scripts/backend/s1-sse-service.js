const fs = require('fs');
const path = require('path');
const dir = 'src/main/java/com/svgplatform/modules/sse/service';
fs.mkdirSync(dir, { recursive: true });

const content = `package com.svgplatform.modules.sse.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * SSE 实时进度推送服务。
 * <p>
 * 管理 taskId -> SseEmitter 映射，业务代码通过 send(taskId, event, data) 推送进度。
 * <p>
 * 生命周期：
 * <ul>
 *   <li>subscribe: 前端打开 SSE 连接时调用</li>
 *   <li>send: 业务代码推送事件</li>
 *   <li>complete: 任务完成，关闭连接</li>
 *   <li>超时/错误/完成：自动从 map 移除</li>
 * </ul>
 */
@Slf4j
@Service
public class SseEmitterService {

    /** 超时 5 分钟（长转换任务） */
    private static final long TIMEOUT_MS = 5 * 60 * 1000L;

    private final Map<String, SseEmitter> emitters = new ConcurrentHashMap<>();

    /**
     * 前端订阅。同一个 taskId 重复订阅时，关闭旧的，替换新的。
     */
    public SseEmitter subscribe(String taskId) {
        SseEmitter old = emitters.remove(taskId);
        if (old != null) {
            try { old.complete(); } catch (Exception ignored) {}
        }
        SseEmitter emitter = new SseEmitter(TIMEOUT_MS);
        emitter.onCompletion(() -> {
            emitters.remove(taskId);
            log.debug("[SSE] completed taskId={}", taskId);
        });
        emitter.onTimeout(() -> {
            emitters.remove(taskId);
            log.debug("[SSE] timeout taskId={}", taskId);
        });
        emitter.onError(e -> {
            emitters.remove(taskId);
            log.debug("[SSE] error taskId={} err={}", taskId, e.getMessage());
        });
        emitters.put(taskId, emitter);
        log.debug("[SSE] subscribed taskId={}", taskId);
        return emitter;
    }

    /**
     * 推送事件（eventName 前端用 addEventListener 监听）。
     */
    public void send(String taskId, String eventName, Object data) {
        if (taskId == null) return;
        SseEmitter emitter = emitters.get(taskId);
        if (emitter == null) return;
        try {
            emitter.send(SseEmitter.event().name(eventName).data(data));
        } catch (IOException e) {
            emitters.remove(taskId);
        }
    }

    /**
     * 任务完成，关闭连接。
     */
    public void complete(String taskId) {
        if (taskId == null) return;
        SseEmitter emitter = emitters.remove(taskId);
        if (emitter != null) {
            try { emitter.complete(); } catch (Exception ignored) {}
        }
    }

    /**
     * 当前订阅数（调试用）。
     */
    public int size() {
        return emitters.size();
    }
}
`;

fs.writeFileSync(path.join(dir, 'SseEmitterService.java'), content, 'utf8');
console.log('OK 1/4 SseEmitterService created');
