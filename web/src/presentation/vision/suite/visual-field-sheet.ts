import { fieldMapSvg } from '@/domain/early-detection/field-map-svg';
import { buildVisualFieldAnswerSheet, type VisualFieldTrace } from '@/domain/early-detection/visual-field-answer-sheet';
import type { AnswerSheet } from '@/domain/early-detection/answer-sheet';
import { svgsToJpegDataUrls } from '@/presentation/early-detection/svg-thumbnail';

/** Lembar jawaban luas pandangan lengkap dengan peta gambar per mata. */
export async function buildVisualFieldSheetWithImages(traces: readonly [VisualFieldTrace, VisualFieldTrace]): Promise<AnswerSheet> {
  const [right, left] = await svgsToJpegDataUrls(traces.map((t) => fieldMapSvg(t)), 160);
  return buildVisualFieldAnswerSheet(traces[0], traces[1], { right: right ?? '', left: left ?? '' });
}
