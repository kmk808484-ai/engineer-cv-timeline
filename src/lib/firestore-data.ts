import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  compareQuartersDesc,
  getTodayIso,
  buildSampleCvSeedData,
  normalizeQuarter,
} from './cv-utils';
import { normalizeThemeConfig } from './theme';
import {
  DEFAULT_PROFILE,
  type BlogPost,
  type Credential,
  type CvBundle,
  type FullBackupPayload,
  type Goal,
  type Profile,
  type Project,
  type ProjectPhoto,
  type ProjectReview,
  type PublicationPatent,
  type Skill,
  type ThemeConfig,
} from '@/types/cv';

function hydrateProfile(raw: Partial<Profile> | null | undefined): Profile | null {
  if (!raw) return null;
  return {
    name: raw.name || DEFAULT_PROFILE.name,
    role: raw.role || DEFAULT_PROFILE.role,
    headline: raw.headline || DEFAULT_PROFILE.headline,
    bio: raw.bio ?? DEFAULT_PROFILE.bio,
    years_exp: raw.years_exp || DEFAULT_PROFILE.years_exp,
    email: raw.email ?? DEFAULT_PROFILE.email,
    github_url: raw.github_url ?? '',
    blog_url: raw.blog_url ?? '',
    location: raw.location ?? DEFAULT_PROFILE.location,
    avatar_url: raw.avatar_url ?? '',
    theme_config: normalizeThemeConfig(raw.theme_config),
    updated_at: raw.updated_at || '',
  };
}

export async function fetchCvBundle(isOwner: boolean): Promise<CvBundle> {
  try {
    const profilePromise = getDoc(doc(db, 'profile', 'main')).catch((err) =>
      handleFirestoreError(err, OperationType.GET, 'profile/main')
    );

    const projectsQuery = isOwner
      ? collection(db, 'projects')
      : query(collection(db, 'projects'), where('is_public', '==', true));

    const photosQuery = isOwner
      ? collection(db, 'project_photos')
      : query(collection(db, 'project_photos'), where('is_public', '==', true));

    const pubsQuery = isOwner
      ? collection(db, 'publications_patents')
      : query(collection(db, 'publications_patents'), where('is_public', '==', true));

    const credsQuery = isOwner
      ? collection(db, 'credentials')
      : query(collection(db, 'credentials'), where('is_public', '==', true));

    const goalsQuery = isOwner
      ? collection(db, 'goals')
      : query(collection(db, 'goals'), where('is_public', '==', true));

    const [
      profileSnap,
      projectsSnap,
      photosSnap,
      skillsSnap,
      pubsSnap,
      credsSnap,
      goalsSnap,
      blogSnap,
      reviewsSnap,
    ] = await Promise.all([
      profilePromise,
      getDocs(projectsQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'projects')
      ),
      getDocs(photosQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'project_photos')
      ),
      getDocs(collection(db, 'skills')).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'skills')
      ),
      getDocs(pubsQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'publications_patents')
      ),
      getDocs(credsQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'credentials')
      ),
      getDocs(goalsQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'goals')
      ),
      getDocs(collection(db, 'blog_posts')).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'blog_posts')
      ),
      isOwner
        ? getDocs(collection(db, 'project_reviews')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'project_reviews')
          )
        : Promise.resolve(null),
    ]);

    const profile = profileSnap.exists()
      ? hydrateProfile(profileSnap.data() as Partial<Profile>)
      : null;

    const projects = projectsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Project, 'id'>) }))
      .sort((a, b) => {
        const qDiff = compareQuartersDesc(a.quarter, b.quarter);
        if (qDiff !== 0) return qDiff;
        return (b.created_at || '').localeCompare(a.created_at || '');
      });

    const project_photos = photosSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectPhoto, 'id'>) }))
      .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));

    const skills = skillsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Skill, 'id'>) }))
      .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));

    const publications_patents = pubsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PublicationPatent, 'id'>) }))
      .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));

    const credentials = credsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Credential, 'id'>) }))
      .sort((a, b) => (b.acquired_at || '').localeCompare(a.acquired_at || ''));

    const goals = goalsSnap.docs
      .map((d) => {
        const data = d.data() as Partial<Omit<Goal, 'id'>>;
        return {
          id: d.id,
          category: data.category || 'project',
          title: data.title || '',
          target_quarter: data.target_quarter || '2027-Q1',
          status: data.status || 'planned',
          note: data.note || '',
          promoted_ref_id: data.promoted_ref_id || '',
          promoted_collection: data.promoted_collection || '',
          is_public: data.is_public ?? true,
          updated_at: data.updated_at || '',
        } as Goal;
      })
      .sort((a, b) => {
        const order = { in_progress: 0, planned: 1, achieved: 2 };
        const sDiff = order[a.status] - order[b.status];
        if (sDiff !== 0) return sDiff;
        return compareQuartersDesc(b.target_quarter, a.target_quarter);
      });

    const blog_posts = blogSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) }))
      .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));

    const reviews: Record<string, ProjectReview> = {};
    if (reviewsSnap) {
      for (const d of reviewsSnap.docs) {
        reviews[d.id] = d.data() as ProjectReview;
      }
    }

    return {
      profile,
      projects,
      project_photos,
      reviews,
      skills,
      publications_patents,
      credentials,
      goals,
      blog_posts,
    };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('{')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.LIST, 'cv-bundle');
  }
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export async function saveProfile(profile: Omit<Profile, 'updated_at'>): Promise<void> {
  const now = new Date().toISOString();
  try {
    await setDoc(doc(db, 'profile', 'main'), {
      name: profile.name.trim(),
      role: profile.role.trim(),
      headline: (profile.headline || DEFAULT_PROFILE.headline).trim(),
      bio: (profile.bio || '').trim(),
      years_exp: (profile.years_exp || DEFAULT_PROFILE.years_exp).trim(),
      email: (profile.email || '').trim(),
      github_url: (profile.github_url || '').trim(),
      blog_url: (profile.blog_url || '').trim(),
      location: (profile.location || '').trim(),
      avatar_url: (profile.avatar_url || '').trim(),
      theme_config: normalizeThemeConfig(profile.theme_config),
      updated_at: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'profile/main');
  }
}

export async function saveThemeConfig(
  currentProfile: Profile | null,
  theme: ThemeConfig
): Promise<void> {
  const base = currentProfile || DEFAULT_PROFILE;
  await saveProfile({
    name: base.name,
    role: base.role,
    headline: base.headline,
    bio: base.bio,
    years_exp: base.years_exp,
    email: base.email,
    github_url: base.github_url,
    blog_url: base.blog_url,
    location: base.location,
    avatar_url: base.avatar_url,
    theme_config: normalizeThemeConfig(theme),
  });
}

export async function saveProjectWithReview(
  projectInput: Omit<Project, 'id' | 'created_at' | 'updated_at'> & {
    id?: string;
    created_at?: string;
  },
  reviewInput: Omit<ProjectReview, 'project_id' | 'updated_at'> | null
): Promise<string> {
  const now = new Date().toISOString();
  const projectId = projectInput.id?.trim() || generateId('proj');
  const createdAt = projectInput.created_at || now;
  const uniqueSkills = Array.from(new Set(projectInput.skill_ids || [])).slice(0, 30);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'projects', projectId), {
      title: projectInput.title.trim(),
      quarter: normalizeQuarter(projectInput.quarter),
      status: projectInput.status,
      summary_public: projectInput.summary_public.trim(),
      impact_public: projectInput.impact_public.trim(),
      role: projectInput.role.trim(),
      skill_ids: uniqueSkills,
      is_public: Boolean(projectInput.is_public),
      created_at: createdAt,
      updated_at: now,
    });

    if (
      reviewInput &&
      (reviewInput.kpi_target.trim() ||
        reviewInput.kpi_actual.trim() ||
        reviewInput.troubleshooting.trim() ||
        reviewInput.manager_note.trim() ||
        reviewInput.contribution_pct > 0)
    ) {
      batch.set(doc(db, 'project_reviews', projectId), {
        project_id: projectId,
        kpi_target: reviewInput.kpi_target.trim(),
        kpi_actual: reviewInput.kpi_actual.trim(),
        contribution_pct: Math.min(100, Math.max(0, Math.round(Number(reviewInput.contribution_pct) || 0))),
        troubleshooting: reviewInput.troubleshooting.trim(),
        manager_note: reviewInput.manager_note.trim(),
        updated_at: now,
      });
    }

    await batch.commit();
    return projectId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}`);
  }
}

export async function saveProjectReviewOnly(
  projectId: string,
  reviewInput: Omit<ProjectReview, 'project_id' | 'updated_at'>
): Promise<void> {
  const now = new Date().toISOString();
  try {
    await setDoc(doc(db, 'project_reviews', projectId), {
      project_id: projectId,
      kpi_target: reviewInput.kpi_target.trim(),
      kpi_actual: reviewInput.kpi_actual.trim(),
      contribution_pct: Math.min(100, Math.max(0, Math.round(Number(reviewInput.contribution_pct) || 0))),
      troubleshooting: reviewInput.troubleshooting.trim(),
      manager_note: reviewInput.manager_note.trim(),
      updated_at: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `project_reviews/${projectId}`);
  }
}

export async function deleteProjectWithReview(
  projectId: string,
  photoIds: string[] = []
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'projects', projectId));
    batch.delete(doc(db, 'project_reviews', projectId));
    for (const pid of photoIds) {
      batch.delete(doc(db, 'project_photos', pid));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

export async function addProjectPhoto(input: {
  project_id: string;
  data_url: string;
  caption: string;
  is_public: boolean;
}): Promise<string> {
  const now = new Date().toISOString();
  const id = generateId('photo');
  try {
    await setDoc(doc(db, 'project_photos', id), {
      project_id: input.project_id,
      data_url: input.data_url,
      caption: input.caption.trim().slice(0, 200),
      is_public: Boolean(input.is_public),
      created_at: now,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `project_photos/${id}`);
  }
}

export async function deleteProjectPhoto(photoId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'project_photos', photoId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `project_photos/${photoId}`);
  }
}

export async function saveSkill(
  input: Omit<Skill, 'id' | 'updated_at'> & { id?: string }
): Promise<string> {
  const now = new Date().toISOString();
  const id = input.id?.trim() || generateId('skill');
  try {
    await setDoc(doc(db, 'skills', id), {
      category: input.category,
      name: input.name.trim(),
      level: Math.min(4, Math.max(1, Math.round(Number(input.level) || 1))),
      last_used_quarter: normalizeQuarter(input.last_used_quarter),
      updated_at: now,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `skills/${id}`);
  }
}

export async function deleteSkill(skillId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'skills', skillId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `skills/${skillId}`);
  }
}

export async function savePublicationPatent(
  input: Omit<PublicationPatent, 'id' | 'updated_at'> & { id?: string }
): Promise<string> {
  const now = new Date().toISOString();
  const id = input.id?.trim() || generateId('pub');
  try {
    await setDoc(doc(db, 'publications_patents', id), {
      type: input.type,
      title: input.title.trim(),
      venue_or_number: input.venue_or_number.trim(),
      status: input.status,
      author_role: input.author_role.trim(),
      url: input.url.trim(),
      published_at: input.published_at.trim(),
      is_public: Boolean(input.is_public),
      updated_at: now,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `publications_patents/${id}`);
  }
}

export async function deletePublicationPatent(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'publications_patents', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `publications_patents/${id}`);
  }
}

export async function saveCredential(
  input: Omit<Credential, 'id' | 'updated_at'> & { id?: string }
): Promise<string> {
  const now = new Date().toISOString();
  const id = input.id?.trim() || generateId('cred');
  try {
    await setDoc(doc(db, 'credentials', id), {
      type: input.type,
      name: input.name.trim(),
      issuer: input.issuer.trim(),
      score_or_grade: input.score_or_grade.trim(),
      acquired_at: input.acquired_at.trim(),
      expires_at: input.expires_at.trim(),
      cert_no: input.cert_no.trim(),
      is_public: Boolean(input.is_public),
      updated_at: now,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `credentials/${id}`);
  }
}

export async function deleteCredential(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'credentials', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `credentials/${id}`);
  }
}

export async function saveGoal(
  input: Omit<Goal, 'id' | 'updated_at'> & { id?: string }
): Promise<string> {
  const now = new Date().toISOString();
  const id = input.id?.trim() || generateId('goal');
  try {
    await setDoc(doc(db, 'goals', id), {
      category: input.category,
      title: input.title.trim(),
      target_quarter: normalizeQuarter(input.target_quarter),
      status: input.status,
      note: (input.note || '').trim(),
      promoted_ref_id: input.promoted_ref_id || '',
      promoted_collection: input.promoted_collection || '',
      is_public: Boolean(input.is_public),
      updated_at: now,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `goals/${id}`);
  }
}

export async function deleteGoal(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'goals', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `goals/${id}`);
  }
}

export async function promoteGoalToArchive(
  goal: Goal
): Promise<{ targetCollection: string; createdId: string }> {
  if (goal.promoted_ref_id) {
    return {
      targetCollection: goal.promoted_collection || 'archive',
      createdId: goal.promoted_ref_id,
    };
  }

  const now = new Date().toISOString();
  const today = getTodayIso();
  const batch = writeBatch(db);

  let targetCollection = 'publications_patents';
  let createdId = generateId('promoted');

  try {
    if (goal.category === 'paper' || goal.category === 'patent') {
      targetCollection = 'publications_patents';
      createdId = generateId('pub');
      batch.set(doc(db, targetCollection, createdId), {
        type: goal.category,
        title: goal.title,
        venue_or_number: goal.note || '세부 정보 입력 필요',
        status: goal.category === 'patent' ? 'pending' : 'submitted',
        author_role: goal.category === 'patent' ? '주발명자' : '제1저자',
        url: '',
        published_at: today,
        is_public: goal.is_public,
        updated_at: now,
      });
    } else if (goal.category === 'cert' || goal.category === 'english') {
      targetCollection = 'credentials';
      createdId = generateId('cred');
      batch.set(doc(db, targetCollection, createdId), {
        type: goal.category,
        name: goal.title,
        issuer: goal.note || '발급기관 입력 필요',
        score_or_grade: '취득 완료',
        acquired_at: today,
        expires_at: '',
        cert_no: '',
        is_public: goal.is_public,
        updated_at: now,
      });
    } else {
      targetCollection = 'projects';
      createdId = generateId('proj');
      batch.set(doc(db, targetCollection, createdId), {
        title: goal.title,
        quarter: normalizeQuarter(goal.target_quarter),
        status: 'active',
        summary_public: goal.note || '목표 로드맵에서 이관된 프로젝트 초안입니다.',
        impact_public: '주요 성과를 입력해 주세요.',
        role: '담당 엔지니어',
        skill_ids: [],
        is_public: goal.is_public,
        created_at: now,
        updated_at: now,
      });
    }

    batch.set(doc(db, 'goals', goal.id), {
      category: goal.category,
      title: goal.title,
      target_quarter: normalizeQuarter(goal.target_quarter),
      status: 'achieved',
      note: goal.note || '',
      promoted_ref_id: createdId,
      promoted_collection: targetCollection,
      is_public: goal.is_public,
      updated_at: now,
    });

    await batch.commit();
    return { targetCollection, createdId };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `goals/${goal.id}`);
  }
}

export async function saveBlogPost(
  input: Omit<BlogPost, 'id' | 'updated_at'> & { id?: string }
): Promise<string> {
  const now = new Date().toISOString();
  const id = input.id?.trim() || generateId('blog');
  try {
    await setDoc(doc(db, 'blog_posts', id), {
      title: input.title.trim(),
      url: input.url.trim(),
      platform: input.platform.trim(),
      published_at: input.published_at.trim(),
      tags: (input.tags || []).map((t) => t.trim()).filter(Boolean).slice(0, 15),
      summary: input.summary.trim(),
      project_id: input.project_id.trim(),
      updated_at: now,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blog_posts/${id}`);
  }
}

export async function deleteBlogPost(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'blog_posts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `blog_posts/${id}`);
  }
}

export async function importFullBackup(
  payload: Omit<FullBackupPayload, 'exported_at' | 'version'>
): Promise<void> {
  const now = new Date().toISOString();
  try {
    const batch = writeBatch(db);

    if (payload.profile) {
      const hydrated = hydrateProfile(payload.profile)!;
      batch.set(doc(db, 'profile', 'main'), {
        ...hydrated,
        updated_at: hydrated.updated_at || now,
      });
    }

    for (const s of payload.skills || []) {
      const { id, ...rest } = s;
      batch.set(doc(db, 'skills', id), {
        ...rest,
        level: Math.min(4, Math.max(1, Math.round(Number(rest.level) || 1))),
        last_used_quarter: normalizeQuarter(rest.last_used_quarter),
        updated_at: rest.updated_at || now,
      });
    }

    for (const p of payload.projects || []) {
      const { id, ...rest } = p;
      batch.set(doc(db, 'projects', id), {
        ...rest,
        quarter: normalizeQuarter(rest.quarter),
        skill_ids: Array.from(new Set(rest.skill_ids || [])).slice(0, 30),
        created_at: rest.created_at || now,
        updated_at: rest.updated_at || now,
      });
    }

    for (const ph of payload.project_photos || []) {
      const { id, ...rest } = ph;
      batch.set(doc(db, 'project_photos', id), {
        ...rest,
        created_at: rest.created_at || now,
      });
    }

    for (const r of payload.project_reviews || []) {
      batch.set(doc(db, 'project_reviews', r.project_id), {
        ...r,
        contribution_pct: Math.min(100, Math.max(0, Math.round(Number(r.contribution_pct) || 0))),
        updated_at: r.updated_at || now,
      });
    }

    for (const pub of payload.publications_patents || []) {
      const { id, ...rest } = pub;
      batch.set(doc(db, 'publications_patents', id), {
        ...rest,
        updated_at: rest.updated_at || now,
      });
    }

    for (const c of payload.credentials || []) {
      const { id, ...rest } = c;
      batch.set(doc(db, 'credentials', id), { ...rest, updated_at: rest.updated_at || now });
    }

    for (const g of payload.goals || []) {
      const { id, ...rest } = g;
      batch.set(doc(db, 'goals', id), {
        ...rest,
        note: rest.note || '',
        target_quarter: normalizeQuarter(rest.target_quarter),
        updated_at: rest.updated_at || now,
      });
    }

    for (const b of payload.blog_posts || []) {
      const { id, ...rest } = b;
      batch.set(doc(db, 'blog_posts', id), { ...rest, updated_at: rest.updated_at || now });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'backup-import');
  }
}

export async function seedSampleData(): Promise<void> {
  const sample = buildSampleCvSeedData();
  await importFullBackup(sample);
}
