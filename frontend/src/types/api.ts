export interface User {
  id: number;
  email: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  role: string;
  status: string;
  createdAt: string | null;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface FileItem {
  id: number;
  name: string;
  originalUrl: string;
  svgUrl: string | null;
  thumbnailUrl: string | null;
  format: string;
  source: string;
  size: number;
  width: number | null;
  height: number | null;
  createdAt: string;
}

export interface UpscaleResponse {
  conversionId?: number;
  fileId: number;
  status: string;
  originalUrl: string | null;
  resultUrl: string | null;
  width: number | null;
  height: number | null;
  message: string;
  fileSize?: number;
  processTimeMs?: number;
}

export interface ConvertResponse {
  conversionId: number;
  fileId: number;
  status: string;
  svgUrl: string | null;
  originalUrl: string | null;
  width: number | null;
  height: number | null;
  message: string;
  fileSize?: number;
  processTimeMs?: number;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  fileSize?: number;
  data: T;
}

// ==================== 社区模块 ====================

/** 分页响应（与后端 PageResponse<T> 对应） */
export interface PageResponse<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

/** 标签 */
export interface PostTag {
  id: number;
  name: string;
  slug: string;
  usageCount: number;
}

/** 作品列表项 */
export interface PostItem {
  id: number;
  title: string;
  status?: string;
  coverUrl: string | null;
  userId: number;
  username: string | null;
  userAvatar: string | null;
  likeCount: number;
  favoriteCount: number;
  commentCount: number;
  viewCount: number;
  downloadCount: number;
  /** 平均评分（无人评分为 null） */
  ratingAvg?: number | null;
  createdAt: string;
  tags: PostTag[];
  /** 二次创作来源 ID */
  forkFromPostId?: number;
}

/** 作品中的单个文件（快照） */
export interface PostFileItem {
  id: number;
  name: string;
  url: string;
  thumbnailUrl?: string | null;
  format: string;
  width: number | null;
  height: number | null;
  size: number;
  source: string;
}

/** 二次创作源作品信息 */
export interface ForkPostInfo {
  id: number;
  title: string;
  coverUrl?: string;
  authorId?: number;
  authorName?: string;
}

/** 作品详情 */
export interface PostDetail {
  id: number;
  title: string;
  description: string | null;
  coverUrl: string | null;
  userId: number;
  username: string | null;
  userAvatar: string | null;
  likeCount: number;
  favoriteCount: number;
  commentCount: number;
  viewCount: number;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
  files: PostFileItem[];
  tags: PostTag[];
  liked: boolean;
  favorited: boolean;
  mine: boolean;
  forkFromPostId?: number;
  forkFromPost?: ForkPostInfo;
}

/** 发布/编辑作品请求 */
export interface PostSaveRequest {
  title: string;
  description?: string;
  fileIds: number[];
  tags?: string[];
  forkFromPostId?: number;
}
// ==================== 社区模块 ====================

/** 分页响应（与后端 PageResponse<T> 对应） */
export interface CommentItem {
  id: number;
  postId: number;
  parentId: number | null;
  content: string;
  createdAt: string;
  userId: number;
  username: string | null;
  userAvatar: string | null;
  /** 是否当前用户自己的评论 */
  mine: boolean;
  /** 子回复列表（仅顶级评论有） */
  replies: CommentItem[];
}

/** 发表评论请求 */
export interface CommentCreateRequest {
  content: string;
  parentId?: number;
}
// ==================== 搜索模块 ====================

/** 用户简要信息（搜索结果用） */
export interface UserBrief {
  id: number;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
}
/** 用户发表的评论（个人中心动态用） */
export interface UserCommentResponse {
  id: number;
  postId: number;
  content: string;
  createdAt: string;
  postTitle: string | null;
  postCover: string | null;
  commentCount: number;
}
/** 用户在社区的统计数字 */
export interface UserStats {
  postCount: number;
  likedCount: number;
  favoritedCount: number;
  commentCount: number;
  followingCount?: number;
  followerCount?: number;
}

/** 关注状态与粉丝/关注计数 */
export interface FollowStatusResponse {
  following: boolean;
  followedBy: boolean;
  followerCount: number;
  followingCount: number;
}

/** 粉丝/关注列表中的用户信息项 */
export interface FollowUserItem {
  id: number;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  role: string;
  followedAt: string;
  following: boolean;
  followedBy: boolean;
}
// ==================== 收藏夹 ====================

/** 收藏夹 */
export interface FavoriteFolder {
  id: number;
  name: string;
  description: string | null;
  isPublic: boolean;
  itemCount: number;
  createdAt: string;
}

/** 创建/编辑收藏夹请求 */
export interface FavoriteFolderRequest {
  name: string;
  description?: string;
  isPublic?: boolean;
}
// ==================== 评分系统 ====================

/** 单条评分 */
export interface Rating {
  id: number;
  postId: number;
  userId: number;
  score: number;
  recommend: string;
  content: string | null;
  createdAt: string;
  updatedAt: string | null;
  username: string | null;
  userAvatar: string | null;
  mine: boolean;
}

/** 评分统计 */
export interface RatingStats {
  averageScore: number;
  totalCount: number;
  commentCount: number;
  distribution: Record<string, number>;
  myRating: Rating | null;
  recommendStats: Record<string, number>;
}
// ==================== 站点配置 ====================

/** 公告 */
export interface Announcement {
  heroBgColor?: string | null;
  heroBgImageUrl?: string | null;
  heroBgOpacity?: number | null;
  title: string;
  content: string;
  bgColor: string;
  textColor: string;
  bgImageUrl: string | null;
  bgOpacity: number | null;
}
// ==================== 管理员 ====================

/** 管理员视角的评论 */
export interface AdminComment {
  id: number;
  postId: number;
  userId: number;
  parentId: number | null;
  content: string;
  status: string;
  createdAt: string;
  username: string | null;
  userAvatar: string | null;
  postTitle: string | null;
}

/** 举报请求 */
export interface ReportCreateRequest {
  targetType: 'POST' | 'COMMENT';
  targetId: number;
  reason: string;
}

/** 管理员视角的举报项 */
export interface AdminReport {
  id: number;
  reporterId: number;
  reporterName: string | null;
  reporterAvatar: string | null;
  targetType: 'POST' | 'COMMENT';
  targetId: number;
  targetPostId: number | null;
  targetTitle: string | null;
  targetCoverUrl: string | null;
  targetStatus: string | null;
  targetAuthorId: number | null;
  targetAuthorName: string | null;
  reason: string;
  status: 'pending' | 'resolved' | 'rejected';
  createdAt: string;
}

/** 敏感词库条目 */
export interface SensitiveWordItem {
  id: number;
  word: string;
  category: 'abuse' | 'ad' | 'porn' | 'contraband' | 'other' | string;
  strategy: 'REJECT' | 'REPLACE';
  enabled: number;
  createdAt: string;
}

/** 敏感词在线检测结果 */
export interface SensitiveCheckResult {
  passed: boolean;
  originalText: string;
  cleanedText: string;
  hitRejectWords: string[];
  hitReplaceWords: string[];
}

/** 管理员操作审计日志条目 */
export interface AdminAuditLogItem {
  id: number;
  adminId: number;
  adminUsername: string;
  adminAvatar: string | null;
  module: 'USER' | 'POST' | 'COMMENT' | 'REPORT' | 'SENSITIVE' | 'TAG' | 'ANNOUNCEMENT' | 'SYSTEM' | string;
  action: string;
  targetType: string | null;
  targetId: number | null;
  targetLabel: string | null;
  detail: string | null;
  ipAddress: string | null;
  createdAt: string;
}

/** 管理员操作审计日志统计概览 */
export interface AdminAuditStats {
  totalCount: number;
  todayCount: number;
  highRiskCount: number;
  moduleCounts: Record<string, number>;
}
// ==================== 统计 ====================
export interface DailyCount {
  date: string;
  count: number;
}
export interface TopCreator {
  id: number;
  username: string;
  avatarUrl: string | null;
  postCount: number;
}

export interface StatsOverview {
  totalUsers: number;
  totalPosts: number;
  totalConversions: number;
  totalFiles: number;
  totalComments: number;
  totalRatings: number;
  totalFavorites: number;
  totalLikes: number;

  todayUsers: number;
  todayPosts: number;
  todayConversions: number;
  todayComments: number;

  activeUsers7d: number;

  last7Days: DailyCount[];
  last7DaysUsers: DailyCount[];
  last7DaysConversions: DailyCount[];
  last7DaysConvert?: DailyCount[];
  last7DaysUpscale?: DailyCount[];
  last7DaysCanvasPng?: DailyCount[];
  lastMonthsCanvasPng?: DailyCount[];
  lastMonthsConvert?: DailyCount[];
  lastMonthsUpscale?: DailyCount[];

  postSourceDist: Record<string, number>;
  topCreators: TopCreator[];
}
