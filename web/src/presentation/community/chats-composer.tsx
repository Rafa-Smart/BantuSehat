'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type { ChatsScreenState } from './use-chats-screen';

export function ChatsComposer({ chats }: { chats: ChatsScreenState }) {
  const { body, busy, canSend, submit, changeBody } = chats;

  return (
        <form onSubmit={(event) => void submit(event)} className="chats-composer">
          <label htmlFor="dm-body" className="sr-only">Tulis pesan</label>
          <textarea
            id="dm-body"
            value={body}
            onChange={(event) => changeBody(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            disabled={!canSend || busy}
            maxLength={2000}
            rows={1}
            placeholder={canSend ? 'Tulis pesan…' : 'Pesan tidak dapat dikirim'}
          />
          <button type="submit" disabled={!canSend || busy || !body.trim()} aria-label={busy ? 'Mengirim pesan' : 'Kirim pesan'}>
            {busy ? <><BusySkeleton /> Mengirim…</> : <><span>Kirim</span><span aria-hidden="true">↗</span></>}
          </button>
        </form>
  );
}
