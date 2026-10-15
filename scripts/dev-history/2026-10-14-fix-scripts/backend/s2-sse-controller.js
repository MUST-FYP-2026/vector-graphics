const fs = require('fs');
const path = require('path');
const dir = 'src/main/java/com/svgplatform/modules/sse/controller';
fs.mkdirSync(dir, { recursive: true });

const content = `package com.svgplatform.modules.sse.controller;

import com.svgplatform.modules.sse.service.SseEmitterService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * SSE 进度推送接口。
 * <p>
 * 前端订阅：new EventSource('/api/sse/progress/{taskId}?token=xxx')
 * 后端推送事件名：progress
 * 事件数据格式：{percent: 45, stage: "vectorizing"}
 */
@RestController
@RequestMapping("/api/sse")
@RequiredArgsConstructor
public class SseController {

    private final SseEmitterService sseService;

    @GetMapping(value = "/progress/{taskId}", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter progress(@PathVariable String taskId) {
        return sseService.subscribe(taskId);
    }
}
`;

fs.writeFileSync(path.join(dir, 'SseController.java'), content, 'utf8');
console.log('OK 2/4 SseController created');
