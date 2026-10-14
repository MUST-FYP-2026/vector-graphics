const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/conversion/service/ConversionService.java';
let text = fs.readFileSync(file, 'utf8');

if (text.includes('sseService')) {
  console.log('SKIP: already patched');
  process.exit(0);
}

// 1. 加 import
text = text.replace(
  'import com.svgplatform.infrastructure.esrgan.EsrganClient;',
  'import com.svgplatform.infrastructure.esrgan.EsrganClient;\nimport com.svgplatform.modules.sse.service.SseEmitterService;'
);
console.log('OK 6a import SseEmitterService');

// 2. 加字段
text = text.replace(
  '    private final EsrganClient esrganClient;',
  '    private final EsrganClient esrganClient;\n    private final SseEmitterService sseService;'
);
console.log('OK 6b field sseService');

// 3. convert 方法签名加 taskId
text = text.replace(
  'public ConvertResponse convert(Long userId, MultipartFile file, String params) {',
  'public ConvertResponse convert(Long userId, MultipartFile file, String params, String taskId) {'
);
console.log('OK 6c convert signature');

// 4. convert: validate 后推送 5%
text = text.replace(
  'public ConvertResponse convert(Long userId, MultipartFile file, String params, String taskId) {\n        validate(file);',
  'public ConvertResponse convert(Long userId, MultipartFile file, String params, String taskId) {\n        sseService.send(taskId, "progress", "{\\"percent\\":5,\\"stage\\":\\"uploading\\"}");\n        validate(file);'
);
console.log('OK 6d convert push 5%');

// 5. convert: 调用 vectorize 前推送 30%
text = text.replace(
  '            svg = vectorizerClient.vectorize(imageBytes, originalName, params);',
  '            sseService.send(taskId, "progress", "{\\"percent\\":30,\\"stage\\":\\"vectorizing\\"}");\n            svg = vectorizerClient.vectorize(imageBytes, originalName, params);'
);
console.log('OK 6e convert push 30%');

// 6. convert: 存 SVG 前推送 80%
text = text.replace(
  '        String svgRelative = datePath + "/" + baseName + ".svg";',
  '        sseService.send(taskId, "progress", "{\\"percent\\":80,\\"stage\\":\\"saving\\"}");\n        String svgRelative = datePath + "/" + baseName + ".svg";'
);
console.log('OK 6f convert push 80%');

// 7. convert: 最后推送 100% + complete
text = text.replace(
  '        resp.setMessage("杞崲鎴愬姛");\n        return resp;\n    }\n\n    public ConversionResponse getById',
  '        resp.setMessage("杞崲鎴愬姛");\n        sseService.send(taskId, "progress", "{\\"percent\\":100,\\"stage\\":\\"done\\"}");\n        sseService.complete(taskId);\n        return resp;\n    }\n\n    public ConversionResponse getById'
);
console.log('OK 6g convert push 100% + complete');

// 8. upscale 方法签名加 taskId
text = text.replace(
  'public UpscaleResponse upscale(Long userId, MultipartFile file, String model) {',
  'public UpscaleResponse upscale(Long userId, MultipartFile file, String model, String taskId) {'
);
console.log('OK 6h upscale signature');

// 9. upscale: validate 后推送 5%
text = text.replace(
  'public UpscaleResponse upscale(Long userId, MultipartFile file, String model, String taskId) {\n        validate(file);',
  'public UpscaleResponse upscale(Long userId, MultipartFile file, String model, String taskId) {\n        sseService.send(taskId, "progress", "{\\"percent\\":5,\\"stage\\":\\"uploading\\"}");\n        validate(file);'
);
console.log('OK 6i upscale push 5%');

// 10. upscale: 调用 esrgan 前推送 30%
text = text.replace(
  '            upscaledBytes = esrganClient.upscale(imageBytes, originalName, model);',
  '            sseService.send(taskId, "progress", "{\\"percent\\":30,\\"stage\\":\\"upscaling\\"}");\n            upscaledBytes = esrganClient.upscale(imageBytes, originalName, model);'
);
console.log('OK 6j upscale push 30%');

// 11. upscale: 存 PNG 前推送 80%
text = text.replace(
  '        String upscaledRelative = datePath + "/" + baseName + "_upscaled.png";',
  '        sseService.send(taskId, "progress", "{\\"percent\\":80,\\"stage\\":\\"saving\\"}");\n        String upscaledRelative = datePath + "/" + baseName + "_upscaled.png";'
);
console.log('OK 6k upscale push 80%');

// 12. upscale: 最后推送 100%
text = text.replace(
  '        resp.setMessage("瓒呭垎鎴愬姛");\n        return resp;\n    }\n}',
  '        resp.setMessage("瓒呭垎鎴愬姛");\n        sseService.send(taskId, "progress", "{\\"percent\\":100,\\"stage\\":\\"done\\"}");\n        sseService.complete(taskId);\n        return resp;\n    }\n}'
);
console.log('OK 6l upscale push 100% + complete');

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 6/6 ConversionService + SSE');
