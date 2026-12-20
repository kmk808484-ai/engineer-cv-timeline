'use client';

import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import { getCurrentQuarter } from '@/lib/cv-utils';
import {
  ALL_SKILL_CATEGORIES,
  HVAC_SKILL_CATEGORIES,
  SKILL_LEVEL_LABELS,
  type Skill,
  type SkillCategory,
} from '@/types/cv';

interface SkillsMatrixProps {
  skills: Skill[];
  skillUsageMap: Record<string, number>;
  selectedSkill: string;
  onSelectSkill: (skillName: string) => void;
  isOwner: boolean;
  editorMode: boolean;
  onSaveSkill: (input: Omit<Skill, 'id' | 'updated_at'> & { id?: string }) => Promise<void>;
  onDeleteSkill: (id: string) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function SkillsMatrix({
  skills,
  skillUsageMap,
  selectedSkill,
  onSelectSkill,
  isOwner,
  editorMode,
  onSaveSkill,
  onDeleteSkill,
  onNotify,
}: SkillsMatrixProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [category, setCategory] = useState<SkillCategory>('열유체 · 에너지 해석 SW');
  const [name, setName] = useState('');
  const [level, setLevel] = useState(3);
  const [lastQuarter, setLastQuarter] = useState(getCurrentQuarter());
  const [saving, setSaving] = useState(false);

  const groupedCategories = useMemo(() => {
    const activeCats = new Set<SkillCategory>();
    for (const s of skills) activeCats.add(s.category);
    const ordered: SkillCategory[] = [];
    for (const c of ALL_SKILL_CATEGORIES) {
      if (activeCats.has(c)) ordered.push(c);
    }
    if (ordered.length === 0 && editorMode) {
      return HVAC_SKILL_CATEGORIES;
    }
    return ordered;
  }, [skills, editorMode]);

  if (!editorMode && skills.length === 0) {
    return null;
  }

  const openAdd = () => {
    setEditingId('');
    setCategory('열유체 · 에너지 해석 SW');
    setName('');
    setLevel(3);
    setLastQuarter(getCurrentQuarter());
    setModalOpen(true);
  };

  const openEdit = (s: Skill) => {
    setEditingId(s.id);
    setCategory(s.category);
    setName(s.name);
    setLevel(s.level);
    setLastQuarter(s.last_used_quarter);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normQ = lastQuarter.trim().replace(/\s+/, '-').toUpperCase();
    if (!name.trim() || !/^\d{4}-Q[1-4]$/.test(normQ)) {
      onNotify('SW 명칭과 최근 사용 분기(예: 2026-Q4)를 입력해 주세요.', true);
      return;
    }
    setSaving(true);
    try {
      await onSaveSkill({
        id: editingId || undefined,
        category,
        name: name.trim(),
        level,
        last_used_quarter: normQ,
      });
      setModalOpen(false);
      onNotify('SW · 기술 항목을 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="section-skills" className="scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="heading-scaled-lg font-bold text-[var(--text-primary)] tracking-tight">
            가능 SW · 기술 매트릭스
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            SW를 클릭하면 상단 분기 타임라인이 해당 기술 기준으로 필터링됩니다
          </p>
        </div>

        {isOwner && editorMode && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-white hover:bg-[var(--accent-text)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            SW 추가
          </button>
        )}
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {groupedCategories.map((cat) => {
          const items = skills.filter((s) => s.category === cat);
          return (
            <div
              key={cat}
              className="bg-white border border-[var(--border-color)] rounded-[10px] p-4"
            >
              <h3 className="text-xs font-bold text-[var(--accent-text)] pb-2.5 mb-3 border-b border-[var(--border-color)] flex items-center justify-between">
                <span>{cat}</span>
                <span className="mono-scaled text-[var(--text-muted)]">{items.length}</span>
              </h3>

              {items.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">등록된 SW 없음</p>
              ) : (
                <ul className="space-y-3">
                  {items.map((sk) => {
                    const count = skillUsageMap[sk.id] || 0;
                    const active = selectedSkill.toLowerCase() === sk.name.toLowerCase();
                    return (
                      <li key={sk.id} className="group">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectSkill(active ? '' : sk.name)}
                            className={`text-left text-sm font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'text-[var(--accent)] underline'
                                : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
                            }`}
                          >
                            {sk.name}
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="mono-scaled text-[var(--text-muted)] tabular-nums">
                              {count}건
                            </span>
                            {isOwner && editorMode && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEdit(sk)}
                                  className="p-1 rounded border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                                  title="수정"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!confirm(`"${sk.name}" 항목을 삭제할까요?`)) return;
                                    await onDeleteSkill(sk.id);
                                  }}
                                  className="p-1 rounded border border-[var(--border-color)] text-red-600 cursor-pointer"
                                  title="삭제"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {SKILL_LEVEL_LABELS[sk.level] || '실무 활용'}
                          </span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4].map((lv) => (
                              <span
                                key={lv}
                                className={`w-3.5 h-1.5 rounded-full ${
                                  lv <= sk.level ? 'bg-[#2563EB]' : 'bg-[#E4ECF7]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Add/Edit Skill Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-white rounded-[12px] border border-[var(--border-color)] p-5 space-y-3.5 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-color)]">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {editingId ? 'SW · 기술 수정' : '새 SW · 기술 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                카테고리
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SkillCategory)}
                className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 bg-white text-sm"
              >
                {ALL_SKILL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                SW / 기술 명칭 *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="예: ANSYS Fluent, EnergyPlus, Revit MEP"
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                  숙련도 (Lv.{level} · {SKILL_LEVEL_LABELS[level]})
                </label>
                <input
                  type="range"
                  min={1}
                  max={4}
                  value={level}
                  onChange={(e) => setLevel(Number(e.target.value))}
                  className="w-full accent-[#2563EB] mt-2"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                  최근 사용 분기
                </label>
                <input
                  required
                  value={lastQuarter}
                  onChange={(e) => setLastQuarter(e.target.value)}
                  placeholder="2026-Q4"
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3.5 py-2 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-md bg-[var(--accent)] text-white font-bold cursor-pointer"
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
