const CUSTOM_LOGO_KEY = 'nextgen_prefab_custom_logo_dataurl_v1';

// Automatically finds any logo.png / logo.jpg / logo.jpeg / logo.webp / logo.svg placed in src/assets/
const assetLogos = import.meta.glob('../assets/logo.{png,jpg,jpeg,webp,svg}', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export function getBuiltInAssetLogoUrl(): string {
  const entries = Object.entries(assetLogos);
  // Prefer raster logo (png/jpg/webp) over fallback svg if user drops logo.png in src/assets/
  const preferred = entries.find(([path]) => !path.endsWith('.svg'));
  if (preferred) return preferred[1];
  return entries[0]?.[1] ?? '';
}

export function getActiveLogoUrl(): string {
  try {
    const custom = localStorage.getItem(CUSTOM_LOGO_KEY);
    if (custom) return custom;
  } catch {
    // ignore
  }
  return getBuiltInAssetLogoUrl();
}

export function saveCustomLogoDataUrl(dataUrl: string): void {
  try {
    localStorage.setItem(CUSTOM_LOGO_KEY, dataUrl);
  } catch {
    // ignore quota error
  }
}

export function clearCustomLogo(): void {
  try {
    localStorage.removeItem(CUSTOM_LOGO_KEY);
  } catch {
    // ignore
  }
}

/**
 * Converts the active logo (whether SVG, PNG, JPG, or DataURL) into a clean PNG DataURL
 * plus natural pixel aspect ratio so jsPDF and ExcelJS embed it crisply without distortion.
 */
export async function getLogoAsPngDataUrl(
  targetHeight = 160
): Promise<{ dataUrl: string; base64: string; width: number; height: number } | null> {
  const src = getActiveLogoUrl();
  if (!src) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const natW = img.naturalWidth || 240;
      const natH = img.naturalHeight || 64;
      const ratio = natW / natH;
      const outH = targetHeight;
      const outW = Math.max(40, Math.round(outH * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.clearRect(0, 0, outW, outH);
      ctx.drawImage(img, 0, 0, outW, outH);
      const dataUrl = canvas.toDataURL('image/png');
      const base64 = dataUrl.split(',')[1] ?? '';
      resolve({ dataUrl, base64, width: outW, height: outH });
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
