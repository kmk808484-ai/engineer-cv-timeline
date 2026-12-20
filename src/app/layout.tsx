import type { Metadata } from 'next';
import { AuthProvider } from '@/components/AuthProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'HVAC 엔지니어 경력기술서 · 분기 타임라인 CV',
  description:
    '좌측 고정 스펙 사이드바와 우측 분기별 프로젝트 타임라인을 결합한 HVAC 엔지니어 경력기술서 및 성과 아카이브.',
  openGraph: {
    title: 'HVAC 엔지니어 경력기술서 · 분기 타임라인 CV',
    description:
      '분기별 핵심 프로젝트, 열유체·BIM·제어 SW 매트릭스, 논문·특허, 자격·어학 및 기술 블로그 아카이브.',
    type: 'website',
    locale: 'ko_KR',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans+KR:wght@400;500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Nanum+Gothic:wght@400;700&family=Noto+Sans+KR:wght@400;500;600;700&family=Noto+Serif+KR:wght@400;600;700&family=Playfair+Display:wght@600;700;800&family=Space+Grotesk:wght@500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[var(--page-bg)] text-[var(--text-main)] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
