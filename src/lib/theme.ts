import {
  DEFAULT_THEME_CONFIG,
  type BodyFontKey,
  type HeadingFontKey,
  type MonoFontKey,
  type ThemeConfig,
  type ThemeRgb,
} from '@/types/cv';

export const HEADING_FONT_OPTIONS: { key: HeadingFontKey; label: string; css: string }[] = [
  { key: 'noto', label: 'Noto Sans KR (기본)', css: "'Noto Sans KR', 'Inter', sans-serif" },
  { key: 'ibm', label: 'IBM Plex Sans KR', css: "'IBM Plex Sans KR', 'Inter', sans-serif" },
  { key: 'noto_serif', label: 'Noto Serif KR (명조)', css: "'Noto Serif KR', Georgia, serif" },
  { key: 'gowun', label: '고운바탕', css: "'Gowun Batang', Georgia, serif" },
  { key: 'nanum', label: '나눔고딕', css: "'Nanum Gothic', sans-serif" },
  { key: 'jetbrains', label: 'JetBrains Mono', css: "'JetBrains Mono', 'Noto Sans KR', monospace" },
];

export const BODY_FONT_OPTIONS: { key: BodyFontKey; label: string; css: string }[] = [
  { key: 'noto', label: 'Noto Sans KR (기본)', css: "'Noto Sans KR', 'Inter', sans-serif" },
  { key: 'ibm', label: 'IBM Plex Sans KR', css: "'IBM Plex Sans KR', 'Inter', sans-serif" },
  { key: 'nanum', label: '나눔고딕', css: "'Nanum Gothic', sans-serif" },
  { key: 'gowun', label: '고운바탕', css: "'Gowun Batang', serif" },
];

export const MONO_FONT_OPTIONS: { key: MonoFontKey; label: string; css: string }[] = [
  { key: 'jetbrains', label: 'JetBrains Mono (기본)', css: "'JetBrains Mono', monospace" },
  { key: 'ibm_mono', label: 'IBM Plex Mono', css: "'IBM Plex Mono', monospace" },
  { key: 'space', label: 'Space Grotesk', css: "'Space Grotesk', sans-serif" },
  { key: 'inherit', label: '본문 폰트와 동일', css: 'var(--font-body)' },
];

export const SIDEBAR_COLOR_PRESETS: { name: string; rgb: ThemeRgb }[] = [
  { name: '딥 슬레이트 틸 (기본)', rgb: { r: 43, g: 81, b: 78 } },
  { name: '딥 엔지니어 네이비', rgb: { r: 19, g: 41, b: 75 } },
  { name: '차콜 슬레이트', rgb: { r: 30, g: 41, b: 59 } },
  { name: '인디고 스틸', rgb: { r: 42, g: 58, b: 98 } },
  { name: '라이트 블루프린트', rgb: { r: 226, g: 236, b: 247 } },
];

export function computeRelativeLuminance(rgb: ThemeRgb): number {
  return (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
}

export function isLightSidebar(rgb: ThemeRgb): boolean {
  return computeRelativeLuminance(rgb) > 0.62;
}

export function rgbToHex({ r, g, b }: ThemeRgb): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): ThemeRgb {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return DEFAULT_THEME_CONFIG.rgb;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return DEFAULT_THEME_CONFIG.rgb;
  }
  return { r, g, b };
}

export function normalizeThemeConfig(raw?: Partial<ThemeConfig> | null): ThemeConfig {
  const rgb = raw?.rgb
    ? {
        r: Math.max(0, Math.min(255, Math.round(Number(raw.rgb.r) || 0))),
        g: Math.max(0, Math.min(255, Math.round(Number(raw.rgb.g) || 0))),
        b: Math.max(0, Math.min(255, Math.round(Number(raw.rgb.b) || 0))),
      }
    : DEFAULT_THEME_CONFIG.rgb;

  const headingFont = HEADING_FONT_OPTIONS.some((o) => o.key === raw?.headingFont)
    ? (raw!.headingFont as HeadingFontKey)
    : DEFAULT_THEME_CONFIG.headingFont;

  const bodyFont = BODY_FONT_OPTIONS.some((o) => o.key === raw?.bodyFont)
    ? (raw!.bodyFont as BodyFontKey)
    : DEFAULT_THEME_CONFIG.bodyFont;

  const monoFont = MONO_FONT_OPTIONS.some((o) => o.key === raw?.monoFont)
    ? (raw!.monoFont as MonoFontKey)
    : DEFAULT_THEME_CONFIG.monoFont;

  const headingScale =
    typeof raw?.headingScale === 'number' && !Number.isNaN(raw.headingScale)
      ? Math.max(0.85, Math.min(1.2, Math.round(raw.headingScale * 100) / 100))
      : DEFAULT_THEME_CONFIG.headingScale;

  const bodySize =
    typeof raw?.bodySize === 'number' && !Number.isNaN(raw.bodySize)
      ? Math.max(13, Math.min(18, Math.round(raw.bodySize)))
      : DEFAULT_THEME_CONFIG.bodySize;

  const monoSize =
    typeof raw?.monoSize === 'number' && !Number.isNaN(raw.monoSize)
      ? Math.max(11, Math.min(15, Math.round(raw.monoSize)))
      : DEFAULT_THEME_CONFIG.monoSize;

  return {
    rgb,
    headingFont,
    headingScale,
    bodyFont,
    bodySize,
    monoFont,
    monoSize,
  };
}

export function applyThemeToDocument(themeInput?: Partial<ThemeConfig> | null): void {
  if (typeof document === 'undefined') return;
  const theme = normalizeThemeConfig(themeInput);
  const root = document.documentElement;
  const { r, g, b } = theme.rgb;
  const light = isLightSidebar(theme.rgb);

  root.style.setProperty('--bg-sidebar', `rgb(${r}, ${g}, ${b})`);
  if (light) {
    root.style.setProperty('--sidebar-text', '#13294B');
    root.style.setProperty('--sidebar-muted', 'rgba(19, 41, 75, 0.72)');
    root.style.setProperty('--sidebar-border', 'rgba(19, 41, 75, 0.16)');
    root.style.setProperty('--sidebar-pill', 'rgba(19, 41, 75, 0.10)');
  } else {
    root.style.setProperty('--sidebar-text', '#F8FAFC');
    root.style.setProperty('--sidebar-muted', 'rgba(226, 238, 255, 0.78)');
    root.style.setProperty('--sidebar-border', 'rgba(255, 255, 255, 0.16)');
    root.style.setProperty('--sidebar-pill', 'rgba(255, 255, 255, 0.14)');
  }

  const headingCss =
    HEADING_FONT_OPTIONS.find((o) => o.key === theme.headingFont)?.css ||
    HEADING_FONT_OPTIONS[0].css;
  const bodyCss =
    BODY_FONT_OPTIONS.find((o) => o.key === theme.bodyFont)?.css ||
    BODY_FONT_OPTIONS[0].css;
  const monoCss =
    MONO_FONT_OPTIONS.find((o) => o.key === theme.monoFont)?.css ||
    MONO_FONT_OPTIONS[0].css;

  root.style.setProperty('--font-heading', headingCss);
  root.style.setProperty('--font-body', bodyCss);
  root.style.setProperty('--font-mono', monoCss);
  root.style.setProperty('--heading-scale', String(theme.headingScale));
  root.style.setProperty('--body-size', `${theme.bodySize}px`);
  root.style.setProperty('--mono-size', `${theme.monoSize}px`);
}

/**
 * Client-side canvas compression for profile avatars and project CFD/facility photos.
 */
export async function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.82
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('이미지 파일(JPG, PNG, WebP)만 업로드할 수 있습니다.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('이미지를 읽을 수 없습니다.'));
      el.src = bitmapUrl;
    });

    let { width, height } = img;
    const ratio = Math.min(1, maxWidth / width, maxHeight / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('브라우저 캔버스 초기화에 실패했습니다.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length > 550_000) {
      return canvas.toDataURL('image/jpeg', 0.62);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
