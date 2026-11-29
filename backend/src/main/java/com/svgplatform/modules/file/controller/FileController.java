package com.svgplatform.modules.file.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.file.converter.FileConverter;
import com.svgplatform.modules.file.dto.BatchCommitRequest;
import com.svgplatform.modules.file.dto.BatchDeleteRequest;
import com.svgplatform.modules.file.dto.CommitRequest;
import com.svgplatform.modules.file.dto.FileResponse;
import com.svgplatform.modules.file.dto.RenameRequest;
import com.svgplatform.modules.file.dto.SaveSvgRequest;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.service.FileService;
import com.svgplatform.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
public class FileController {

    private final FileService fileService;

    @GetMapping("/my")
    public ApiResponse<List<FileResponse>> myFiles() {
        Long userId = SecurityUtils.currentUserId();
        return ApiResponse.success(
                fileService.listMine(userId).stream().map(FileConverter::toResponse).toList()
        );
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        fileService.delete(SecurityUtils.currentUserId(), id);
        return ApiResponse.success();
    }

    @PostMapping("/batch-delete")
    public ApiResponse<Void> batchDelete(@Valid @RequestBody BatchDeleteRequest req) {
        fileService.batchDelete(SecurityUtils.currentUserId(), req.getIds());
        return ApiResponse.success();
    }

    @PostMapping("/save-svg")
    public ApiResponse<FileResponse> saveSvg(@Valid @RequestBody SaveSvgRequest req) {
        Long userId = SecurityUtils.currentUserId();
        FileEntity saved = fileService.saveSvg(userId, req.getName(), req.getSvgContent());
        return ApiResponse.success(FileConverter.toResponse(saved));
    }

    @PostMapping("/save-png")
    public ApiResponse<FileResponse> savePng(
            @RequestParam("file") MultipartFile file,
            @RequestParam("name") String name,
            @RequestParam(value = "width", required = false) Integer width,
            @RequestParam(value = "height", required = false) Integer height) {
        Long userId = SecurityUtils.currentUserId();
        FileEntity saved = fileService.savePng(userId, name, file, width, height);
        return ApiResponse.success(FileConverter.toResponse(saved));
    }

    /**
     * 把 temp 文件提交为正式文件。
     * 前端在转换/超分完成后，用户点"保存到我的文件"时调用。
     */
    @PostMapping("/{id}/commit")
    public ApiResponse<FileResponse> commit(
            @PathVariable Long id,
            @RequestBody(required = false) CommitRequest req) {
        Long userId = SecurityUtils.currentUserId();
        String newName = req != null ? req.getName() : null;
        FileEntity saved = fileService.commit(userId, id, newName);
        return ApiResponse.success(FileConverter.toResponse(saved));
    }

    /**
     * 批量把 temp 文件提交为正式文件。
     */
    @PostMapping("/batch-commit")
    public ApiResponse<List<FileResponse>> batchCommit(@Valid @RequestBody BatchCommitRequest req) {
        Long userId = SecurityUtils.currentUserId();
        List<FileResponse> saved = fileService.batchCommit(userId, req.getIds())
                .stream()
                .map(FileConverter::toResponse)
                .toList();
        return ApiResponse.success(saved);
    }

    /**
     * 重命名文件。
     */
    @PatchMapping("/{id}/rename")
    public ApiResponse<FileResponse> rename(
            @PathVariable Long id,
            @Valid @RequestBody RenameRequest req) {
        Long userId = SecurityUtils.currentUserId();
        FileEntity saved = fileService.rename(userId, id, req.getName());
        return ApiResponse.success(FileConverter.toResponse(saved));
    }
}