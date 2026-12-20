import type { Metadata } from 'next';
import { AuthProvider } from '@/components/AuthProvider';
import './globals.css';

export const metadata: Metadata = {
  title: '엔지니어 경력기술서 · 분기 타임라인 CV',
  description:
    '좌측 고정 스펙 요약 사이드바와 우측 분기별 프로젝트 타임라인을 결합한 엔지니어 경력기술서 및 성과 아카이브.',
  openGraph: {
    title: '엔지니어 경력기술서 · 분기 타임라인 CV',
    description:
      '분기별 핵심 프로젝트, 기술 매트릭스, 논문·특허, 자격·어학 및 기술 블로그 아카이브.',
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
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@500;700&family=Noto+Sans+KR:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
