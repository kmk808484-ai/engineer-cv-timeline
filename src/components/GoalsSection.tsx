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
    <div id="section-goals" className="mt-3 pt-2.5 border-t border-dashed border-[var(--border)]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p className="text-[11.5px] font-semibold text-[var(--navy)]">
          향후 목표 로드맵 ({activeGoals.length})
        </p>

        {isOwner && editorMode && (
          <button
            type="button"
            onClick={openAdd}
            className="no-print inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[var(--navy)] text-white hover:bg-[var(--navy-dark)] cursor-pointer"
          >
            <Plus size={11} aria-hidden="true" />
            목표 추가
          </button>
        )}
      </div>

      {activeGoals.length === 0 ? (
        <p className="text-[12px] text-[var(--text-muted)]">
          등록된 예정 목표가 없습니다.
        </p>
      ) : (
        <ul className="cv-bullet-list">
          {activeGoals.map((goal) => (
            <li key={goal.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="min-w-0">
                  <strong className="font-semibold text-[var(--text-main)]">{goal.title}</strong>
                  <span className="text-[var(--text-muted)] text-[11.5px]">
                    {' '}
                    · {GOAL_CATEGORY_LABELS[goal.category]} ({GOAL_STATUS_LABELS[goal.status]})
                  </span>
                  {!goal.is_public && isOwner && editorMode && (
                    <span className="no-print ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-100 text-amber-800">
                      비공개
                    </span>
                  )}
                  {goal.promoted_ref_id && isOwner && editorMode && (
                    <span className="no-print ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--cream)] text-[var(--navy)]">
                      이관 완료
                    </span>
                  )}
                </span>
                <span className="text-[11.5px] font-medium text-[var(--text-muted)] tabular-nums shrink-0">
                  {formatQuarterDisplay(goal.target_quarter)}
                </span>
              </div>
              {goal.note && (
                <p className="text-[11.8px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
                  {goal.note}
                </p>
              )}
              {isOwner && editorMode && (
                <div className="no-print mt-1 flex flex-wrap items-center gap-1.5">
                  {!goal.promoted_ref_id && (
                    <button
                      type="button"
                      disabled={promotingId === goal.id}
                      onClick={() => handlePromote(goal)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--navy)] text-[10.5px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles size={10} aria-hidden="true" />
                      {promotingId === goal.id ? '이관 중...' : '달성 · 아카이브 이관'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(goal)}
                    className="p-0.5 rounded border border-[var(--border)] bg-white text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
                    title="수정"
                  >
                    <Edit3 size={11} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm('이 예정 목표를 삭제할까요?')) return;
                      await onDeleteGoal(goal.id);
                    }}
                    className="p-0.5 rounded border border-[var(--border)] bg-white text-red-600 hover:border-red-400 cursor-pointer"
                    title="삭제"
                  >
                    <Trash2 size={11} aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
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
    </div>
  );
}
