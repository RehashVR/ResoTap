import type { GridCell, GridSize, SavedInspection } from '../types/inspection';

const STORAGE_KEY = 'resotap_inspections_v1';
const MAX_SAVED_INSPECTIONS = 20;

export function loadSavedInspections(): SavedInspection[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function upsertSavedInspection(inspection: SavedInspection): SavedInspection[] {
  const existing = loadSavedInspections().filter((item) => item.id !== inspection.id);
  const next = [inspection, ...existing].slice(0, MAX_SAVED_INSPECTIONS);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // If localStorage quota is tight, drop oldest entries and retry
    const trimmed = next.slice(0, 6);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage failure cleanly
    }
  }
  return next;
}

export function deleteSavedInspection(id: string): SavedInspection[] {
  const next = loadSavedInspections().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failure
  }
  return next;
}

/**
 * Compresses a user-uploaded photo to a max 960px square/aspect JPEG data URL
 * so localStorage and multimodal API payloads remain fast and lightweight.
 */
export function compressImageFile(file: File, maxDim = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Renders the target surface photo (or neutral slate grid) with the color-coded
 * anomaly heatmap and cell labels onto an offscreen canvas for Gemini inspection.
 */
export async function renderAnnotatedGridSnapshot(
  imageUrl: string | null,
  gridSize: GridSize,
  cells: GridCell[]
): Promise<{ mimeType: string; base64Data: string }> {
  const size = 720;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize snapshot canvas.');
  }

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, size, size);

  if (imageUrl) {
    try {
      const img = await loadImage(imageUrl);
      // Cover-crop center square
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    } catch {
      // Fallback to slate backdrop if image fails to load
    }
  }

  const cellPx = size / gridSize;

  for (const cell of cells) {
    const x = cell.col * cellPx;
    const y = cell.row * cellPx;

    let fill = 'rgba(15, 23, 42, 0.25)';
    let stroke = 'rgba(148, 163, 184, 0.45)';
    if (cell.status === 'nominal') {
      fill = 'rgba(16, 185, 129, 0.28)';
      stroke = 'rgba(52, 211, 153, 0.85)';
    } else if (cell.status === 'mild') {
      fill = 'rgba(245, 158, 11, 0.42)';
      stroke = 'rgba(251, 191, 36, 0.95)';
    } else if (cell.status === 'critical') {
      fill = 'rgba(244, 63, 94, 0.52)';
      stroke = 'rgba(251, 113, 133, 0.98)';
    } else if (cell.status === 'retest') {
      fill = 'rgba(100, 116, 139, 0.45)';
      stroke = 'rgba(203, 213, 225, 0.8)';
    }

    ctx.fillStyle = fill;
    ctx.fillRect(x, y, cellPx, cellPx);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, cellPx - 2, cellPx - 2);

    // Label pill background for legibility on any surface
    ctx.fillStyle = 'rgba(7, 9, 14, 0.78)';
    ctx.fillRect(x + 8, y + 8, 52, 24);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(cell.label, x + 15, y + 25);

    if (cell.reading && cell.status !== 'retest') {
      const scoreText = `${cell.anomalyScore}`;
      ctx.fillStyle = 'rgba(7, 9, 14, 0.78)';
      ctx.fillRect(x + 8, y + cellPx - 32, 74, 22);
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '12px monospace';
      ctx.fillText(`Δ ${scoreText}/100`, x + 13, y + cellPx - 16);
    }
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
  const base64Data = dataUrl.split(',')[1] || '';
  return { mimeType: 'image/jpeg', base64Data };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}
