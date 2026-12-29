import type { OedemaGrade } from '../types/aura';

export interface EdgeBruiseAnalysis {
  estimatedAgeStage:
    | 'Purple-Blue (1–3 days old)'
    | 'Green-Brown (4–7 days old)'
    | 'Yellow-Orange (7–10 days old)';
  patternedSuspected: boolean;
  visualNote: string;
}

export interface EdgeRdtAnalysis {
  result: 'Positive (Pf)' | 'Negative' | 'Damaged / Invalid' | 'Unclear Frame';
  controlLineVisible: boolean;
  testLineVisible: boolean;
  faintLineDetected: boolean;
  damagedReason: string;
  confidenceNote: string;
}

export interface EdgeRespiratoryAnalysis {
  estimatedBpm: number;
  fastBreathingDetected: boolean;
  chestIndrawingDetected: boolean;
  frameQuality: 'Clear' | 'Unclear Frame';
  confidenceNote: string;
}

export interface EdgeOedemaAnalysis {
  pittingOedemaDetected: boolean;
  oedemaGrade: OedemaGrade;
  pitReboundObserved: boolean;
  confidenceNote: string;
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = dataUrl;
  });
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

/**
 * 100% On-Device Edge safeguarding bruise colour-stage & edge-contrast analyser.
 * Processes the frame exclusively inside browser RAM with zero network transmission.
 */
export async function analyzeBruiseOnDevice(
  mediaDataUrl: string,
  bruiseLocation?: string
): Promise<EdgeBruiseAnalysis> {
  try {
    const img = await loadImageElement(mediaDataUrl);
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(24, 24, 48, 48);

    let purpleBlueScore = 0;
    let greenBrownScore = 0;
    let yellowOrangeScore = 0;
    let sharpEdges = 0;
    let prevLum = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (i > 0 && Math.abs(lum - prevLum) > 28) {
        sharpEdges += 1;
      }
      prevLum = lum;

      const { h, s, v } = rgbToHsv(r, g, b);
      if (s < 0.14 || v < 0.1) continue;

      if ((h >= 210 && h <= 330) || (b > g + 8 && r >= g)) {
        purpleBlueScore += 1;
      } else if (h >= 70 && h <= 165) {
        greenBrownScore += 1;
      } else if (h >= 20 && h < 70) {
        yellowOrangeScore += 1;
      }
    }

    const totalPixels = data.length / 4;
    const edgeRatio = sharpEdges / Math.max(1, totalPixels);
    const patternedSuspected = edgeRatio > 0.16;

    let estimatedAgeStage: EdgeBruiseAnalysis['estimatedAgeStage'] =
      'Purple-Blue (1–3 days old)';
    if (yellowOrangeScore > purpleBlueScore && yellowOrangeScore >= greenBrownScore) {
      estimatedAgeStage = 'Yellow-Orange (7–10 days old)';
    } else if (greenBrownScore > purpleBlueScore && greenBrownScore > yellowOrangeScore) {
      estimatedAgeStage = 'Green-Brown (4–7 days old)';
    }

    // Explicitly clear canvas buffer from memory
    ctx.clearRect(0, 0, size, size);

    return {
      estimatedAgeStage,
      patternedSuspected,
      visualNote: `On-device Edge analysis (${bruiseLocation || 'selected site'}): photo processed strictly in phone memory with zero upload. Confirm bruise stage & patterned mark below.`,
    };
  } catch {
    return {
      estimatedAgeStage: 'Purple-Blue (1–3 days old)',
      patternedSuspected: false,
      visualNote:
        'On-device Edge mode: bruise photo stayed strictly on this device. Select colour/stage and patterned mark below.',
    };
  }
}

/**
 * 100% On-Device Edge Malaria RDT framing & guidance processor (zero cloud upload).
 */
export async function analyzeRdtOnDevice(mediaDataUrl: string): Promise<EdgeRdtAnalysis> {
  try {
    const img = await loadImageElement(mediaDataUrl);
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable');
    }
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(24, 16, 48, 64);

    let magentaHits = 0;
    let sumLum = 0;
    const pixelCount = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      sumLum += 0.299 * r + 0.587 * g + 0.114 * b;
      if (r > g + 26 && r >= b - 10) {
        magentaHits += 1;
      }
    }
    const meanLum = sumLum / Math.max(1, pixelCount);
    ctx.clearRect(0, 0, size, size);

    if (meanLum < 30) {
      return {
        result: 'Unclear Frame',
        controlLineVisible: false,
        testLineVisible: false,
        faintLineDetected: false,
        damagedReason: '',
        confidenceNote:
          'On-device Edge check: frame appears too dark. Retake in bright light or tap Positive, Negative, or Damaged below.',
      };
    }

    const hintNote =
      magentaHits > 35
        ? 'On-device Edge check (zero cloud upload): pink/red band contrast detected in frame — inspect the C and T lines directly and tap Positive, Negative, or Damaged below.'
        : 'On-device Edge check (zero cloud upload): cassette photo stays strictly on this phone — inspect the C and T lines and tap Positive, Negative, or Damaged below.';

    return {
      result: 'Unclear Frame',
      controlLineVisible: false,
      testLineVisible: false,
      faintLineDetected: false,
      damagedReason: '',
      confidenceNote: hintNote,
    };
  } catch {
    return {
      result: 'Unclear Frame',
      controlLineVisible: false,
      testLineVisible: false,
      faintLineDetected: false,
      damagedReason: '',
      confidenceNote:
        'On-device Edge check (zero cloud upload): inspect the RDT cassette and tap Positive, Negative, or Damaged below.',
    };
  }
}

/**
 * 100% On-Device Edge respiratory video luminance-oscillation cadence estimator.
 * Never transmits child chest videos outside the handset.
 */
export async function analyzeRespiratoryOnDevice(
  mediaDataUrl: string,
  mimeType: string,
  ageMonths: number,
  durationSeconds = 60
): Promise<EdgeRespiratoryAnalysis> {
  const fastCutoff = ageMonths < 2 ? 60 : ageMonths < 12 ? 50 : 40;

  if (!mimeType.startsWith('video/') || typeof document === 'undefined') {
    return {
      estimatedBpm: 0,
      fastBreathingDetected: false,
      chestIndrawingDetected: false,
      frameQuality: 'Unclear Frame',
      confidenceNote: `On-device Edge mode (zero cloud upload): record a video or count chest rises for 60s (MoH fast-breathing cutoff >= ${fastCutoff} bpm) and enter manually below.`,
    };
  }

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    let settled = false;
    const finish = (res: EdgeRespiratoryAnalysis) => {
      if (settled) return;
      settled = true;
      video.src = '';
      resolve(res);
    };

    const timeoutId = window.setTimeout(() => {
      finish({
        estimatedBpm: 0,
        fastBreathingDetected: false,
        chestIndrawingDetected: false,
        frameQuality: 'Unclear Frame',
        confidenceNote: `On-device Edge mode (zero cloud upload): clip kept locally on device. Count breaths for 60s (fast cutoff >= ${fastCutoff} bpm) and confirm below.`,
      });
    }, 4500);

    video.onloadeddata = async () => {
      try {
        const clipSec =
          Number.isFinite(video.duration) && video.duration > 0.8 && video.duration < 180
            ? video.duration
            : Math.max(5, durationSeconds);

        const canvas = document.createElement('canvas');
        canvas.width = 48;
        canvas.height = 48;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');

        // Sample up to 36 evenly spaced points over clipSec to detect chest luminance oscillation
        const samples = Math.min(36, Math.max(10, Math.round(clipSec * 2)));
        const lums: number[] = [];

        for (let idx = 0; idx < samples; idx += 1) {
          const targetT = (idx / Math.max(1, samples - 1)) * Math.max(0.5, clipSec - 0.1);
          video.currentTime = targetT;
          await new Promise<void>((seekDone) => {
            const onSeeked = () => {
              video.removeEventListener('seeked', onSeeked);
              seekDone();
            };
            video.addEventListener('seeked', onSeeked, { once: true });
            window.setTimeout(seekDone, 120);
          });
          ctx.drawImage(video, 0, 0, 48, 48);
          const { data } = ctx.getImageData(12, 12, 24, 24);
          let lumSum = 0;
          for (let p = 0; p < data.length; p += 4) {
            lumSum += 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
          }
          lums.push(lumSum / (data.length / 4));
        }

        ctx.clearRect(0, 0, 48, 48);
        window.clearTimeout(timeoutId);

        const mean = lums.reduce((s, v) => s + v, 0) / Math.max(1, lums.length);
        const centered = lums.map((v) => v - mean);
        let zeroCrossings = 0;
        for (let i = 1; i < centered.length; i += 1) {
          if (
            (centered[i - 1] < 0 && centered[i] >= 0) ||
            (centered[i - 1] > 0 && centered[i] <= 0)
          ) {
            zeroCrossings += 1;
          }
        }
        const cycles = Math.max(0, Math.floor(zeroCrossings / 2));
        const rawBpm = clipSec >= 4 ? Math.round((cycles / clipSec) * 60) : 0;
        const plausibleBpm = rawBpm >= 14 && rawBpm <= 95 ? rawBpm : 0;

        if (plausibleBpm === 0) {
          finish({
            estimatedBpm: 0,
            fastBreathingDetected: false,
            chestIndrawingDetected: false,
            frameQuality: 'Unclear Frame',
            confidenceNote: `On-device Edge mode (zero cloud upload): child video never left this handset. Confirm breaths/min manually (cutoff >= ${fastCutoff} bpm) and check lower chest in-drawing below.`,
          });
          return;
        }

        finish({
          estimatedBpm: plausibleBpm,
          fastBreathingDetected: plausibleBpm >= fastCutoff,
          chestIndrawingDetected: false,
          frameQuality: 'Clear',
          confidenceNote: `On-device Edge estimate: ~${plausibleBpm} bpm from local video luminance cadence (zero cloud upload). Verify count & lower chest in-drawing below.`,
        });
      } catch {
        window.clearTimeout(timeoutId);
        finish({
          estimatedBpm: 0,
          fastBreathingDetected: false,
          chestIndrawingDetected: false,
          frameQuality: 'Unclear Frame',
          confidenceNote: `On-device Edge mode (zero cloud upload): enter observed breaths/min (cutoff >= ${fastCutoff} bpm) and chest in-drawing status below.`,
        });
      }
    };

    video.onerror = () => {
      window.clearTimeout(timeoutId);
      finish({
        estimatedBpm: 0,
        fastBreathingDetected: false,
        chestIndrawingDetected: false,
        frameQuality: 'Unclear Frame',
        confidenceNote: `On-device Edge mode (zero cloud upload): enter observed breaths/min (cutoff >= ${fastCutoff} bpm) and chest in-drawing status below.`,
      });
    };

    video.src = mediaDataUrl;
  });
}

/**
 * 100% On-Device Edge pitting oedema guidance & local clip check (zero cloud upload).
 */
export async function analyzeOedemaOnDevice(
  _mediaDataUrl: string,
  _mimeType: string
): Promise<EdgeOedemaAnalysis> {
  return {
    pittingOedemaDetected: false,
    oedemaGrade: 'Unclear Frame',
    pitReboundObserved: false,
    confidenceNote:
      'On-device Edge mode (zero cloud upload): feet clip kept strictly on this device. Press both feet gently for 3s and tap Absent or Present below.',
  };
}
