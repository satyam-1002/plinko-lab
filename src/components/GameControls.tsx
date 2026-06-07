'use client';

import { useState, useEffect } from 'react';
import type { RoundState } from './PlinkoGame';

interface Props {
  round: RoundState | null;
  loading: boolean;
  onCommit: () => void;
  onStart: (clientSeed: string, betCents: number, dropColumn: number) => void;
}

const COLUMN_LABELS = ['0','1','2','3','4','5','6','7','8','9','10','11','12'];

export default function GameControls({ round, loading, onCommit, onStart }: Props) {
  const [clientSeed, setClientSeed] = useState(() => `player-${Date.now()}`);
  const [betCents, setBetCents] = useState(100);
  const [dropColumn, setDropColumn] = useState(6);

  // Keyboard controls: arrows + space
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowLeft') setDropColumn(d => Math.max(0, d - 1));
      if (e.key === 'ArrowRight') setDropColumn(d => Math.min(12, d + 1));
      if (e.key === ' ') {
        e.preventDefault();
        if (round?.status === 'committed') {
          onStart(clientSeed, betCents, dropColumn);
        } else if (!round || round.status === 'idle' || round.status === 'revealed') {
          onCommit();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [round, clientSeed, betCents, dropColumn, onCommit, onStart]);

  const canStart = round?.status === 'committed';
  const canCommit = !round || round.status === 'idle' || round.status === 'revealed';

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontFamily: 'var(--font-head)', fontWeight: 700, fontSize: 16, letterSpacing: 1, color: 'var(--accent)' }}>
        GAME CONTROLS
      </div>

      {/* Drop Column */}
      <div>
        <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
          Drop Column ← →
        </label>
        <div style={{ display: 'flex', gap: 4 }}>
          {COLUMN_LABELS.map((_, i) => (
            <button
              key={i}
              onClick={() => setDropColumn(i)}
              style={{
                flex: 1, padding: '6px 0', fontSize: 10, fontFamily: 'var(--font-mono)',
                borderRadius: 4,
                background: dropColumn === i ? 'var(--accent)' : 'var(--bg3)',
                color: dropColumn === i ? '#000' : 'var(--muted)',
                border: `1px solid ${dropColumn === i ? 'var(--accent)' : 'var(--border)'}`,
                fontWeight: dropColumn === i ? 700 : 400,
                transition: 'all .15s',
              }}
            >
              {i}
            </button>
          ))}
        </div>
      </div>

      {/* Bet Amount */}
      <div>
        <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
          Bet Amount (¢)
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          {[50, 100, 250, 500, 1000].map(v => (
            <button
              key={v}
              onClick={() => setBetCents(v)}
              style={{
                flex: 1, padding: '6px 0', fontSize: 10, fontFamily: 'var(--font-mono)',
                borderRadius: 4,
                background: betCents === v ? 'var(--accent2)' : 'var(--bg3)',
                color: betCents === v ? '#fff' : 'var(--muted)',
                border: `1px solid ${betCents === v ? 'var(--accent2)' : 'var(--border)'}`,
                fontWeight: betCents === v ? 700 : 400,
                transition: 'all .15s',
              }}
            >
              {v}
            </button>
          ))}
        </div>
        <input
          type="number"
          value={betCents}
          onChange={e => setBetCents(Math.max(1, parseInt(e.target.value) || 1))}
          style={{ marginTop: 8, width: '100%', padding: '8px 12px' }}
          min={1}
        />
      </div>

      {/* Client Seed */}
      <div>
        <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
          Client Seed
        </label>
        <input
          type="text"
          value={clientSeed}
          onChange={e => setClientSeed(e.target.value)}
          style={{ width: '100%' }}
          placeholder="Your randomness contribution"
        />
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          onClick={onCommit}
          disabled={!canCommit || loading}
          style={{
            padding: '12px', borderRadius: 6, fontWeight: 700, fontSize: 14,
            fontFamily: 'var(--font-mono)',
            background: canCommit && !loading ? 'var(--accent)' : 'var(--bg3)',
            color: canCommit && !loading ? '#000' : 'var(--muted)',
            border: `1px solid ${canCommit ? 'var(--accent)' : 'var(--border)'}`,
            transition: 'all .2s',
            cursor: canCommit && !loading ? 'pointer' : 'not-allowed',
          }}
        >
          {loading && canCommit ? '⏳ Committing...' : '🎲 New Round (Commit)'}
        </button>

        <button
          onClick={() => onStart(clientSeed, betCents, dropColumn)}
          disabled={!canStart || loading || !clientSeed.trim()}
          style={{
            padding: '12px', borderRadius: 6, fontWeight: 700, fontSize: 14,
            fontFamily: 'var(--font-mono)',
            background: canStart && !loading ? 'var(--accent2)' : 'var(--bg3)',
            color: canStart && !loading ? '#fff' : 'var(--muted)',
            border: `1px solid ${canStart ? 'var(--accent2)' : 'var(--border)'}`,
            transition: 'all .2s',
            cursor: canStart && !loading ? 'pointer' : 'not-allowed',
          }}
        >
          {loading && canStart ? '⏳ Dropping...' : '⬇️ Drop Ball [SPACE]'}
        </button>
      </div>

      {/* Round Info */}
      {round && (
        <div style={{ background: 'var(--bg3)', borderRadius: 6, padding: 12, fontSize: 11, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <InfoRow label="Status" value={<StatusBadge status={round.status} />} />
          <InfoRow label="Commit" value={round.commitHex.slice(0, 20) + '…'} mono />
          <InfoRow label="Nonce" value={round.nonce} mono />
          {round.clientSeed && <InfoRow label="Client Seed" value={round.clientSeed} mono />}
          {round.pegMapHash && <InfoRow label="Peg Map Hash" value={round.pegMapHash.slice(0, 20) + '…'} mono />}
          {round.status === 'revealed' && (
            <>
              <InfoRow label="Server Seed" value={(round.serverSeed ?? '').slice(0, 20) + '…'} mono />
              <InfoRow label="Bin" value={`#${round.binIndex}`} />
              <InfoRow label="Payout" value={`${round.payoutMultiplier}x`} />
              <a
                href={`/verify?serverSeed=${round.serverSeed}&clientSeed=${round.clientSeed}&nonce=${round.nonce}&dropColumn=${round.dropColumn}&roundId=${round.roundId}`}
                style={{ display: 'block', textAlign: 'center', marginTop: 4, padding: '6px', background: 'rgba(96,165,250,.1)', borderRadius: 4, color: 'var(--blue)', fontSize: 11, border: '1px solid rgba(96,165,250,.3)' }}
                target="_blank"
              >
                ✅ Verify this round →
              </a>
            </>
          )}
        </div>
      )}

      <div style={{ fontSize: 10, color: 'var(--muted)', textAlign: 'center' }}>
        ← → arrows to change column • SPACE to drop
      </div>
    </div>
  );
}

function InfoRow({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
      <span style={{ color: 'var(--muted)' }}>{label}</span>
      <span style={{ fontFamily: mono ? 'var(--font-mono)' : undefined, color: 'var(--text)', wordBreak: 'break-all', textAlign: 'right', maxWidth: '60%' }}>
        {value}
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    idle: 'var(--muted)',
    committed: 'var(--blue)',
    playing: 'var(--accent)',
    revealed: 'var(--green)',
  };
  return (
    <span style={{
      background: `${colors[status] ?? 'var(--muted)'}22`,
      color: colors[status] ?? 'var(--muted)',
      border: `1px solid ${colors[status] ?? 'var(--muted)'}`,
      borderRadius: 4, padding: '1px 6px', fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
    }}>
      {status}
    </span>
  );
}
