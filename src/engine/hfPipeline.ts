import { type CustomAssetKind, generateCustomStudioSvgAsset } from './sheetSlicer';

export interface HfPipelineModelOption {
  id: string;
  label: string;
}

export const HF_PIPELINE_MODELS: HfPipelineModelOption[] = [
  { id: 'black-forest-labs/FLUX.1-schnell', label: 'FLUX.1 Schnell (Fast Cartoon)' },
  { id: 'stabilityai/stable-diffusion-xl-base-1.0', label: 'SDXL 1.0 (Detailed Vector)' },
  { id: 'ByteDance/SDXL-Lightning', label: 'SDXL Lightning' },
];

const HF_TOKEN_STORAGE_KEY = 'cinecode_hf_token_v1';

export function getStoredHfToken(): string {
  if (typeof localStorage === 'undefined') return '';
  return localStorage.getItem(HF_TOKEN_STORAGE_KEY) ?? '';
}

export function saveStoredHfToken(token: string): void {
  if (typeof localStorage === 'undefined') return;
  const trimmed = token.trim();
  if (trimmed) {
    localStorage.setItem(HF_TOKEN_STORAGE_KEY, trimmed);
  } else {
    localStorage.removeItem(HF_TOKEN_STORAGE_KEY);
  }
}

/**
 * Wraps every user prompt with the CineCode-AI (Gaon Story) high-detail 2D Indian
 * Cartoon Vector Art master style, crisp dark ink outlines, cel shading, and keyable backdrop.
 */
export function buildMasterHfPrompt(kind: CustomAssetKind, userPrompt: string): string {
  const clean = userPrompt.trim() || 'Indian village character';
  if (kind === 'character') {
    return (
      `High-detail 2D Indian cartoon vector puppet character of ${clean}, ` +
      `clean bold dark ink outlines, smooth cel skin shading, realistic clothing folds, ` +
      `full body standing front orthographic view, isolated on solid uniform plain neutral gray background #9ca3af, ` +
      `zero text, zero watermarks, CineCode-AI Gaon Story animation asset`
    );
  }
  if (kind === 'prop') {
    return (
      `High-detail 2D Indian cartoon vector animation prop: ${clean}, ` +
      `bold dark ink outlines, smooth cel shading, isolated centered object on solid plain neutral gray background #9ca3af, ` +
      `zero text, zero watermarks, CineCode-AI Gaon Story prop`
    );
  }
  return (
    `High-detail 2D Indian cartoon vector animated village background of ${clean}, ` +
    `terracotta tiled mud huts, warm atmospheric cel shading, crisp ink linework, ` +
    `wide 16:9 storytelling scene composition, zero characters, zero text, zero watermarks, CineCode-AI Gaon Story`
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to decode generated image blob'));
    reader.readAsDataURL(blob);
  });
}

function removeUniformBorderBackground(dataUrl: string): Promise<{ src: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 512;
      const h = img.naturalHeight || 512;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ src: dataUrl, width: w, height: h });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;

      // Sample top-left corner pixel as backdrop color reference
      const refR = data[0];
      const refG = data[1];
      const refB = data[2];
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const isNearBg = (idx: number) => {
        const p = idx * 4;
        const dr = Math.abs(data[p] - refR);
        const dg = Math.abs(data[p + 1] - refG);
        const db = Math.abs(data[p + 2] - refB);
        return dr + dg + db <= 68;
      };

      const push = (x: number, y: number) => {
        const idx = y * w + x;
        if (!visited[idx] && isNearBg(idx)) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        push(x, 0);
        push(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        push(0, y);
        push(w - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        data[idx * 4 + 3] = 0;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0) push(x - 1, y);
        if (x + 1 < w) push(x + 1, y);
        if (y > 0) push(x, y - 1);
        if (y + 1 < h) push(x, y + 1);
      }
      ctx.putImageData(imgData, 0, 0);
      resolve({ src: canvas.toDataURL('image/png'), width: w, height: h });
    };
    img.onerror = () => reject(new Error('Failed to load Hugging Face generated image'));
    img.src = dataUrl;
  });
}

export interface HfPipelineResult {
  src: string;
  width: number;
  height: number;
  masterPrompt: string;
  source: 'huggingface' | 'vector-fallback';
  message: string;
}

/**
 * Executes the Hugging Face Inference Pipeline with the CineCode-AI Master Style prompt.
 * Automatically keys character/prop backdrops into transparent PNGs, and falls back
 * gracefully to local Vector SVG generation if offline or rate-limited.
 */
export async function runHuggingFacePipeline(options: {
  kind: CustomAssetKind;
  userPrompt: string;
  modelId?: string;
  token?: string;
  primaryColor?: string;
  timeoutMs?: number;
}): Promise<HfPipelineResult> {
  const modelId = options.modelId || HF_PIPELINE_MODELS[0].id;
  const masterPrompt = buildMasterHfPrompt(options.kind, options.userPrompt);
  const token = (options.token ?? getStoredHfToken()).trim();
  const timeoutMs = options.timeoutMs ?? 25000;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(new Error('HF request timed out')), timeoutMs)
      : null;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-wait-for-model': 'true',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`https://router.huggingface.co/hf-inference/models/${modelId}`, {
      method: 'POST',
      headers,
      signal: controller?.signal,
      body: JSON.stringify({
        inputs: masterPrompt,
        parameters: {
          width: options.kind === 'background' ? 1024 : 512,
          height: options.kind === 'background' ? 576 : 640,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`HF HTTP ${res.status}`);
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) {
      throw new Error(`HF non-image response (${contentType || 'unknown'})`);
    }

    const blob = await res.blob();
    const rawUrl = await blobToDataUrl(blob);

    if (options.kind !== 'background') {
      const keyed = await removeUniformBorderBackground(rawUrl);
      return {
        src: keyed.src,
        width: keyed.width,
        height: keyed.height,
        masterPrompt,
        source: 'huggingface',
        message: `Generated via Hugging Face (${modelId.split('/').pop()}) + Auto Chroma-Key`,
      };
    }

    return {
      src: rawUrl,
      width: 1024,
      height: 576,
      masterPrompt,
      source: 'huggingface',
      message: `Generated scene via Hugging Face (${modelId.split('/').pop()})`,
    };
  } catch (err) {
    const svg = generateCustomStudioSvgAsset(
      options.kind,
      options.userPrompt,
      options.primaryColor ?? '#ea580c',
      '#facc15',
    );
    const reason = err instanceof Error ? err.message : 'Network unavailable';
    return {
      src: svg.src,
      width: svg.width,
      height: svg.height,
      masterPrompt,
      source: 'vector-fallback',
      message: `HF fallback (${reason}) -> Saved CineCode-AI Vector SVG`,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
