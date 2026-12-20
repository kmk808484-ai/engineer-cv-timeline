'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ADMIN_EMAIL } from '@/types/cv';

export default function LoginPage() {
  const router = useRouter();
  const {
    isOwner,
    authReady,
    authError,
    popupBlocked,
    isEmbedded,
    signInWithGoogle,
    clearAuthError,
  } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [standaloneHref, setStandaloneHref] = useState('/login');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const u = new URL(window.location.href);
      if (u.hostname === '127.0.0.1') {
        u.hostname = 'localhost';
      }
      setStandaloneHref(u.toString());
    }
  }, []);

  useEffect(() => {
    if (authReady && isOwner) {
      router.replace('/admin');
    }
  }, [authReady, isOwner, router]);

  const handleSignIn = async () => {
    clearAuthError();
    setSigningIn(true);
    try {
      const ok = await signInWithGoogle();
      if (ok) {
        router.push('/admin');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-[#0F172A] p-7">
        <div className="flex items-center justify-between pb-4 border-b border-[#CBD5E1]">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#0D9488]" />
            <h1 className="text-lg font-bold text-[#0F172A]">관리자 인증</h1>
          </div>
          <span className="font-mono text-[11px] text-[#0F6B63] bg-[#F0FDFA] border border-[#0D9488]/40 px-2 py-0.5">
            SINGLE OWNER
          </span>
        </div>

        <p className="mt-4 text-sm text-[#334155] leading-relaxed">
          지정된 단일 관리자 Google 계정(<code className="font-mono text-xs bg-[#F1F5F9] px-1.5 py-0.5 text-[#3730A3]">{ADMIN_EMAIL}</code>)으로 로그인하면 고과 모드(비공개 KPI), 관리자 대시보드 및 기간별 고과 리포트 내보내기 기능이 활성화됩니다.
        </p>

        {authError && (
          <div
            role="alert"
            className="mt-4 p-3 bg-red-50 border border-red-300 text-xs text-red-900 leading-relaxed"
          >
            {authError}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={signingIn || !authReady}
            onClick={handleSignIn}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
            {signingIn ? 'Google 계정 확인 중...' : 'Sign in with Google'}
          </button>

          {(isEmbedded || popupBlocked) && (
            <a
              href={standaloneHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold bg-[#EEF2FF] text-[#3730A3] border border-[#4F46E5] hover:bg-[#E0E7FF] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Browser to Sign In
            </a>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-[#CBD5E1] flex items-center justify-between text-xs text-[#475569]">
          <Link
            href="/"
            className="inline-flex items-center gap-1 hover:text-[#0F172A] font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            공개 CV로 돌아가기
          </Link>
          <span className="font-mono text-[11px]">단축키: ⌘⇧L</span>
        </div>
      </div>
    </div>
  );
}
