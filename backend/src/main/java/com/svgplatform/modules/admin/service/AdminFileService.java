package com.svgplatform.modules.admin.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.PostFile;
import com.svgplatform.modules.community.repository.PostFileMapper;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import com.svgplatform.modules.file.service.ThumbnailService;
import com.svgplatform.modules.file.service.StorageCleanupService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 管理员 - 文件维护业务。
 * <p>
 * 用于补生成历史数据的缩略图、刷新帖子封面等一次性维护操作。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminFileService {

    private final FileMapper fileMapper;
    private final ThumbnailService thumbnailService;
    private final StorageCleanupService storageCleanupService;
    private final PostMapper postMapper;
    private final PostFileMapper postFileMapper;

    /**
     * 扫描所有 status='normal' 但 thumbnail_url 为空的文件，逐个补生成缩略图。
     *
     * @return 补生成成功的数量
     */
    public int regenerateMissingThumbnails() {
        List<FileEntity> files = fileMapper.selectList(
                new LambdaQueryWrapper<FileEntity>()
                        .eq(FileEntity::getStatus, "normal")
                        .and(w -> w.isNull(FileEntity::getThumbnailUrl)
                                .or().eq(FileEntity::getThumbnailUrl, ""))
        );
        log.info("扫描到缺失缩略图的文件: {} 条", files.size());

        int success = 0;
        for (FileEntity file : files) {
            try {
                if (thumbnailService.generateSync(file)) {
                    success++;
                }
            } catch (Exception e) {
                log.warn("补生成缩略图失败: fileId={}, err={}", file.getId(), e.getMessage());
            }
        }
        return success;
    }

    /**
     * 刷新所有帖子的 cover_url。
     * <p>
     * 对每个帖子，取其 post_files 里 id 最小的文件，用 thumbnail_url → svg_url → original_url
     * 顺序挑一个作为封面。
     *
     * @return 刷新的帖子数
     */
    @Transactional
    public int refreshAllPostCovers() {
        List<Post> posts = postMapper.selectList(null);
        int updated = 0;

        for (Post post : posts) {
            List<PostFile> rels = postFileMapper.selectList(
                    new LambdaQueryWrapper<PostFile>()
                            .eq(PostFile::getPostId, post.getId())
                            .orderByAsc(PostFile::getId)
            );
            if (rels.isEmpty()) continue;

            FileEntity f = fileMapper.selectById(rels.get(0).getFileId());
            if (f == null) continue;

            String cover;
            if (f.getThumbnailUrl() != null && !f.getThumbnailUrl().isBlank()) {
                cover = f.getThumbnailUrl();
            } else if (f.getSvgUrl() != null && !f.getSvgUrl().isBlank()) {
                cover = f.getSvgUrl();
            } else {
                cover = f.getOriginalUrl();
            }

            if (cover != null && !cover.equals(post.getCoverUrl())) {
                postMapper.update(null,
                        new LambdaUpdateWrapper<Post>()
                                .eq(Post::getId, post.getId())
                                .set(Post::getCoverUrl, cover)
                );
                updated++;
            }
        }
        return updated;
    }

    /**
     * 手动触发一次存储清理。
     * 与定时任务逻辑相同，供管理员应急使用。
     *
     * @return 清理统计
     */
    public StorageCleanupService.CleanupResult runCleanup() {
        log.info("[管理员] 手动触发存储清理");
        return storageCleanupService.cleanup();
    }
}