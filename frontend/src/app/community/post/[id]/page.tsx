'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useCommunityRefresh } from '@/stores/community-refresh-store';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { ImageViewer } from '@/components/image-viewer';
import { SaveNameDialog } from '@/components/save-name-dialog';
import { RatingModal } from '@/components/community/rating-modal';
import { RatingDistributionModal } from '@/components/community/rating-distribution-modal';
import { TagEditorModal } from '@/components/community/tag-editor-modal';
import { ReportModal } from '@/components/community/report-modal';
import { SharePostModal } from '@/components/community/share-modal';
import {
  getPostDetail, deletePost, viewPost,
  likePost, unlikePost, favoritePost, unfavoritePost,
  listComments, createComment, deleteComment,
  listFavoriteFolders, createFavoriteFolder,
  listRatings, getRatingStats, submitRating, deleteMyRating, downloadPost,
  followUser, unfollowUser, getFollowStatus,
} from '@/lib/api/community';
import { assetUrl } from '@/lib/api/client';
import { adminUpdateCommentStatus, adminDeleteComment, adminUpdateUserStatus, adminAddPostTag, adminRemovePostTag } from '@/lib/api/admin';
import { useAuthStore } from '@/stores/auth-store';
import { toast } from '@/lib/toast-store';
import { confirm } from '@/lib/confirm-store';
import type {
  PostDetail, CommentItem, FavoriteFolder,
  Rating, RatingStats, FollowStatusResponse,
} from '@/types/api';
import {
  Loader2, ArrowLeft, Eye, Heart, Star, MessageCircle,
  Trash2, ImageOff, AlertCircle, ChevronLeft, ChevronRight,
  Send, CornerDownRight, X, FolderPlus, Download, Share2,
  ThumbsUp, CheckCircle2, XCircle, MinusCircle, Info, Images, Plus,
  GitFork, Palette, Edit3, Sparkles, Flag, UserPlus, UserCheck,
} from 'lucide-react';
import { getStatsOverview } from '@/lib/api/stats';
import type { StatsOverview } from '@/types/api';

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const bumpCommunity = useCommunityRefresh((s) => s.bump);
  const postId = Number(params?.id);

  const token = useAuthStore((s) => s.token);
  const isAdmin = useAuthStore((s) => s.user?.role === 'admin');

  // ==================== 基本状态 ====================
  const [post, setPost] = useState<PostDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showTagInput, setShowTagInput] = useState(false);
  const [showTagEditor, setShowTagEditor] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  // ==================== 作品原图切换 ====================
  const [imageIndex, setImageIndex] = useState(0);
  /** 大图加载中标记（切图时重置） */
  const [imageLoading, setImageLoading] = useState(true);

  // ==================== 下载状态 ====================
  /** 下载状态：idle / downloading / done / error */
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'done' | 'error'>('idle');
  /** 当前下载文件名（用于卡片显示） */
  const [downloadFilename, setDownloadFilename] = useState('');
  /** 是否显示命名对话框 */
  const [showNameDialog, setShowNameDialog] = useState(false);
  /** 待下载的资源（弹窗确认后再真正下载） */
  const [pendingDownload, setPendingDownload] = useState<{ url: string; name: string } | null>(null);

  // ==================== 二次创作 Fork ====================
  const [showForkModal, setShowForkModal] = useState(false);
  const [forkTargetUrl, setForkTargetUrl] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);

  // ==================== 创作者关注状态 ====================
  const [followStatus, setFollowStatus] = useState<FollowStatusResponse | null>(null);
  const [followLoading, setFollowLoading] = useState(false);

  // ==================== 举报状态 ====================
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'POST' | 'COMMENT';
    targetId: number;
    targetTitle?: string;
  } | null>(null);

  const handleOpenReport = (targetType: 'POST' | 'COMMENT', targetId: number, targetTitle?: string) => {
    if (!token) {
      router.push(`/login?redirect=/community/post/${postId}`);
      return;
    }
    setReportTarget({ targetType, targetId, targetTitle });
  };

  // Tab 状态
  const [tab, setTab] = useState<'info' | 'images' | 'comments' | 'ratings'>('info');

  // ==================== 互动 ====================
  const [liked, setLiked] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [commentCount, setCommentCount] = useState(0);
  const [interacting, setInteracting] = useState(false);
  const viewReportedRef = useRef(false);

  // ==================== 收藏夹 ====================
  const [folders, setFolders] = useState<FavoriteFolder[]>([]);
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [folderLoading, setFolderLoading] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // ==================== 评论 ====================
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentLoading, setCommentLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  // ==================== 评分 ====================
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [ratingStats, setRatingStats] = useState<RatingStats | null>(null);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [showDistribution, setShowDistribution] = useState(false);

  // ==================== 加载详情 ====================
  /**
   * 加载详情。
   *
   * 2026-10-14 修复：先上报浏览（仅一次），等后端 viewCount 提交后再拉详情，
   * 避免 viewPost 与 getPostDetail 竞态导致详情页显示旧值。
   */
  const loadDetail = useCallback(async () => {
    if (!postId || isNaN(postId)) {
      setError('无效的作品 ID');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      // 1. 浏览上报（仅一次）
      if (!viewReportedRef.current) {
        viewReportedRef.current = true;
        try {
          await viewPost(postId);
          bumpCommunity();
        } catch {
          // 上报失败不阻塞详情加载
        }
      }
      // 2. 拉详情（此时后端 viewCount 已 +1）
      const res = await getPostDetail(postId);
      setPost(res);
      setLiked(res.liked);
      setFavorited(res.favorited);
      setLikeCount(res.likeCount);
      setFavoriteCount(res.favoriteCount);
      setCommentCount(res.commentCount);
      setImageIndex(0);
      if (res.userId) {
        getFollowStatus(res.userId).then(setFollowStatus).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, [postId, bumpCommunity]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail, token]);

  // 加载评论
  const loadComments = useCallback(() => {
    if (!postId || isNaN(postId)) return;
    setCommentLoading(true);
    listComments(postId)
      .then(setComments)
      .catch(() => {})
      .finally(() => setCommentLoading(false));
  }, [postId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  // 加载评分
  const loadRatings = useCallback(() => {
    if (!postId || isNaN(postId)) return;
    Promise.all([listRatings(postId), getRatingStats(postId)])
      .then(([list, stats]) => {
        setRatings(list);
        setRatingStats(stats);
      })
      .catch(() => {});
  }, [postId]);

  useEffect(() => {
    loadRatings();
  }, [loadRatings, token]);

  // ==================== 点赞 ====================
  const handleToggleLike = async () => {
    if (!token) {
      router.push(`/login?redirect=/community/post/${postId}`);
      return;
    }
    if (interacting) return;
    setInteracting(true);
    const nextLiked = !liked;
    const nextCount = nextLiked ? likeCount + 1 : Math.max(0, likeCount - 1);
    setLiked(nextLiked);
    setLikeCount(nextCount);
    try {
      if (nextLiked) await likePost(postId);
      else await unlikePost(postId);
      bumpCommunity();
    } catch {
      setLiked(!nextLiked);
      setLikeCount(likeCount);
    } finally {
      setInteracting(false);
    }
  };

  // ==================== 收藏 ====================
  const handleToggleFavorite = () => {
    if (!token) {
      router.push(`/login?redirect=/community/post/${postId}`);
      return;
    }
    if (interacting) return;

    if (favorited) {
      (async () => {
        setInteracting(true);
        setFavorited(false);
        setFavoriteCount((c) => Math.max(0, c - 1));
        try {
          await unfavoritePost(postId);
          bumpCommunity();
        } catch {
          setFavorited(true);
          setFavoriteCount((c) => c + 1);
        } finally {
          setInteracting(false);
        }
      })();
    } else {
      openFolderPicker();
    }
  };

  const openFolderPicker = async () => {
    setShowFolderPicker(true);
    setFolderLoading(true);
    try {
      const list = await listFavoriteFolders();
      setFolders(list);
    } catch {
      setFolders([]);
    } finally {
      setFolderLoading(false);
    }
  };

  const handleSelectFolder = async (folderId: number | null) => {
    setInteracting(true);
    setFavorited(true);
    setFavoriteCount((c) => c + 1);
    setShowFolderPicker(false);
    try {
      await favoritePost(postId, folderId ?? undefined);
      bumpCommunity();
    } catch {
      setFavorited(false);
      setFavoriteCount((c) => Math.max(0, c - 1));
    } finally {
      setInteracting(false);
    }
  };

  const handleCreateAndFavorite = async () => {
    const name = newFolderName.trim();
    if (!name) return;
    try {
      const folder = await createFavoriteFolder({ name, isPublic: false });
      setNewFolderName('');
      setCreatingFolder(false);
      await handleSelectFolder(folder.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '创建失败');
    }
  };

  // ==================== 分享与关注 ====================
  const handleShare = () => {
    setShowShareModal(true);
  };

  const handleToggleFollow = async () => {
    if (!post?.userId) return;
    if (!token) {
      router.push(`/login?redirect=/community/post/${postId}`);
      return;
    }
    if (followLoading) return;
    setFollowLoading(true);
    try {
      const next = followStatus?.following
        ? await unfollowUser(post.userId)
        : await followUser(post.userId);
      setFollowStatus(next);
      toast.success(next.following ? `已关注 @${post.username || '创作者'}` : '已取消关注');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    } finally {
      setFollowLoading(false);
    }
  };

  // ==================== 下载 ====================
  /** 点击"下载"：先弹命名对话框 */
  const handleDownloadClick = (url: string, filename: string) => {
    setPendingDownload({ url, name: filename });
    setShowNameDialog(true);
  };

  /** 命名对话框确认：执行真正的下载 */
  const handleDownloadConfirm = async (finalName: string) => {
    if (!pendingDownload) return;
    const { url, name } = pendingDownload;
    setShowNameDialog(false);
    setPendingDownload(null);

    // 下载次数 +1（异步，不阻塞）
    downloadPost(postId).catch(() => {});

    // 若用户没改后缀，用原名
    const filename = finalName.includes('.') ? finalName : finalName + (name.match(/\.[^.]+$/)?.[0] || '');

    // 显示下载卡片
    setDownloadFilename(filename);
    setDownloadState('downloading');

    try {
      const fullUrl = assetUrl(url);
      const res = await fetch(fullUrl, { credentials: 'omit' });
      if (!res.ok) throw new Error('下载失败');
      const blob = await res.blob();

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

      setDownloadState('done');
      setTimeout(() => setDownloadState('idle'), 1500);
    } catch {
      setDownloadState('error');
      setTimeout(() => setDownloadState('idle'), 2000);
    }
  };

  // ==================== 二次创作 ====================
  const handleForkClick = (url: string) => {
    if (!token) {
      router.push(`/login?redirect=/community/post/${postId}`);
      return;
    }
    setForkTargetUrl(url);
    setShowForkModal(true);
  };

  // ==================== 提交评分 ====================
  const handleSubmitRating = async (data: {
    score: number;
    recommend: string;
    content?: string;
  }) => {
    await submitRating(postId, data);
    setShowRatingModal(false);
    loadRatings();
  };

  const handleDeleteRating = async () => {
    await deleteMyRating(postId);
    setShowRatingModal(false);
    loadRatings();
  };

  // ==================== 评论 ====================
  const handleSubmitComment = async () => {
    if (!token) {
      router.push(`/login?redirect=/community/post/${postId}`);
      return;
    }
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      await createComment(postId, {
        content: commentText.trim(),
        parentId: replyTo?.id,
      });
      setCommentText('');
      setReplyTo(null);
      setCommentCount((c) => c + 1);
      loadComments();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '发表失败');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (id: number) => {
    const ok = await confirm({
      title: '删除评论',
      message: '确认删除这条评论？',
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await deleteComment(id);
      setCommentCount((c) => Math.max(0, c - 1));
      loadComments();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  // ==================== 管理员评论操作 ====================
  const handleAdminHideComment = async (commentId: number) => {
    const ok = await confirm({
      title: '隐藏评论',
      message: '确认隐藏这条评论？',
      confirmText: '隐藏',
    });
    if (!ok) return;
    try {
      await adminUpdateCommentStatus(commentId, 'hidden');
      loadComments();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  const handleAdminDeleteComment = async (commentId: number) => {
    const ok = await confirm({
      title: '删除评论',
      message: '确认删除这条评论？',
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await adminDeleteComment(commentId);
      setCommentCount((c) => Math.max(0, c - 1));
      loadComments();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  const handleAdminBanUser = async (userId: number) => {
    const ok = await confirm({
      title: '封禁用户',
      message: '确认封禁该用户？',
      danger: true,
      confirmText: '封禁',
    });
    if (!ok) return;
    try {
      await adminUpdateUserStatus(userId, 'disabled');
      toast.success('已封禁');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  // ==================== 删除作品 ====================
  const handleDeletePost = async () => {
    if (!post) return;
    setShowDeleteConfirm(false);
    try {
      await deletePost(post.id);
      router.push('/community?toast=' + encodeURIComponent('作品已删除'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  // ==================== 时间格式化 ====================
  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diff = (now.getTime() - d.getTime()) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
    if (diff < 604800) return `${Math.floor(diff / 86400)} 天前`;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // ==================== 加载中 ====================
  if (loading) {
    return (
      <>
        <Header />
        <main className="min-h-screen flex items-center justify-center text-[#f2f2f2]/50">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> 加载中...
        </main>
      </>
    );
  }

  if (error || !post) {
    return (
      <>
        <Header />
        <main className="min-h-screen flex flex-col items-center justify-center gap-4 text-[#f2f2f2]/60">
          <AlertCircle className="w-10 h-10 text-red-400" />
          <p>{error || '作品不存在'}</p>
          <Link href="/community" className="btn-secondary">
            <ArrowLeft className="w-4 h-4" /> 返回广场
          </Link>
        </main>
      </>
    );
  }

  const files = post.files || [];
  const cover = files[0];
  // 优先用 post.coverUrl（后端 pickCoverUrl 已选缩略图），避免用原图加载慢
  const coverUrl = post.coverUrl
    ? assetUrl(post.coverUrl)
    : cover ? assetUrl(cover.url) : null;
  const currentImg = files[imageIndex];
  const currentImgUrl = currentImg ? assetUrl(currentImg.url) : null;
  const isMine = post.mine;

  const avgScore = ratingStats?.averageScore ?? 0;
  const filledStars = Math.round(avgScore / 2);

  // 分布图最大高度基准
  const maxDistCount = ratingStats
    ? Math.max(1, ...Object.values(ratingStats.distribution))
    : 1;

  return (
    <>
      <Header />
      <main className="min-h-screen py-8 px-6 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative max-w-7xl mx-auto">
          {/* 面包屑 + 删除按钮 */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 text-xs text-[#f2f2f2]/50">
              <Link href="/community" className="hover:text-white transition-colors">社区</Link>
              <span>/</span>
              <Link href="/community/posts" className="hover:text-white transition-colors">公开作品</Link>
              <span>/</span>
              <span className="text-[#f2f2f2]/80 truncate max-w-xs">{post.title}</span>
            </div>
          </div>

          {/* ==================== 头部：左封面 + 右信息 ==================== */}
          <div className="glass-card p-6 mb-6 relative">
            {isMine && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="absolute top-4 right-4 z-10 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs hover:bg-red-500/20 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> 删除作品
              </button>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-stretch">
              {/* 左：封面（只显示第一张） */}
              <div
                className="relative rounded-xl bg-black/30 overflow-hidden cursor-zoom-in self-start"
                onClick={() => coverUrl && setViewerSrc(coverUrl)}
              >
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt={post.title}
                    className="w-full h-auto max-h-[520px] object-contain block"
                  />
                ) : (
                  <div className="w-full aspect-[3/4] flex items-center justify-center text-[#f2f2f2]/20">
                    <ImageOff className="w-16 h-16" />
                  </div>
                )}
              </div>

              {/* 右：信息区（用 flex 撑满高度，底部对齐） */}
              <div className="flex flex-col min-w-0">
                {/* 来源：若为二次创作作品，展示原作者出处来源 */}
                {post.forkFromPost && (
                  <Link
                    href={`/community/post/${post.forkFromPost.id}`}
                    className="inline-flex items-center gap-2 px-3 py-1.5 mb-3 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs hover:bg-purple-500/20 transition-colors w-fit group"
                  >
                    <GitFork className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span>
                      二次创作自 <strong className="text-white group-hover:underline">@{post.forkFromPost.authorName || '原作者'}</strong> 的作品《{post.forkFromPost.title}》
                    </span>
                    <span className="text-[10px] text-purple-400/80 group-hover:text-purple-200">查看原作品 →</span>
                  </Link>
                )}

                {/* 标题 + 标签 */}
                <h1 className="text-2xl md:text-3xl font-bold mb-3">{post.title}</h1>

                {post.tags && post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    {post.tags.map((tag) => (
                      <Link
                        key={tag.id}
                        href={`/community/posts?tagId=${tag.id}`}
                        className="flex items-center gap-1 px-3 py-1 rounded-full bg-white/5 border border-white/10 hover:border-[#f9cf00]/50 text-xs text-[#f2f2f2]/70 hover:text-[#f9cf00] transition-all"
                      >
                        #{tag.name}
                      </Link>
                    ))}
                  </div>
                )}

                {/* 星级 + 查看评分分布 */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex items-center gap-0.5">
                    {[1,2,3,4,5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= filledStars ? 'fill-[#f9cf00] text-[#f9cf00]' : 'text-white/20'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm text-[#f9cf00] font-medium">{avgScore.toFixed(1)}</span>
                  <span className="text-xs text-white/40">|</span>
                  <button
                    onClick={() => ratingStats && setShowDistribution(true)}
                    className="text-xs text-white/60 hover:text-[#f9cf00] transition-colors"
                  >
                    查看评分分布
                  </button>
                </div>

                {/* 信息胶囊 */}
                <div className="flex flex-wrap gap-2 mb-6">
                  <span className="px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs">
                    {files[0]?.format || 'PNG'}
                  </span>
                  {files[0]?.source === 'convert' && (
                    <span className="px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs">
                      SVG
                    </span>
                  )}
                  {files[0]?.source === 'upscale' && (
                    <span className="px-3 py-1 rounded-full bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-[#f9cf00] text-xs">
                      AI 放大
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/60 text-xs">
                    {post.viewCount} 浏览
                  </span>
                </div>

                {/* 操作按钮 */}
                <div className="flex flex-wrap items-center gap-2 mb-6">
                  <button
                    onClick={() => currentImg && handleDownloadClick(currentImg.url, currentImg.name || 'image.png')}
                    disabled={!currentImg}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#f9cf00] text-black font-medium text-sm hover:bg-[#e6bf00] disabled:opacity-50 transition-colors"
                  >
                    <Download className="w-4 h-4" /> 下载
                  </button>

                  {/* 二次创作按钮：若作品中有矢量 SVG 资源则展示 */}
                  {(() => {
                    const svgFile = post.files?.find((f) => f.format?.toLowerCase() === 'svg' || f.url?.toLowerCase().endsWith('.svg')) ||
                      (currentImg?.url?.toLowerCase().endsWith('.svg') ? currentImg : null);
                    if (!svgFile) return null;
                    return (
                      <button
                        onClick={() => handleForkClick(svgFile.url)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-500/15 border border-purple-500/40 text-purple-300 font-medium text-sm hover:bg-purple-500/25 transition-colors shadow-sm"
                        title="基于此矢量作品在画板或编辑器中进行二次创作"
                      >
                        <GitFork className="w-4 h-4" /> 二次创作
                      </button>
                    );
                  })()}

                  <button
                    onClick={() => {
                      if (!token) {
                        router.push(`/login?redirect=/community/post/${postId}`);
                        return;
                      }
                      if (isMine) {
                        toast.info('不能给自己的作品评分');
                        return;
                      }
                      setShowRatingModal(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-sm transition-colors"
                  >
                    <Star className="w-4 h-4" />
                    {ratingStats?.myRating ? '修改评分' : '评分'}
                  </button>

                  <button
                    onClick={handleToggleFavorite}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-colors ${
                      favorited
                        ? 'bg-red-500/10 border-red-500/40 text-red-400'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
                    收藏
                  </button>

                  <button
                    onClick={handleShare}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-sm transition-colors"
                    title="生成分享海报 / 嵌入代码"
                  >
                    <Share2 className="w-4 h-4" />
                    <span className="text-xs">分享</span>
                  </button>

                  {!isMine && (
                    <button
                      onClick={() => handleOpenReport('POST', post.id, post.title)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 hover:border-rose-500/40 hover:bg-rose-500/10 text-white/60 hover:text-rose-400 text-sm transition-colors"
                      title="举报该作品"
                    >
                      <Flag className="w-4 h-4" />
                      <span className="text-xs">举报</span>
                    </button>
                  )}
                </div>

                {/* 作者信息 + 统计（底部对齐） */}
                <div className="mt-auto pt-4 border-t border-white/5 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center text-black text-sm font-bold overflow-hidden">
                      {post.userAvatar ? (
                        <img src={assetUrl(post.userAvatar)} alt="" className="w-full h-full object-cover" />
                      ) : (
                        (post.username?.[0] || '?').toUpperCase()
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/profile/${post.username}`}
                          className="text-sm font-medium text-white/90 hover:text-[#f9cf00] transition-colors"
                        >
                          {post.username || '匿名'}
                        </Link>
                        {followStatus && (
                          <span className="text-[11px] text-white/40">
                            {followStatus.followerCount} 粉丝
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-white/40">{formatDate(post.createdAt)}</p>
                    </div>
                    {!isMine && (
                      <button
                        onClick={handleToggleFollow}
                        disabled={followLoading}
                        className={`ml-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                          followStatus?.following
                            ? 'bg-white/10 border border-white/15 text-white/80 hover:border-rose-500/40 hover:text-rose-300'
                            : 'bg-[#f9cf00] text-black hover:bg-[#ffe033]'
                        }`}
                      >
                        {followStatus?.following ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            {followStatus.followedBy ? '互相关注' : '已关注'}
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            关注
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-sm text-white/60">
                    <button onClick={handleToggleLike} disabled={interacting} className={`flex items-center gap-1 transition-colors ${liked ? 'text-[#f9cf00]' : 'hover:text-[#f9cf00]'}`}>
                      <ThumbsUp className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} /> {likeCount}
                    </button>
                    <span className="flex items-center gap-1">
                      <Eye className="w-4 h-4" /> {post.viewCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="w-4 h-4" /> {favoriteCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageCircle className="w-4 h-4" /> {commentCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <Download className="w-4 h-4" /> {post.downloadCount ?? 0}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ==================== Tab 栏 ==================== */}
          <div className="glass-card mb-6 overflow-hidden">
            <div className="flex border-b border-white/5">
              {[
                { key: 'info' as const,     label: '作品信息', icon: Info },
                { key: 'images' as const,   label: '作品原图', icon: Images },
                { key: 'comments' as const, label: '评论',     icon: MessageCircle },
                { key: 'ratings' as const,  label: '作品评价', icon: Star },
              ].map((t) => {
                const Icon = t.icon;
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    className={`flex-1 flex items-center justify-center gap-2 px-4 py-4 text-sm font-medium transition-colors relative ${
                      active ? 'text-[#f9cf00]' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                    {active && <span className="absolute bottom-0 left-1/4 right-1/4 h-0.5 bg-[#f9cf00] rounded-full" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ==================== Tab: 作品信息 ==================== */}
          {tab === 'info' && (
          <div className="glass-card p-6 mb-6 relative">
            <h2 className="text-lg font-semibold mb-4">作品信息</h2>
            {post.description ? (
              <p className="text-sm text-[#f2f2f2]/80 whitespace-pre-wrap leading-relaxed">
                {post.description}
              </p>
            ) : (
              <p className="text-sm text-[#f2f2f2]/40 italic">作者还没有填写作品介绍</p>
            )}

            {/* 作品标签 */}
            <div className="mt-6 pt-6 border-t border-white/5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm text-[#f2f2f2]/60">作品标签</h3>
                {(isAdmin || isMine) && (
                  <button
                    onClick={() => setShowTagEditor(true)}
                    className="text-xs text-[#f9cf00] hover:text-[#e6bf00] transition-colors flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    编辑标签
                  </button>
                )}
              </div>

              {post.tags && post.tags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <div
                      key={tag.id}
                      className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-[#f9cf00] text-sm"
                    >
                      <Link href={`/community/posts?tagId=${tag.id}`} className="hover:underline">
                        #{tag.name}
                      </Link>
                      {(isAdmin || isMine) && (
                        <button
                          onClick={async () => {
                            const ok = await confirm({
                              title: '移除标签',
                              message: `移除标签「${tag.name}」？`,
                              danger: true,
                              confirmText: '移除',
                            });
                            if (!ok) return;
                            try {
                              await adminRemovePostTag(post.id, tag.id);
                              loadDetail();
                            } catch (e) { toast.error('操作失败'); }
                          }}
                          className="ml-0.5 hover:text-red-400 transition-colors"
                          title="移除"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/30 italic">暂无标签</p>
              )}

              {isAdmin && showTagInput && (
                <div className="flex gap-2 mt-3">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value.slice(0, 20))}
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter' && newTagName.trim()) {
                        try {
                          await adminAddPostTag(post.id, { name: newTagName.trim() });
                          setNewTagName('');
                          setShowTagInput(false);
                          loadDetail();
                        } catch (err) { toast.error('添加失败'); }
                      }
                    }}
                    placeholder="输入标签名，回车添加"
                    autoFocus
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors"
                  />
                  <button
                    onClick={async () => {
                      if (!newTagName.trim()) return;
                      try {
                        await adminAddPostTag(post.id, { name: newTagName.trim() });
                        setNewTagName('');
                        setShowTagInput(false);
                        loadDetail();
                      } catch (err) { toast.error('添加失败'); }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#f9cf00] text-black text-xs font-medium hover:bg-[#e6bf00]"
                  >
                    添加
                  </button>
                  <button
                    onClick={() => { setShowTagInput(false); setNewTagName(''); }}
                    className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs hover:bg-white/10"
                  >
                    取消
                  </button>
                </div>
              )}
            </div>
          </div>

          )}

          {/* ==================== Tab: 作品原图 ==================== */}
          {tab === 'images' && files.length > 0 && (
            <div className="glass-card p-6 mb-6 relative">
              <h2 className="text-lg font-semibold mb-4">作品原图</h2>

              {/* 大图 */}
              <div className="relative rounded-xl bg-black/30 overflow-hidden mb-4">
                <div className="relative aspect-[16/9] flex items-center justify-center">
                  {currentImg?.thumbnailUrl && (
                    <img
                      src={assetUrl(currentImg.thumbnailUrl)}
                      alt=""
                      aria-hidden
                      className="absolute inset-0 w-full h-full object-contain opacity-90"
                    />
                  )}
                  {currentImgUrl && (
                    <>
                      <img
                        key={imageIndex}
                        src={currentImgUrl}
                        alt={currentImg?.name || post.title}
                        onLoad={() => setImageLoading(false)}
                        onError={() => setImageLoading(false)}
                        className={`relative max-w-full max-h-full object-contain cursor-zoom-in transition-opacity duration-300 ${imageLoading ? 'opacity-0' : 'opacity-100'}`}
                        onClick={() => setViewerSrc(currentImgUrl)}
                      />
                      {imageLoading && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 pointer-events-none">
                          <div className="w-10 h-10 border-2 border-white/20 border-t-[#f9cf00] rounded-full animate-spin mb-3" />
                          <p className="text-sm text-white/70">图片加载中…</p>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* 左右切换按钮（多图时显示） */}
                {files.length > 1 && (
                  <>
                    <button
                      onClick={() => setImageIndex((i) => (i - 1 + files.length) % files.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 backdrop-blur flex items-center justify-center hover:bg-black/80 transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setImageIndex((i) => (i + 1) % files.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 backdrop-blur flex items-center justify-center hover:bg-black/80 transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur text-xs text-white/80">
                      {imageIndex + 1} / {files.length}
                    </div>
                  </>
                )}
              </div>

              {/* 缩略图 */}
              {files.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {files.map((f, i) => (
                    <button
                      key={f.id}
                      onClick={() => setImageIndex(i)}
                      className={`shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-all ${
                        i === imageIndex
                          ? 'border-[#f9cf00] ring-2 ring-[#f9cf00]/30'
                          : 'border-white/10 hover:border-white/30 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={assetUrl(f.thumbnailUrl || f.url)} alt="" className="w-full h-full object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ==================== Tab: 评论 ==================== */}
          {tab === 'comments' && (
          <div className="glass-card p-6 mb-6 relative">
            <h2 className="text-lg font-semibold mb-4">
              评论
              <span className="text-sm text-[#f2f2f2]/40 ml-2 font-normal">{commentCount}</span>
            </h2>

            {token ? (
              <div className="mb-6">
                {replyTo && (
                  <div className="flex items-center justify-between px-3 py-2 mb-2 rounded-lg bg-white/5 border border-white/10 text-xs text-[#f2f2f2]/60">
                    <span className="flex items-center gap-1.5">
                      <CornerDownRight className="w-3.5 h-3.5" />
                      回复 @{replyTo.username || '匿名'}：{replyTo.content.slice(0, 30)}
                      {replyTo.content.length > 30 && '...'}
                    </span>
                    <button onClick={() => setReplyTo(null)} className="hover:text-white transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <div className="flex gap-2">
                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value.slice(0, 500))}
                    placeholder={replyTo ? '写下你的回复...' : '说点什么吧...'}
                    rows={2}
                    maxLength={500}
                    className="flex-1 px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white placeholder:text-white/30 outline-none focus:border-[#f9cf00] transition-colors resize-none text-sm"
                  />
                  <button
                    onClick={handleSubmitComment}
                    disabled={!commentText.trim() || submittingComment}
                    className="px-4 rounded-lg bg-[#f9cf00] text-black font-medium text-sm hover:bg-[#e6bf00] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {submittingComment ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-[#f2f2f2]/40 mt-2 text-right">
                  {commentText.length} / 500
                </p>
              </div>
            ) : (
              <div className="mb-6 px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-center text-sm text-[#f2f2f2]/60">
                <Link href={`/login?redirect=/community/post/${postId}`} className="text-[#f9cf00] hover:underline">
                  登录
                </Link>
                {' '}后可以发表评论
              </div>
            )}

            {commentLoading && comments.length === 0 ? (
              <div className="text-center py-8 text-[#f2f2f2]/40 text-sm">
                <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> 加载评论...
              </div>
            ) : comments.length === 0 ? (
              <div className="text-center py-8 text-[#f2f2f2]/40 text-sm">
                还没有评论，来抢沙发吧
              </div>
            ) : (
              <div className="space-y-4">
                {comments.map((c) => (
                  <CommentNode
                    key={c.id}
                    comment={c}
                    onReply={(target) => {
                      setReplyTo(target);
                      document.querySelector('textarea')?.focus();
                    }}
                    onDelete={handleDeleteComment}
                    onReport={(target) => handleOpenReport('COMMENT', target.id, target.content)}
                    isAdmin={isAdmin}
                    onAdminHide={handleAdminHideComment}
                    onAdminDelete={handleAdminDeleteComment}
                    onAdminBan={handleAdminBanUser}
                  />
                ))}
              </div>
            )}
          </div>

          )}

          {/* ==================== Tab: 作品评价 ==================== */}
          {tab === 'ratings' && (
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold mb-6">作品评价</h2>

            {ratingStats ? (
              <>
                {/* 图二布局：左综合分 + 中分布图 + 右推荐统计 */}
                <div className="grid grid-cols-1 md:grid-cols-[240px_1fr_240px] gap-8 mb-8 pb-8 border-b border-white/5">
                  {/* 左：综合分 */}
                  <div>
                    <div className="flex items-baseline gap-2 mb-2">
                      <span className="text-5xl font-bold text-[#f9cf00] leading-none">
                        {ratingStats.averageScore.toFixed(1)}
                      </span>
                      <span className="text-sm text-white/40">/ 10</span>
                    </div>
                    <div className="flex items-center gap-0.5 mb-3">
                      {[1,2,3,4,5].map((n) => (
                        <Star
                          key={n}
                          className={`w-4 h-4 ${
                            n <= filledStars ? 'fill-[#f9cf00] text-[#f9cf00]' : 'text-white/15'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-white/60">
                      {ratingStats.totalCount} 人评分
                      {ratingStats.commentCount > 0 && ` · ${ratingStats.commentCount} 人留了简评`}
                    </p>
                  </div>

                  {/* 中：分数分布（竖条） */}
                  <div>
                    <p className="text-xs text-white/60 mb-4">分数分布</p>
                    <div className="flex items-end justify-around gap-2 h-56">
                      {[1,2,3,4,5,6,7,8,9,10].map((n) => {
                        const count = ratingStats.distribution[String(n)] ?? 0;
                        const h = (count / maxDistCount) * 100;
                        return (
                          <div key={n} className="flex flex-col items-center justify-end h-full">
                            {count > 0 && (
                              <span className="text-[10px] text-[#f9cf00] font-medium mb-1">{count}</span>
                            )}
                            <div
                              className="w-3 max-w-[18px] rounded-t bg-gradient-to-t from-[#f9cf00]/60 to-[#f9cf00] transition-all"
                              style={{
                                height: count > 0 ? `${Math.max(h, 6)}%` : '3px',
                                minHeight: count > 0 ? '6px' : '3px',
                                background: count > 0 ? undefined : 'rgba(255,255,255,0.08)',
                              }}
                            />
                            <span className="text-[10px] text-white/40 mt-1">{n}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 右：推荐统计（进度条） */}
                  <div>
                    <p className="text-xs text-white/60 mb-4">评价分布</p>
                    <div className="space-y-4">
                      {[
                        { key: 'recommend',     label: '推荐',   icon: CheckCircle2, color: 'text-green-400',   barColor: 'bg-green-400' },
                        { key: 'neutral',       label: '一般',   icon: MinusCircle,  color: 'text-white/60',    barColor: 'bg-white/40' },
                        { key: 'not_recommend', label: '不推荐', icon: XCircle,      color: 'text-red-400',     barColor: 'bg-red-400' },
                      ].map((item) => {
                        const count = ratingStats.recommendStats?.[item.key] ?? 0;
                        const total = ratingStats.totalCount || 1;
                        const pct = Math.round((count / total) * 100);
                        const Icon = item.icon;
                        return (
                          <div key={item.key}>
                            <div className="flex items-center justify-between mb-1.5 text-xs">
                              <span className={`flex items-center gap-1.5 ${item.color}`}>
                                <Icon className="w-3.5 h-3.5" />
                                {item.label}
                              </span>
                              <span className="text-white/60">
                                {count}/{ratingStats.totalCount} · {pct}%
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                              <div
                                className={`h-full ${item.barColor} transition-all`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 我的评分 */}
                {ratingStats.myRating && (
                  <div className="mb-6 px-4 py-3 rounded-lg bg-[#f9cf00]/10 border border-[#f9cf00]/30">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-[#f9cf00] font-medium">我的评分</span>
                      <button
                        onClick={() => setShowRatingModal(true)}
                        className="text-xs text-[#f9cf00]/80 hover:text-[#f9cf00] transition-colors"
                      >
                        修改
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <Star className="w-3.5 h-3.5 fill-[#f9cf00] text-[#f9cf00]" />
                      <span className="text-sm font-bold text-[#f9cf00]">{ratingStats.myRating.score}</span>
                      {ratingStats.myRating.content && (
                        <span className="text-xs text-white/70 truncate">· {ratingStats.myRating.content}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* 评分列表 */}
                <h3 className="text-base font-medium mb-4">
                  全部评分
                  <span className="text-xs text-white/40 ml-2">({ratings.length})</span>
                </h3>

                {ratings.length === 0 ? (
                  <div className="py-12 text-center text-[#f2f2f2]/40">
                    <Star className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p className="text-sm mb-4">还没有人评分</p>
                    {token && (
                      <button
                        onClick={() => {
                          if (isMine) { toast.info('不能给自己的作品评分'); return; }
                          setShowRatingModal(true);
                        }}
                        className="btn-primary"
                      >
                        <Star className="w-4 h-4" /> 写第一个评分
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {ratings.map((r) => (
                      <div key={r.id} className="glass-card p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center text-black text-xs font-bold overflow-hidden">
                              {r.userAvatar ? (
                                <img src={assetUrl(r.userAvatar)} alt="" className="w-full h-full object-cover" />
                              ) : (
                                (r.username?.[0] || '?').toUpperCase()
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-medium">{r.username || '匿名'}</p>
                              <p className="text-xs text-white/40">{formatDate(r.createdAt)}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Star className="w-4 h-4 fill-[#f9cf00] text-[#f9cf00]" />
                            <span className="text-lg font-bold text-[#f9cf00]">{r.score}</span>
                          </div>
                        </div>
                        {r.content && (
                          <p className="text-sm text-white/70 whitespace-pre-wrap break-words">
                            {r.content}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="py-12 text-center text-[#f2f2f2]/40 text-sm">加载中...</div>
            )}
          </div>
          )}
        </div>
      </main>

      {/* ==================== 收藏夹弹窗 ==================== */}
      {showFolderPicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
          onClick={() => setShowFolderPicker(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#15161a] border border-white/10 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <h3 className="font-medium">收藏到...</h3>
              <button onClick={() => setShowFolderPicker(false)} className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              <button
                onClick={() => handleSelectFolder(null)}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-white/5 text-left transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0">
                  <Heart className="w-5 h-5 text-red-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">默认收藏夹</p>
                  <p className="text-xs text-white/40">未分类的收藏</p>
                </div>
              </button>

              {folderLoading ? (
                <div className="text-center py-8 text-white/40 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> 加载中...
                </div>
              ) : (
                folders.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => handleSelectFolder(f.id)}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-white/5 text-left transition-colors"
                  >
                    <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                      <Heart className="w-5 h-5 text-white/60" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{f.name}</p>
                      <p className="text-xs text-white/40">
                        {f.itemCount} 个作品{f.isPublic ? ' · 公开' : ''}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="border-t border-white/5 p-4">
              {creatingFolder ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value.slice(0, 64))}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleCreateAndFavorite(); }}
                    placeholder="输入收藏夹名称"
                    autoFocus
                    className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors"
                  />
                  <button
                    onClick={handleCreateAndFavorite}
                    disabled={!newFolderName.trim()}
                    className="px-4 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#e6bf00] disabled:opacity-40 transition-colors"
                  >
                    创建并收藏
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setCreatingFolder(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-sm transition-colors"
                >
                  <FolderPlus className="w-4 h-4" />
                  新建收藏夹
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 评分弹窗 ==================== */}
      {showRatingModal && (
        <RatingModal
          existing={ratingStats?.myRating ?? null}
          onSubmit={handleSubmitRating}
          onDelete={ratingStats?.myRating ? handleDeleteRating : undefined}
          onClose={() => setShowRatingModal(false)}
        />
      )}

      {/* ==================== 评分分布弹窗 ==================== */}
            {showTagEditor && post && (
        <TagEditorModal
          postId={post.id}
          currentTags={post.tags || []}
          onClose={() => setShowTagEditor(false)}
          onUpdated={() => {
            getPostDetail(post.id).then((res) => {
              setPost(res);
              setRatingStats((s) => s);
            }).catch(() => {});
          }}
        />
      )}
{showDistribution && ratingStats && (
        <RatingDistributionModal
          stats={ratingStats}
          onClose={() => setShowDistribution(false)}
        />
      )}

      {/* ==================== 图片查看器 ==================== */}
      {viewerSrc && (
        <ImageViewer
          src={viewerSrc}
          alt={post.title}
          onClose={() => setViewerSrc(null)}
        />
      )}

      {/* ==================== 删除确认弹窗 ==================== */}
      <ConfirmDialog
        open={showDeleteConfirm}
        title="确认删除"
        message={`确认删除《${post.title}》？`}
        hint="此操作不可恢复"
        thumbnailUrl={coverUrl || undefined}
        confirmText="删除"
        danger
        onConfirm={handleDeletePost}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {/* ==================== 下载命名对话框 ==================== */}
      <SaveNameDialog
        open={showNameDialog}
        defaultName={pendingDownload?.name || ''}
        title="下载文件"
        confirmText="下载"
        onConfirm={handleDownloadConfirm}
        onCancel={() => { setShowNameDialog(false); setPendingDownload(null); }}
      />

      {/* ==================== 举报弹窗 ==================== */}
      {reportTarget && (
        <ReportModal
          targetType={reportTarget.targetType}
          targetId={reportTarget.targetId}
          targetTitle={reportTarget.targetTitle}
          onClose={() => setReportTarget(null)}
        />
      )}

      {/* ==================== 作品分享海报与嵌入弹窗 ==================== */}
      {post && (
        <SharePostModal
          open={showShareModal}
          onClose={() => setShowShareModal(false)}
          post={post}
          coverUrl={coverUrl || ''}
        />
      )}

      {/* ==================== 二次创作选择弹窗 ==================== */}
      {showForkModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="w-full max-w-md rounded-2xl bg-[#15161a] border border-white/10 p-6 shadow-2xl relative">
            <button
              onClick={() => setShowForkModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
                <GitFork className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">二次创作</h3>
                <p className="text-xs text-white/50">基于《{post.title}》选择要导入的创作工具</p>
              </div>
            </div>

            <p className="text-xs text-white/60 mb-5 leading-relaxed">
              选择工具后将自动载入该作品的 SVG 矢量源文件。完成编辑并发布时，系统将自动注明原作者出处并向其发送二次创作通知。
            </p>

            <div className="space-y-3">
              <button
                onClick={() => {
                  setShowForkModal(false);
                  router.push(
                    `/tools/svg-canvas?forkPostId=${post.id}&fileUrl=${encodeURIComponent(forkTargetUrl)}&postTitle=${encodeURIComponent(post.title)}`
                  );
                }}
                className="w-full p-4 rounded-xl bg-white/5 border border-white/10 hover:border-[#f9cf00]/50 hover:bg-[#f9cf00]/5 transition-all text-left flex items-start gap-3.5 group"
              >
                <div className="w-9 h-9 rounded-lg bg-[#f9cf00]/10 border border-[#f9cf00]/30 flex items-center justify-center text-[#f9cf00] shrink-0 mt-0.5">
                  <Palette className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white group-hover:text-[#f9cf00] transition-colors">
                      导入到 SVG 画板
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#f9cf00]/20 text-[#f9cf00] font-medium">推荐</span>
                  </div>
                  <p className="text-xs text-white/50 mt-1">
                    从零绘制图层、丰富形状库、文本添加、画布排版与一键社区发布。
                  </p>
                </div>
              </button>

              <button
                onClick={() => {
                  setShowForkModal(false);
                  router.push(
                    `/tools/svg-editor?forkPostId=${post.id}&fileUrl=${encodeURIComponent(forkTargetUrl)}&postTitle=${encodeURIComponent(post.title)}`
                  );
                }}
                className="w-full p-4 rounded-xl bg-white/5 border border-white/10 hover:border-purple-400/50 hover:bg-purple-500/5 transition-all text-left flex items-start gap-3.5 group"
              >
                <div className="w-9 h-9 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0 mt-0.5">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-semibold text-white group-hover:text-purple-300 transition-colors">
                    导入到 SVG 编辑器
                  </span>
                  <p className="text-xs text-white/50 mt-1">
                    贝塞尔锚点与控制柄精细调整、路径曲线变形、元素属性修改。
                  </p>
                </div>
              </button>

              <button
                onClick={() => {
                  setShowForkModal(false);
                  router.push(
                    `/tools/scene-composer?forkPostId=${post.id}&fileUrl=${encodeURIComponent(forkTargetUrl)}&postTitle=${encodeURIComponent(post.title)}`
                  );
                }}
                className="w-full p-4 rounded-xl bg-white/5 border border-white/10 hover:border-emerald-400/50 hover:bg-emerald-500/5 transition-all text-left flex items-start gap-3.5 group"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors">
                    导入到 2D 场景合成工作台
                  </span>
                  <p className="text-xs text-white/50 mt-1">
                    将该 SVG 作为独立图层融入 2D 多层次场景，搭配内置矢量素材与天空氛围合成新场景。
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 下载提示卡片 ==================== */}
      {downloadState !== 'idle' && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] pointer-events-none">
          <div className="flex items-center gap-3 px-5 py-3 rounded-xl bg-[#15161a] border border-white/10 shadow-2xl backdrop-blur-md">
            {downloadState === 'downloading' && (
              <>
                <div className="w-5 h-5 border-2 border-white/20 border-t-[#f9cf00] rounded-full animate-spin" />
                <span className="text-sm text-white/90 truncate max-w-[300px]">
                  正在下载 {downloadFilename}…
                </span>
              </>
            )}
            {downloadState === 'done' && (
              <>
                <CheckCircle2 className="w-5 h-5 text-[#f9cf00] shrink-0" />
                <span className="text-sm text-white/90">下载成功</span>
              </>
            )}
            {downloadState === 'error' && (
              <>
                <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                <span className="text-sm text-white/90">下载失败</span>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ==================== 评论节点 ====================

function CommentNode({
  comment,
  onReply,
  onDelete,
  onReport,
  isAdmin = false,
  onAdminHide,
  onAdminDelete,
  onAdminBan,
  isReply = false,
}: {
  comment: CommentItem;
  onReply: (c: CommentItem) => void;
  onDelete: (id: number) => void;
  onReport?: (c: CommentItem) => void;
  isAdmin?: boolean;
  onAdminHide?: (id: number) => void;
  onAdminDelete?: (id: number) => void;
  onAdminBan?: (userId: number) => void;
  isReply?: boolean;
}) {

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diff = (now.getTime() - d.getTime()) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
    if (diff < 604800) return `${Math.floor(diff / 86400)} 天前`;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  return (
    <div className={isReply ? 'ml-10 mt-3' : ''}>
      <div className="flex gap-3">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center text-black text-xs font-bold overflow-hidden shrink-0">
          {comment.userAvatar ? (
            <img src={assetUrl(comment.userAvatar)} alt="" className="w-full h-full object-cover" />
          ) : (
            (comment.username?.[0] || '?').toUpperCase()
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Link href={`/profile/${comment.username}`} className="text-sm font-medium text-white/90 hover:text-[#f9cf00] transition-colors">
              {comment.username || '匿名'}
            </Link>
            <span className="text-xs text-[#f2f2f2]/40">{formatTime(comment.createdAt)}</span>
          </div>
          <p className="text-sm text-[#f2f2f2]/80 whitespace-pre-wrap break-words mb-2">
            {comment.content}
          </p>
          <div className="flex items-center gap-3 text-xs">
            {!isReply && (
              <button
                onClick={() => onReply(comment)}
                className="text-[#f2f2f2]/50 hover:text-[#f9cf00] transition-colors"
              >
                回复
              </button>
            )}
            {comment.mine && (
              <button
                onClick={() => onDelete(comment.id)}
                className="text-[#f2f2f2]/50 hover:text-red-400 transition-colors"
              >
                删除
              </button>
            )}
            {!comment.mine && onReport && (
              <button
                onClick={() => onReport(comment)}
                className="text-[#f2f2f2]/40 hover:text-rose-400 transition-colors inline-flex items-center gap-1"
              >
                <Flag className="w-3 h-3" />
                举报
              </button>
            )}
            {isAdmin && onAdminHide && (
              <button
                onClick={() => onAdminHide(comment.id)}
                className="text-yellow-400/70 hover:text-yellow-400 transition-colors"
              >
                隐藏
              </button>
            )}
            {isAdmin && onAdminDelete && (
              <button
                onClick={() => onAdminDelete(comment.id)}
                className="text-red-400/70 hover:text-red-400 transition-colors"
              >
                删除
              </button>
            )}
            {isAdmin && onAdminBan && (
              <button
                onClick={() => onAdminBan(comment.userId)}
                className="text-red-400/70 hover:text-red-400 transition-colors"
              >
                封禁该用户
              </button>
            )}
          </div>
        </div>
      </div>

      {comment.replies && comment.replies.length > 0 && (
        <div className="border-l border-white/5">
          {comment.replies.map((r) => (
            <CommentNode
              key={r.id}
              comment={r}
              onReply={onReply}
              onDelete={onDelete}
              onReport={onReport}
              isAdmin={isAdmin}
              onAdminHide={onAdminHide}
              onAdminDelete={onAdminDelete}
              onAdminBan={onAdminBan}
              isReply
            />
          ))}
        </div>
      )}
    </div>
  );
}