'use client';

import { toast } from '@/lib/toast-store';

import { useEffect, useState } from 'react';
import { listAllTags } from '@/lib/api/community';
import { adminAddPostTag, adminRemovePostTag } from '@/lib/api/admin';
import { useAuthStore } from '@/stores/auth-store';
import type { PostTag } from '@/types/api';
import { X, Loader2, Plus, Check } from 'lucide-react';

interface Props {
  postId: number;
  currentTags: PostTag[];
  onClose: () => void;
  onUpdated: () => void;
}

export function TagEditorModal({ postId, currentTags, onClose, onUpdated }: Props) {
  const [allTags, setAllTags] = useState<PostTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [customName, setCustomName] = useState('');
  const [busy, setBusy] = useState(false);

  const currentUser = useAuthStore((s) => s.user);
  const isAdmin = currentUser?.role === 'admin';
  const MAX_TAGS = 5;

  const currentIds = new Set(currentTags.map((t) => t.id));

  const reload = () => {
    setLoading(true);
    listAllTags()
      .then(setAllTags)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
  }, []);

  const handleToggle = async (tag: PostTag) => {
    if (busy) return;
    setBusy(true);
    try {
      if (currentIds.has(tag.id)) {
        await adminRemovePostTag(postId, tag.id);
      } else {
        if (!isAdmin && currentTags.length >= MAX_TAGS) {
          toast.info(`最多添加 ${MAX_TAGS} 个标签`);
          setBusy(false);
          return;
        }
        await adminAddPostTag(postId, { tagId: tag.id });
      }
      onUpdated();
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCustom = async () => {
    const n = customName.trim();
    if (!n) return;
    if (!isAdmin && currentTags.length >= MAX_TAGS) {
      toast.info(`最多添加 ${MAX_TAGS} 个标签`);
      return;
    }
    setBusy(true);
    try {
      await adminAddPostTag(postId, { name: n });
      setCustomName('');
      onUpdated();
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '添加失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#15161a] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h3 className="font-medium">编辑作品标签</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[60vh] overflow-y-auto space-y-5">
          {/* 当前已选 */}
          <div>
            <label className="block text-xs text-white/60 mb-2">
              当前标签（点标签移除）
            </label>
            <div className="flex flex-wrap gap-2">
              {currentTags.length === 0 ? (
                <span className="text-xs text-white/30 italic">暂无标签</span>
              ) : (
                currentTags.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleToggle(t)}
                    disabled={busy}
                    className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#f9cf00] text-black text-xs font-medium hover:bg-red-400 transition-colors"
                  >
                    #{t.name}
                    <X className="w-3 h-3" />
                  </button>
                ))
              )}
            </div>
          </div>

          {/* 已有标签选择 */}
          <div>
            <label className="block text-xs text-white/60 mb-2">
              从已有标签选择（点添加）
            </label>
            {loading ? (
              <div className="text-center py-6 text-white/40 text-sm">
                <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                加载中...
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-2 rounded-lg bg-white/5 border border-white/10">
                {allTags.map((t) => {
                  const added = currentIds.has(t.id);
                  return (
                    <button
                      key={t.id}
                      onClick={() => handleToggle(t)}
                      disabled={busy}
                      className={`px-3 py-1 rounded-full text-xs transition-colors ${
                        added
                          ? 'bg-[#f9cf00] text-black'
                          : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      {added && <Check className="w-3 h-3 inline mr-0.5" />}
                      #{t.name}
                      <span className="ml-1 text-[10px] opacity-60">{t.usageCount}</span>
                    </button>
                  );
                })}
                {allTags.length === 0 && (
                  <span className="text-xs text-white/30 italic">暂无已有标签</span>
                )}
              </div>
            )}
          </div>

          {/* 自定义添加 */}
          <div>
            <label className="block text-xs text-white/60 mb-2">自定义新标签</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value.slice(0, 20))}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAddCustom(); }}
                placeholder="输入新标签名，回车添加"
                className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors"
              />
              <button
                onClick={handleAddCustom}
                disabled={!customName.trim() || busy}
                className="px-4 py-2 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#e6bf00] disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-white/5 px-5 py-4 flex justify-end">
          <button onClick={onClose} className="btn-primary">完成</button>
        </div>
      </div>
    </div>
  );
}