import React, { Suspense } from 'react';
import { AdminDashboard } from '@/components/AdminDashboard';

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm font-mono text-[#475569]">
          관리자 대시보드를 불러오는 중...
        </div>
      }
    >
      <AdminDashboard />
    </Suspense>
  );
}
