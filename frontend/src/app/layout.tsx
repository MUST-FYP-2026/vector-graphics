import { ThemeProvider } from "@/components/theme-provider";
import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { AttractorBackground } from '@/components/background/attractor-background';
import { BackgroundSettingsLazy } from '@/components/background/background-settings-lazy';
import { ToastContainer } from '@/components/ui/toast-container';
import { ConfirmContainer } from '@/components/ui/confirm-container';

export const metadata: Metadata = {
  title: 'Vector Graphics',
  description: '图片转 SVG 工具',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>
        <AttractorBackground />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem><Providers>{children}</Providers></ThemeProvider>
        <BackgroundSettingsLazy />
        <ToastContainer />
        <ConfirmContainer />
      </body>
    </html>
  );
}