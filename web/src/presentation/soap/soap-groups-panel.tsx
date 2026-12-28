'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { validateSoapGroupName } from '@/domain/soap/soap-group-rules';
import type { useSoapGroups } from './use-soap-groups';
import { SoapGroupCard } from './soap-group-card';
import { SoapGroupRecordRow } from './soap-group-record-row';

export interface SoapGroupsPanelProps {
  groups: ReturnType<typeof useSoapGroups>;
  /** Isi dokumen SOAP lengkap yang dibuka dari baris catatan. */
  renderRecordDetail?: (recordId: string) => ReactNode;
}

/** Panel grup catatan SOAP: buat grup, ganti nama, dan kelompokkan rekam yang belum punya grup. */
export function SoapGroupsPanel({ groups, renderRecordDetail }: SoapGroupsPanelProps) {
  const [newGroupName, setNewGroupName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateSoapGroupName(newGroupName);
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError(null);
    setIsCreating(true);
    const ok = await groups.createGroup(newGroupName);
    setIsCreating(false);
    if (ok) setNewGroupName('');
  }

  if (groups.isLoading && groups.groups.length === 0 && groups.ungrouped.length === 0) {
    return <LoadingSkeleton variant="page" label="Memuat grup catatan" />;
  }

  return (
    <section aria-labelledby="soap-groups-heading" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 id="soap-groups-heading" className="text-base font-extrabold text-navy-900">Grup Catatan</h2>
          <p className="text-xs text-text-muted">Kelompokkan catatan per keluhan, misalnya “Luka jatuh”.</p>
        </div>
        <form onSubmit={handleCreate} className="flex gap-2">
          <label htmlFor="soap-new-group" className="sr-only">Nama grup baru</label>
          <input
            id="soap-new-group"
            value={newGroupName}
            maxLength={80}
            placeholder="Nama grup baru"
            onChange={(event) => setNewGroupName(event.target.value)}
            className="min-h-11 rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs text-navy-900 outline-none focus:border-sky-500"
          />
          <button type="submit" disabled={isCreating} className="min-h-11 rounded-xl bg-navy-700 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50">
            {isCreating ? <><BusySkeleton /> Membuat…</> : '+ Buat grup'}
          </button>
        </form>
      </div>

      {(formError || groups.errorMessage) && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <span>{formError ?? groups.errorMessage}</span>
          <button type="button" onClick={() => { setFormError(null); groups.dismissError(); }} className="px-2 font-bold text-amber-800">✕</button>
        </div>
      )}

      {groups.groups.map((group) => (
        <SoapGroupCard
          key={group.id}
          group={group}
          allGroups={groups.groups}
          onRename={groups.renameGroup}
          onRenameRecord={groups.renameRecord}
          onMoveRecord={groups.moveRecord}
          onDeleteRecord={groups.deleteRecord}
          onDeleteGroup={groups.deleteGroup}
          renderRecordDetail={renderRecordDetail}
        />
      ))}

      {groups.ungrouped.length > 0 && (
        <article aria-label="Catatan belum dikelompokkan" className="rounded-2xl border border-dashed border-sky-300 bg-white p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-navy-900">
            Belum dikelompokkan <span className="text-xs font-semibold text-text-muted">({groups.ungrouped.length} catatan)</span>
          </h3>
          <ul className="space-y-2">
            {groups.ungrouped.map((record) => (
              <SoapGroupRecordRow
                key={record.recordId}
                record={record}
                targets={groups.groups}
                onRename={(title) => groups.renameRecord(record.recordId, title)}
                onMove={(target) => groups.moveRecord(record.recordId, target)}
                onDelete={() => groups.deleteRecord(record.recordId)}
                renderDetail={renderRecordDetail}
              />
            ))}
          </ul>
        </article>
      )}
    </section>
  );
}
