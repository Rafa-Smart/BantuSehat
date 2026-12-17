import Link from 'next/link';
import type { Dispatch, SetStateAction } from 'react';
import type { SoapHistorySummary, SoapRecord } from '@/domain/entities/soap';
import { LoadingSkeleton } from '../components/loading-skeleton';
import { chevron, soapHref } from './patient-dashboard-shared';

interface DashboardSoapPreviewProps {
  soap: SoapHistorySummary | null;
  soapDate: string;
  setSoapOpen: Dispatch<SetStateAction<boolean>>;
  soapOpen: boolean;
  soapRecord: SoapRecord | null;
  loading: boolean;
}

export function DashboardSoapPreview({ soap, soapDate, setSoapOpen, soapOpen, soapRecord, loading }: DashboardSoapPreviewProps) {
  return (
    <section className="hc-soap hc-card">
      <div className="hc-soap-head">
        <div>
          <h2>Catatan SOAP</h2>
          {soap ? <small>{`Terbaru · ${soapDate}`}</small> : !loading && <small>Belum ada catatan</small>}
        </div>
        <Link
          href={soapHref(soap)}
          aria-label="Buka catatan SOAP dan bagikan QR"
          className="hc-qr"
        >
          ▦
        </Link>
      </div>
      {soap ? (
        <>
          <button
            type="button"
            className="hc-soap-toggle"
            onClick={() => setSoapOpen((v) => !v)}
            aria-expanded={soapOpen}
          >
            <span className="hc-soap-badges">
              <i>S</i>
              <i>O</i>
              <i>A</i>
              <i>P</i>
            </span>
            <span>{soap.clinicalSummary || soap.chiefComplaint}</span>
            <b>{soapOpen ? "⌃" : "⌄"}</b>
          </button>
          {soapOpen && loading && <LoadingSkeleton variant="list" count={1} label="Memuat detail SOAP" />}
          {soapRecord && soapOpen && (
            <div className="hc-soap-detail">
              <p>
                <b>S · Subjektif:</b> {soapRecord.subjective.chiefComplaint}
              </p>
              <p>
                <b>O · Objektif:</b>{" "}
                {soapRecord.objective.summary || "Belum ada hasil pemeriksaan."}
              </p>
              <p>
                <b>A · Asesmen:</b>{" "}
                {soapRecord.assessment.clinicalImpression ||
                  "Belum ada asesmen."}
              </p>
              <p>
                <b>P · Rencana:</b>{" "}
                {soapRecord.plan.referralRecommendation ||
                  soapRecord.plan.firstAidAction ||
                  "Belum ada rencana."}
              </p>
            </div>
          )}
        </>
      ) : loading ? (
        <LoadingSkeleton variant="list" count={1} label="Memuat catatan SOAP" />
      ) : (
        <p className="hc-empty">Catatan SOAP akan muncul setelah disimpan.</p>
      )}
      <Link href={soapHref(soap)} className="hc-soap-more">
        Buka catatan lengkap {chevron}
      </Link>
    </section>
  );
}
