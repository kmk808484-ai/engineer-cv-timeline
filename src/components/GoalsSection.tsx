'use client';

import React, { useState } from 'react';
import {
  Edit3,
  Plus,
  Sparkles,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import { formatQuarterDisplay } from '@/lib/cv-utils';
import {
  GOAL_CATEGORY_LABELS,
  GOAL_STATUS_LABELS,
  type Goal,
  type GoalCategory,
  type GoalStatus,
} from '@/types/cv';

interface GoalsSectionProps {
  goals: Goal[];
  isOwner: boolean;
  editorMode: boolean;
  onSaveGoal: (input: Omit<Goal, 'id' | 'updated_at'> & { id?: string }) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
  onPromoteGoal: (goal: Goal) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function GoalsSection({
  goals,
  isOwner,
  editorMode,
  onSaveGoal,
  onDeleteGoal,
  onPromoteGoal,
  onNotify,
}: GoalsSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [category, setCategory] = useState<GoalCategory>('patent');
  const [title, setTitle] = useState('');
  const [targetQuarter, setTargetQuarter] = useState('2027-Q1');
  const [status, setStatus] = useState<GoalStatus>('planned');
  const [note, setNote] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [promotedRefId, setPromotedRefId] = useState('');
  const [promotedCol, setPromotedCol] = useState('');
  const [saving, setSaving] = useState(false);
  const [promotingId, setPromotingId] = useState<string | null>(null);

  const activeGoals = goals.filter((g) => (editorMode ? true : g.status !== 'achieved'));

  // Rule: hide empty section on public view (no redundant empty box)
  if (!editorMode && activeGoals.length === 0) {
    return null;
  }

  const openAdd = () => {
    setEditingId('');
    setCategory('patent');
    setTitle('');
    setTargetQuarter('2027-Q1');
    setStatus('planned');
    setNote('');
    setIsPublic(true);
    setPromotedRefId('');
    setPromotedCol('');
    setModalOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditingId(g.id);
    setCategory(g.category);
    setTitle(g.title);
    setTargetQuarter(g.target_quarter);
    setStatus(g.status);
    setNote(g.note || '');
    setIsPublic(g.is_public);
    setPromotedRefId(g.promoted_ref_id || '');
    setPromotedCol(g.promoted_collection || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normQ = targetQuarter.trim().replace(/\s+/, '-').toUpperCase();
    if (!title.trim() || !/^\d{4}-Q[1-4]$/.test(normQ)) {
      onNotify('목표 제목과 목표 분기(예: 2027-Q1)를 올바르게 입력해 주세요.', true);
      return;
    }
    setSaving(true);
    try {
      await onSaveGoal({
        id: editingId || undefined,
        category,
        title: title.trim(),
        target_quarter: normQ,
        status,
        note: note.trim(),
        is_public: isPublic,
        promoted_ref_id: promotedRefId,
        promoted_collection: promotedCol,
      });
      setModalOpen(false);
      onNotify('예정 목표를 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '목표 저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const handlePromote = async (g: Goal) => {
    setPromotingId(g.id);
    try {
      await onPromoteGoal(g);
    } finally {
      setPromotingId(null);
    }
  };

  return (
    <section id="section-goals" className="relative scroll-mt-24">
      {/* Hollow blue circle on timeline axis */}
      <span
        aria-hidden="true"
        className="absolute -left-[33px] sm:-left-[41px] top-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#2563EB]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <h2 className="heading-scaled-md font-bold text-[var(--text-primary)]">
            Next · 예정 목표 로드맵
          </h2>
          <span className="px-2 py-0.5 rounded-full mono-scaled font-medium bg-[var(--bg-pill)] text-[var(--accent-text)] tabular-nums">
            {activeGoals.length}
          </span>
        </div>

        {isOwner && editorMode && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-[var(--accent)] text-white hover:bg-[var(--accent-text)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            목표 추가
          </button>
        )}
      </div>

      {/* Standard clean white card (rounded-[10px]), NO purple dashed border */}
      {activeGoals.length === 0 ? (
        <div className="bg-white border border-[var(--border-color)] rounded-[10px] p-5 text-xs text-[var(--text-muted)]">
          등록된 예정 목표가 없습니다. 우측 상단 <strong>+ 목표 추가</strong>를 눌러 로드맵을 등록해 보세요.
        </div>
      ) : (
        <div className="space-y-2.5">
          {activeGoals.map((goal) => (
            <article
              key={goal.id}
              className="bg-white border border-[var(--border-color)] hover:bg-[var(--bg-surface-hover)] rounded-[10px] px-4 py-3.5 transition-colors"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span className="mono-scaled font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      {formatQuarterDisplay(goal.target_quarter)}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--bg-pill)] text-[var(--text-secondary)]">
                      {GOAL_CATEGORY_LABELS[goal.category]}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                        goal.status === 'in_progress'
                          ? 'bg-[#F0FDFA] text-[#0F766E]'
                          : goal.status === 'achieved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-[var(--text-muted)]'
                      }`}
                    >
                      {GOAL_STATUS_LABELS[goal.status]}
                    </span>
                    {!goal.is_public && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        비공개
                      </span>
                    )}
                    {goal.promoted_ref_id && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-50 text-[#0F766E]">
                        아카이브 이관 완료
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-[var(--text-primary)] leading-snug">
                    {goal.title}
                  </p>
                  {goal.note && (
                    <p className="mt-1 text-xs text-[var(--text-muted)] leading-relaxed">
                      {goal.note}
                    </p>
                  )}
                </div>

                {isOwner && editorMode && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!goal.promoted_ref_id && (
                      <button
                        type="button"
                        disabled={promotingId === goal.id}
                        onClick={() => handlePromote(goal)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-[#0D9488] text-white hover:bg-[#0F766E] disabled:opacity-50 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        {promotingId === goal.id ? '이관 중...' : '달성 · 아카이브 이관'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(goal)}
                      className="p-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--accent)] cursor-pointer"
                      title="수정"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm('이 예정 목표를 삭제할까요?')) return;
                        await onDeleteGoal(goal.id);
                      }}
                      className="p-1.5 rounded-md border border-[var(--border-color)] text-red-600 hover:border-red-400 cursor-pointer"
                      title="삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Goal Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-white rounded-[12px] border border-[var(--border-color)] p-5 space-y-3.5 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-color)]">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {editingId ? '예정 목표 수정' : '새 예정 목표 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                  카테고리
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GoalCategory)}
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 bg-white text-sm"
                >
                  {Object.entries(GOAL_CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                  목표 분기 *
                </label>
                <input
                  required
                  value={targetQuarter}
                  onChange={(e) => setTargetQuarter(e.target.value)}
                  placeholder="2027-Q1"
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                목표 제목 *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 데이터센터 2-Phase 액침냉각 열교환 모듈 특허 출원"
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                진행 상태
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as GoalStatus)}
                className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 bg-white text-sm"
              >
                {Object.entries(GOAL_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                세부 메모 (선택)
              </label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="예: CFD 열해석 검증 완료 · 직무발명 명세서 작성 중"
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              공개 타임라인에 표시
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3.5 py-2 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] font-medium cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-md bg-[var(--accent)] text-white font-bold cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
