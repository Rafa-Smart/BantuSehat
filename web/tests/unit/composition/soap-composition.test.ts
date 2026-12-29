import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/soap';
import * as pendingShare from '@/data/soap/pending-soap-share';
import * as soapClient from '@/data/soap/soap-client';
import * as history from '@/data/soap/soap-history-client';
import * as groupRepository from '@/data/soap/soap-group-repository-impl';
import * as repository from '@/data/soap/soap-repository-impl';
import * as editClient from '@/data/soap/soap-edit-client';
import * as sharing from '@/data/soap/soap-sharing-client';
import * as legacyMappers from '@/data/soap/soap-mappers';
import * as findings from '@/domain/soap/soap-findings';
import * as previewParser from '@/domain/soap/soap-preview-parser';
import * as documentParsers from '@/domain/soap/soap-document-parsers';

const SOURCES = [
  [pendingShare, ['clearPendingSoapToken', 'readPendingSoapToken', 'writePendingSoapToken']],
  [soapClient, ['DefaultSoapClient', 'defaultSoapClient']],
  [history, ['loadSoapHistoryRecord', 'loadSoapHistoryRecords', 'loadSoapHistorySummaries', 'recordLastSoapDate']],
  [repository, ['SoapRepositoryImpl']],
  [groupRepository, ['SoapGroupRepositoryImpl']],
  [editClient, ['editSoapSections', 'regenerateSoapAssessment']],
  [
    sharing,
    [
      'createSoapShare',
      'createSoapShareBundle',
      'getConsultationSoapHistory',
      'getDoctorSoapHistory',
      'getPatientSoapHistory',
      'getSessionSoaps',
      'getSoapShareStatus',
      'unsendSessionSoap',
      'readSoapShare',
      'readSoapShareBundle',
      'revokeSoapShare',
      'revokeSoapShareBundle',
      'saveSessionSoap',
      'saveSoapShare',
      'saveSoapShareBundle',
      'sendSessionSoap',
    ],
  ],
] as const;

describe('composition SOAP', () => {
  it('meneruskan ekspor data SOAP yang sama persis', () => {
    for (const [source, names] of SOURCES) {
      for (const name of names) {
        expect((composition as Record<string, unknown>)[name], name).toBe((source as Record<string, unknown>)[name]);
      }
    }
  });

  it('defaultSoapClient adalah instance modul yang sama dari data', () => {
    expect(composition.defaultSoapClient).toBe(soapClient.defaultSoapClient);
    expect(composition.defaultSoapClient).toBeInstanceOf(composition.DefaultSoapClient);
  });

  it('tidak mengekspor nama lain', () => {
    expect(Object.keys(composition).sort()).toEqual(SOURCES.flatMap(([, names]) => [...names]).sort());
  });

  it('data/soap/soap-mappers me-re-export parser domain', () => {
    expect(legacyMappers.summarizeSkinFindings).toBe(findings.summarizeSkinFindings);
    expect(legacyMappers.summarizeWoundFindings).toBe(findings.summarizeWoundFindings);
    expect(legacyMappers.parseSoapPreviewResponse).toBe(previewParser.parseSoapPreviewResponse);
    expect(legacyMappers.parseSoapEvidencePreviewResponse).toBe(documentParsers.parseSoapEvidencePreviewResponse);
    expect(legacyMappers.parseSoapExportResponse).toBe(documentParsers.parseSoapExportResponse);
    expect(Object.keys(legacyMappers).sort()).toEqual([
      'parseSoapEvidencePreviewResponse',
      'parseSoapExportResponse',
      'parseSoapPreviewResponse',
      'summarizeSkinFindings',
      'summarizeWoundFindings',
    ]);
  });
});
