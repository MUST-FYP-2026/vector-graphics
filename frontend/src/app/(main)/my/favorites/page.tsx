'use client';

import { Header } from '@/components/layout/header';
import { FavoriteFoldersPanel } from '@/components/favorite-folders-panel';

export default function MyFavoritesPage() {
  return (
    <>
      <Header />
      <main className="min-h-screen py-10 px-6 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />
        <div className="relative max-w-7xl mx-auto">
          <FavoriteFoldersPanel />
        </div>
      </main>
    </>
  );
}