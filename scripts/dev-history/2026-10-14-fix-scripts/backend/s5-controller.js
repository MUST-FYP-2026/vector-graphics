const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/conversion/controller/ConversionController.java';
let text = fs.readFileSync(file, 'utf8');

if (text.includes('taskId')) {
  console.log('SKIP: already patched');
  process.exit(0);
}

// convert 加 taskId
const oldConvert = `    @PostMapping("/convert")
    public ApiResponse<ConvertResponse> convert(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "params", required = false) String params
    ) {
        return ApiResponse.success(
                conversionService.convert(SecurityUtils.currentUserId(), file, params));
    }`;

const newConvert = `    @PostMapping("/convert")
    public ApiResponse<ConvertResponse> convert(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "params", required = false) String params,
            @RequestParam(value = "taskId", required = false) String taskId
    ) {
        return ApiResponse.success(
                conversionService.convert(SecurityUtils.currentUserId(), file, params, taskId));
    }`;

if (!text.includes(oldConvert)) { console.log('FAIL convert anchor'); process.exit(1); }
text = text.replace(oldConvert, newConvert);

// upscale 加 taskId
const oldUpscale = `    @PostMapping("/upscale")
    public ApiResponse<UpscaleResponse> upscale(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "model", required = false, defaultValue = "anime") String model) {
        return ApiResponse.success(conversionService.upscale(SecurityUtils.currentUserId(), file, model));
    }`;

const newUpscale = `    @PostMapping("/upscale")
    public ApiResponse<UpscaleResponse> upscale(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "model", required = false, defaultValue = "anime") String model,
            @RequestParam(value = "taskId", required = false) String taskId) {
        return ApiResponse.success(conversionService.upscale(SecurityUtils.currentUserId(), file, model, taskId));
    }`;

if (!text.includes(oldUpscale)) { console.log('FAIL upscale anchor'); process.exit(1); }
text = text.replace(oldUpscale, newUpscale);

fs.writeFileSync(file, text, 'utf8');
console.log('OK 5/5 ConversionController + taskId param');
