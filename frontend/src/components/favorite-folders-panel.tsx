'use client';

import { confirm } from '@/lib/confirm-store';

import { toast } from '@/lib/toast-store';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/stores/auth-store';
import { assetUrl } from '@/lib/api/client';
import {
  listFavoriteFolders,
  createFavoriteFolder,
  updateFavoriteFolder,
  deleteFavoriteFolder,
  listFavoritedInFolder,
  listAllFavorited,
} from '@/lib/api/community';
import type { FavoriteFolder, PostItem } from '@/types/api';
import {
  Loader2, Folder, Star, Heart, Plus, Pencil, Trash2,
  ImageOff, Eye, Lock, Globe, X, Check, ChevronLeft,
} from 'lucide-react';

export function FavoriteFoldersPanel() {
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);

  const [folders, setFolders] = useState<FavoriteFolder[]>([]);
  const [loading, setLoading] = useState(true);

  // null = 展示收藏夹列表；number = 展示某夹作品；'all' = 全部作品
  const [activeFolderId, setActiveFolderId] = useState<number | null | 'all' | 'list'>('list');

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [allCount, setAllCount] = useState(0);

  // 编辑弹窗
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FavoriteFolder | null>(null);
  const [folderName, setFolderName] = useState('');
  const [folderDesc, setFolderDesc] = useState('');
  const [folderPublic, setFolderPublic] = useState(false);

  const loadFolders = useCallback(async () => {
    if (!user) return;
    try {
      const list = await listFavoriteFolders();
      setFolders(list);
    } catch {}
  }, [user]);

  useEffect(() => {
    if (!hydrated || !user) return;
    setLoading(true);
    loadFolders().finally(() => setLoading(false));
  }, [hydrated, user, loadFolders]);

  // 加载全部收藏数量
  useEffect(() => {
    if (!user) return;
    listAllFavorited(user.id).then((r) => setAllCount(r.total)).catch(() => {});
  }, [user]);

  // 加载选中夹的作品
  useEffect(() => {
    if (!user || activeFolderId === 'list') {
      setPosts([]);
      return;
    }
    let cancelled = false;
    setPostsLoading(true);

    const promise = activeFolderId === 'all'
      ? listAllFavorited(user.id)
      : listFavoritedInFolder(user.id, activeFolderId);

    promise
      .then((r) => { if (!cancelled) setPosts(r.items); })
      .catch(() => { if (!cancelled) setPosts([]); })
      .finally(() => { if (!cancelled) setPostsLoading(false); });

    return () => { cancelled = true; };
  }, [user, activeFolderId]);

  const openCreateModal = () => {
    setEditingFolder(null);
    setFolderName('');
    setFolderDesc('');
    setFolderPublic(false);
    setShowFolderModal(true);
  };

  const openEditModal = (folder: FavoriteFolder) => {
    setEditingFolder(folder);
    setFolderName(folder.name);
    setFolderDesc(folder.description || '');
    setFolderPublic(folder.isPublic);
    setShowFolderModal(true);
  };

  const handleSaveFolder = async () => {
    if (!folderName.trim()) return;
    try {
      if (editingFolder) {
        await updateFavoriteFolder(editingFolder.id, {
          name: folderName.trim(),
          description: folderDesc.trim() || undefined,
          isPublic: folderPublic,
        });
      } else {
        await createFavoriteFolder({
          name: folderName.trim(),
          description: folderDesc.trim() || undefined,
          isPublic: folderPublic,
        });
      }
      setShowFolderModal(false);
      await loadFolders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    }
  };

  const handleDeleteFolder = async (folder: FavoriteFolder) => {
    const ok = await confirm({
      title: '删除收藏夹',
      message: `确认删除收藏夹「${folder.name}」？`,
      hint: '夹内作品会移到默认收藏夹',
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await deleteFavoriteFolder(folder.id);
      await loadFolders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  if (!hydrated || !user) {
    return (
      <div className="flex items-center justify-center py-20 text-white/40">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> 加载中...
      </div>
    );
  }

  // ==================== 收藏夹列表视图 ====================
  if (activeFolderId === 'list') {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold mb-1">我的收藏夹</h2>
            <p className="text-xs text-white/40">共 {folders.length} 个收藏夹 · {allCount} 个收藏</p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#e6bf00] transition-colors"
          >
            <Plus className="w-4 h-4" /> 新建收藏夹
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 全部收藏 */}
          <button
            onClick={() => setActiveFolderId('all')}
            className="glass-card p-5 text-left hover:border-[#f9cf00]/40 transition-all group"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-[#f9cf00]/15 flex items-center justify-center">
                <Star className="w-6 h-6 text-[#f9cf00]" />
              </div>
            </div>
            <h3 className="font-medium mb-1 group-hover:text-[#f9cf00] transition-colors">全部收藏</h3>
            <p className="text-xs text-white/40">{allCount} 个作品</p>
          </button>

          {/* 默认收藏夹 */}
          <button
            onClick={() => setActiveFolderId(null)}
            className="glass-card p-5 text-left hover:border-[#f9cf00]/40 transition-all group"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center">
                <Heart className="w-6 h-6 text-red-400" />
              </div>
            </div>
            <h3 className="font-medium mb-1 group-hover:text-[#f9cf00] transition-colors">默认收藏夹</h3>
            <p className="text-xs text-white/40">未分类的收藏</p>
          </button>

          {/* 用户收藏夹 */}
          {folders.map((f) => (
            <div
              key={f.id}
              className="glass-card p-5 text-left hover:border-[#f9cf00]/40 transition-all group relative"
            >
              <button onClick={() => setActiveFolderId(f.id)} className="w-full text-left">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center">
                    {f.isPublic ? <Globe className="w-6 h-6 text-blue-400" /> : <Lock className="w-6 h-6 text-white/60" />}
                  </div>
                </div>
                <h3 className="font-medium mb-1 group-hover:text-[#f9cf00] transition-colors truncate">
                  {f.name}
                </h3>
                <p className="text-xs text-white/40">{f.itemCount} 个作品 · {f.isPublic ? '公开' : '私密'}</p>
              </button>

              {/* 编辑/删除按钮 */}
              <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={(e) => { e.stopPropagation(); openEditModal(f); }}
                  className="p-1.5 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors"
                  title="编辑"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteFolder(f); }}
                  className="p-1.5 rounded hover:bg-red-500/20 text-white/50 hover:text-red-400 transition-colors"
                  title="删除"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {showFolderModal && (
          <FolderModal
            editing={editingFolder}
            name={folderName}
            desc={folderDesc}
            isPublic={folderPublic}
            onChangeName={setFolderName}
            onChangeDesc={setFolderDesc}
            onChangePublic={setFolderPublic}
            onSave={handleSaveFolder}
            onClose={() => setShowFolderModal(false)}
          />
        )}
      </>
    );
  }

  // ==================== 作品列表视图 ====================
  const currentFolderName =
    activeFolderId === 'all'
      ? '全部收藏'
      : activeFolderId === null
        ? '默认收藏夹'
        : folders.find((f) => f.id === activeFolderId)?.name || '收藏夹';

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => setActiveFolderId('list')}
          className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div>
          <h2 className="text-xl font-bold">{currentFolderName}</h2>
          <p className="text-xs text-white/40">{posts.length} 个作品</p>
        </div>
      </div>

      {postsLoading ? (
        <div className="text-center py-20 text-white/40">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> 加载中...
        </div>
      ) : posts.length === 0 ? (
        <div className="glass-card p-16 text-center">
          <ImageOff className="w-12 h-12 mx-auto mb-4 text-white/20" />
          <p className="text-sm text-white/50">此收藏夹暂无作品</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {posts.map((p) => (
            <Link
              key={p.id}
              href={`/community/post/${p.id}`}
              className="group glass-card overflow-hidden hover:border-[#f9cf00]/40 transition-all"
            >
              <div className="aspect-square bg-white/5 overflow-hidden">
                {p.coverUrl ? (
                  <img
                    src={assetUrl(p.coverUrl)}
                    alt={p.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/20">
                    <ImageOff className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="p-3">
                <p className="text-sm font-medium truncate mb-1.5 group-hover:text-[#f9cf00] transition-colors">
                  {p.title}
                </p>
                <div className="flex items-center gap-2 text-xs text-white/50">
                  <span className="flex items-center gap-1"><Heart className="w-3 h-3" /> {p.likeCount}</span>
                  <span className="flex items-center gap-1"><Eye className="w-3 h-3" /> {p.viewCount}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// ==================== 收藏夹编辑弹窗 ====================

function FolderModal({
  editing, name, desc, isPublic,
  onChangeName, onChangeDesc, onChangePublic, onSave, onClose,
}: {
  editing: FavoriteFolder | null;
  name: string;
  desc: string;
  isPublic: boolean;
  onChangeName: (v: string) => void;
  onChangeDesc: (v: string) => void;
  onChangePublic: (v: boolean) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#15161a] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h3 className="font-medium">{editing ? '编辑收藏夹' : '新建收藏夹'}</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs text-white/60 mb-2">名称 *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => onChangeName(e.target.value.slice(0, 64))}
              placeholder="例如：插画灵感"
              autoFocus
              className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs text-white/60 mb-2">描述</label>
            <textarea
              value={desc}
              onChange={(e) => onChangeDesc(e.target.value.slice(0, 512))}
              placeholder="可选"
              rows={3}
              className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors resize-none"
            />
          </div>

          <button
            type="button"
            onClick={() => onChangePublic(!isPublic)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
          >
            <span className="flex items-center gap-2 text-sm">
              {isPublic ? <Globe className="w-4 h-4 text-[#f9cf00]" /> : <Lock className="w-4 h-4 text-white/50" />}
              {isPublic ? '公开收藏夹' : '私密收藏夹'}
            </span>
            <span className={`w-10 h-5 rounded-full transition-colors relative ${isPublic ? 'bg-[#f9cf00]' : 'bg-white/20'}`}>
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${isPublic ? 'left-5' : 'left-0.5'}`} />
            </span>
          </button>
        </div>

        <div className="border-t border-white/5 px-5 py-4 flex justify-end gap-2">
          <button onClick={onClose} className="btn-secondary">取消</button>
          <button
            onClick={onSave}
            disabled={!name.trim()}
            className="btn-primary disabled:opacity-40"
          >
            <Check className="w-4 h-4" /> 保存
          </button>
        </div>
      </div>
    </div>
  );
}