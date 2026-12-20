import React, { Suspense } from 'react';
import { HybridCvView } from '@/components/HybridCvView';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm font-mono text-[#475569]">
          CV 화면을 준비하는 중...
        </div>
      }
    >
      <HybridCvView />
    </Suspense>
  );
}
