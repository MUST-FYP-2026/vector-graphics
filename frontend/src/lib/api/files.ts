import { request } from './client';
import type { FileItem } from '@/types/api';

export function getMyFiles() {
  return request<FileItem[]>('/api/files/my');
}

export function deleteFile(id: number) {
  return request<void>(`/api/files/${id}`, { method: 'DELETE' });
}

export function batchDeleteFiles(ids: number[]) {
  return request<void>('/api/files/batch-delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}


export function saveSvg(name: string, svgContent: string) {
  return request<FileItem>('/api/files/save-svg', {
    method: 'POST',
    body: JSON.stringify({ name, svgContent }),
  });
}


export function savePng(name: string, pngBlob: Blob, width: number, height: number) {
  const form = new FormData();
  form.append('file', pngBlob, 'export.png');
  form.append('name', name);
  form.append('width', String(width));
  form.append('height', String(height));
  return request<FileItem>('/api/files/save-png', {
    method: 'POST',
    body: form,
  });
}


export function commitFile(id: number, name?: string) {
  return request<FileItem>(`/api/files/${id}/commit`, {
    method: 'POST',
    body: JSON.stringify({ name: name || null }),
  });
}

export function batchCommitFiles(ids: number[]) {
  return request<FileItem[]>('/api/files/batch-commit', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}


export function renameFile(id: number, name: string) {
  return request<FileItem>(`/api/files/${id}/rename`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}
