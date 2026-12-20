'use client';

import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { ProjectPhoto } from '@/types/cv';

interface PhotoLightboxProps {
  photos: ProjectPhoto[];
  index: number;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}

export function PhotoLightbox({
  photos,
  index,
  onChangeIndex,
  onClose,
}: PhotoLightboxProps) {
  const current = photos[index];

  useEffect(() => {
    if (!current) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        onChangeIndex((index - 1 + photos.length) % photos.length);
      }
      if (e.key === 'ArrowRight' && photos.length > 1) {
        onChangeIndex((index + 1) % photos.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [current, index, photos.length, onChangeIndex, onClose]);

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="닫기"
        className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>

      {photos.length > 1 && (
        <>
          <button
            type="button"
            aria-label="이전 사진"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((index - 1 + photos.length) % photos.length);
            }}
            className="absolute left-4 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            aria-label="다음 사진"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((index + 1) % photos.length);
            }}
            className="absolute right-4 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      <div
        className="max-w-5xl max-h-[88vh] flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={current.data_url}
          alt={current.caption || '프로젝트 첨부 사진'}
          className="max-w-full max-h-[78vh] object-contain rounded-lg shadow-2xl bg-white"
        />
        <div className="mt-3 flex items-center gap-3 text-sm text-white/90">
          {current.caption && <span>{current.caption}</span>}
          {photos.length > 1 && (
            <span className="font-mono text-xs text-white/60">
              {index + 1} / {photos.length}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
