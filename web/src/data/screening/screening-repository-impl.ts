import type {
  ScreeningEvaluation,
  ScreeningHistoryResult,
  ScreeningModule,
  ScreeningRecord,
} from '@/domain/entities/screening';
import type {
  IScreeningRepository,
  NextQuestionResult,
  ScreeningHandshakeSession,
} from '@/domain/repositories/screening-repository';
import { fetchScreeningExplanation } from './screening-explanation-client';
import type { ScreeningExplanation } from '@/domain/screening/screening-explanation';
import {
  DefaultScreeningClient,
  type ScreeningClient,
} from './screening-client';
import {
  mapScreeningEvaluation,
  mapScreeningHistoryResult,
  mapScreeningModule,
  mapScreeningQuestion,
  mapScreeningRecord,
} from './screening-mappers';

export class ScreeningRepositoryImpl implements IScreeningRepository {
  constructor(
    private readonly client: ScreeningClient = new DefaultScreeningClient(),
  ) {}

  async getModules(): Promise<ScreeningModule[]> {
    const raw = await this.client.getModules();
    if (!Array.isArray(raw)) return [];
    return raw.map(mapScreeningModule);
  }

  async getNextQuestion(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<NextQuestionResult> {
    const raw = (await this.client.getNextQuestion(moduleId, answers)) as Record<
      string,
      unknown
    >;
    const isComplete = Boolean(
      raw.is_completed ?? raw.isCompleted ?? raw.is_complete ?? raw.isComplete ?? false,
    );
    const question = mapScreeningQuestion(
      raw.next_question ?? raw.nextQuestion ?? raw.question,
    );
    return { question, isComplete };
  }

  async evaluate(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<ScreeningEvaluation> {
    const raw = await this.client.evaluate(moduleId, answers);
    return mapScreeningEvaluation(raw);
  }

  /** Penjelasan awam hasil wawancara (di luar antarmuka agar kontrak repositori tetap). */
  explain(moduleId: string, answers: Record<string, unknown>): Promise<ScreeningExplanation> {
    return fetchScreeningExplanation(moduleId, answers);
  }

  async createHandshakeSession(
    soapBundle: Record<string, unknown>,
  ): Promise<ScreeningHandshakeSession> {
    const raw = (await this.client.createHandshakeSession(soapBundle)) as Record<
      string,
      unknown
    >;
    return {
      handshakeId: String(raw.handshake_id ?? raw.handshakeId ?? ''),
      pin: String(raw.pin ?? ''),
      expiresAt: String(raw.expires_at ?? raw.expiresAt ?? ''),
      webReviewUrl:
        typeof raw.web_review_url === 'string'
          ? raw.web_review_url
          : typeof raw.webReviewUrl === 'string'
            ? raw.webReviewUrl
            : undefined,
    };
  }

  async getHistory(
    moduleId?: string,
    category?: string,
  ): Promise<ScreeningHistoryResult> {
    const raw = await this.client.getHistory(moduleId, category);
    return mapScreeningHistoryResult(raw);
  }

  async getRecordDetail(recordId: string): Promise<ScreeningRecord | null> {
    try {
      const raw = await this.client.getRecordDetail(recordId);
      return mapScreeningRecord(raw);
    } catch {
      return null;
    }
  }

  async saveRecord(record: Partial<ScreeningRecord>): Promise<ScreeningRecord> {
    const payload = {
      module_id: record.moduleId,
      module_version: record.moduleVersion,
      catalog_source: record.catalogSource,
      module_title: record.moduleTitle,
      category: record.category,
      risk_level: record.riskLevel,
      score: record.score,
      answers: record.answers,
      triggered_rules: record.triggeredRules,
      red_flags: record.redFlags,
      handoff_triggers: record.handoffTriggers,
      title: record.title,
      summary: record.summary,
      next_steps: record.nextSteps,
      disclaimer: record.disclaimer,
    };
    const raw = await this.client.saveRecord(payload);
    return mapScreeningRecord(raw);
  }

  async deleteRecord(recordId: string): Promise<boolean> {
    try {
      await this.client.deleteRecord(recordId);
      return true;
    } catch {
      return false;
    }
  }
}
