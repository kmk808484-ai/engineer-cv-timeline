import { NextRequest, NextResponse } from 'next/server';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../../../firebase-applet-config.json';
import { ADMIN_EMAIL } from '@/types/cv';

function getAdminAuth() {
  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({ projectId: firebaseConfig.projectId });
  return getAuth(app);
}

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true;
  }
  const m172 = /^172\.(\d+)\./.exec(lower);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) {
    return true;
  }
  return false;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .trim();
}

function extractMeta(html: string, attrName: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]+${attrName}=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const m = re1.exec(html) || re2.exec(html);
  return m ? decodeHtmlEntities(m[1]) : '';
}

function detectPlatform(url: URL): string {
  const host = url.hostname.toLowerCase();
  if (host.includes('velog.io')) return 'Velog';
  if (host.includes('tistory.com')) return 'Tistory';
  if (host.includes('medium.com')) return 'Medium';
  if (host.includes('github.com') || host.includes('github.io')) return 'GitHub';
  if (host.includes('brunch.co.kr')) return 'Brunch';
  if (host.includes('dev.to')) return 'DEV';
  if (host.includes('notion.site')) return 'Notion';
  if (host.includes('naver.com')) return 'Naver Blog';
  return host.replace(/^www\./, '');
}

export async function POST(req: NextRequest) {
  // Verify Firebase Admin ID Token (owner-only)
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return NextResponse.json({ error: '인증 토큰이 필요합니다.' }, { status: 401 });
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    if (
      !decoded.email ||
      decoded.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase() ||
      decoded.email_verified !== true
    ) {
      return NextResponse.json({ error: '관리자 권한이 없습니다.' }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: '유효하지 않은 인증 토큰입니다.' }, { status: 401 });
  }

  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 });
  }

  const rawUrl = (body.url || '').trim();
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: '올바른 URL 형식이 아닙니다.' }, { status: 400 });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return NextResponse.json({ error: 'http 또는 https URL만 지원합니다.' }, { status: 400 });
  }

  if (isBlockedHost(parsed.hostname)) {
    return NextResponse.json({ error: '허용되지 않은 호스트입니다.' }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; EngineerCVBot/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
    });
    clearTimeout(timer);

    if (!response.ok) {
      return NextResponse.json(
        { error: `대상 페이지 응답 오류 (HTTP ${response.status})` },
        { status: 502 }
      );
    }

    const html = (await response.text()).slice(0, 120_000);
    const ogTitle =
      extractMeta(html, 'property', 'og:title') ||
      extractMeta(html, 'name', 'twitter:title');
    const titleTagMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
    const title = ogTitle || (titleTagMatch ? decodeHtmlEntities(titleTagMatch[1]) : '');

    const summary =
      extractMeta(html, 'property', 'og:description') ||
      extractMeta(html, 'name', 'description') ||
      extractMeta(html, 'name', 'twitter:description');

    const platform =
      extractMeta(html, 'property', 'og:site_name') || detectPlatform(parsed);

    return NextResponse.json({
      title: title.slice(0, 240),
      summary: summary.slice(0, 1000),
      platform: platform.slice(0, 80),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error && err.name === 'AbortError'
            ? '페이지 응답 시간이 초과되었습니다.'
            : 'OG 메타정보를 가져오지 못했습니다. 직접 입력해 주세요.',
      },
      { status: 502 }
    );
  }
}
