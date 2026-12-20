import React, { Suspense } from 'react';
import { HybridCvView } from '@/components/HybridCvView';
import { CvSheetSkeleton } from '@/components/CvPrimitives';

export default function HomePage() {
  return (
    <Suspense fallback={<CvSheetSkeleton />}>
      <HybridCvView />
    </Suspense>
  );
}
