'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, isOwnerUser } from '@/lib/firebase';
import { ADMIN_EMAIL } from '@/types/cv';

interface AuthContextValue {
  user: User | null;
  isOwner: boolean;
  authReady: boolean;
  authError: string | null;
  popupBlocked: boolean;
  isEmbedded: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signOutOwner: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [isEmbedded, setIsEmbedded] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsEmbedded(window.self !== window.top);
    }

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && !isOwnerUser(nextUser)) {
        setAuthError(
          `승인되지 않은 계정(${nextUser.email || '알 수 없음'})입니다. 단일 관리자 계정(${ADMIN_EMAIL})으로만 로그인할 수 있습니다.`
        );
        await signOut(auth);
        setUser(null);
      } else {
        setUser(nextUser);
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  // Global keyboard shortcut: Cmd+Shift+L (Mac) / Ctrl+Shift+L (Win/Linux) -> /login
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        router.push('/login');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setPopupBlocked(false);

    if (typeof window !== 'undefined') {
      const standaloneUrl = new URL(window.location.href);
      if (standaloneUrl.hostname === '127.0.0.1') {
        standaloneUrl.hostname = 'localhost';
        window.location.replace(standaloneUrl.toString());
        return false;
      }
    }

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      if (!isOwnerUser(cred.user)) {
        setAuthError(
          `승인되지 않은 계정(${cred.user.email || '알 수 없음'})입니다. 단일 관리자(${ADMIN_EMAIL})만 접근할 수 있습니다.`
        );
        await signOut(auth);
        return false;
      }
      return true;
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setPopupBlocked(true);
        setAuthError(
          code === 'auth/unauthorized-domain'
            ? '현재 도메인에서 인증 팝업이 차단되었습니다. 새 브라우저 탭에서 열어 로그인해 주세요.'
            : '로그인 팝업이 닫혔거나 차단되었습니다. 팝업 차단을 해제하거나 새 탭에서 열어 시도해 주세요.'
        );
      } else {
        setAuthError(
          err instanceof Error ? err.message : '로그인 중 오류가 발생했습니다.'
        );
      }
      return false;
    }
  }, []);

  const signOutOwner = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setPopupBlocked(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isOwner: isOwnerUser(user),
        authReady,
        authError,
        popupBlocked,
        isEmbedded,
        signInWithGoogle,
        signOutOwner,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
