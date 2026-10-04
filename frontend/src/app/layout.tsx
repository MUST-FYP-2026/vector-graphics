import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { AttractorBackground } from '@/components/background/attractor-background';
import { BackgroundSettings } from '@/components/background/background-settings';

export const metadata: Metadata = {
  title: 'Vector Graphics',
  description: '图片转 SVG 工具',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <AttractorBackground />
        <Providers>{children}</Providers>
        <BackgroundSettings />
      </body>
    </html>
  );
}