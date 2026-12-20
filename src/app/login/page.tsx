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
      router.replace('/?edit=1');
    }
  }, [authReady, isOwner, router]);

  const handleSignIn = async () => {
    clearAuthError();
    setSigningIn(true);
    try {
      const ok = await signInWithGoogle();
      if (ok) {
        router.push('/?edit=1');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen hero-blueprint flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-[12px] border border-[var(--border-color)] shadow-lg p-7">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#0D9488]" />
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              편집자 · 관리자 로그인
            </h1>
          </div>
          <span className="font-mono text-[11px] font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#0D9488]/30 px-2.5 py-0.5 rounded-full">
            OWNER ONLY
          </span>
        </div>

        <p className="mt-4 text-sm text-[var(--text-secondary)] leading-relaxed">
          지정된 단일 관리자 계정(
          <code className="font-mono text-xs bg-[var(--bg-pill)] px-1.5 py-0.5 rounded text-[var(--accent-text)]">
            {ADMIN_EMAIL}
          </code>
          )으로 로그인하면 메인 CV 화면에서 바로 인라인 편집, 사진 첨부, 디자인 설정 및 사내 고과 모드를 사용할 수 있습니다.
        </p>

        {authError && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-red-50 border border-red-300 text-xs text-red-900 leading-relaxed"
          >
            {authError}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={signingIn || !authReady}
            onClick={handleSignIn}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-bold bg-[#2B514E] text-white hover:opacity-95 disabled:opacity-50 transition-opacity cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-teal-300" />
            {signingIn ? 'Google 계정 확인 중...' : 'Sign in with Google'}
          </button>

          {(isEmbedded || popupBlocked) && (
            <a
              href={standaloneHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-bold bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent)]/40 hover:opacity-90"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Browser to Sign In
            </a>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-[var(--border-color)] flex items-center justify-between text-xs text-[var(--text-muted)]">
          <Link
            href="/"
            className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] font-medium"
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
