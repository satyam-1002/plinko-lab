'use client';

interface LogEntry {
  roundId: string;
  binIndex: number;
  payoutMultiplier: number;
  betCents: number;
  dropColumn: number;
  createdAt: string;
}

export default function RoundLog({ entries }: { entries: LogEntry[] }) {
  if (entries.length === 0) {
    return (
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 20 }}>
        <div style={{ fontFamily: 'var(--font-head)', fontWeight: 700, fontSize: 16, letterSpacing: 1, color: 'var(--accent)', marginBottom: 12 }}>
          SESSION LOG
        </div>
        <div style={{ color: 'var(--muted)', fontSize: 12, textAlign: 'center', padding: '20px 0' }}>
          No rounds played yet
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 20 }}>
      <div style={{ fontFamily: 'var(--font-head)', fontWeight: 700, fontSize: 16, letterSpacing: 1, color: 'var(--accent)', marginBottom: 12 }}>
        SESSION LOG
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
        {entries.map((e, idx) => {
          const isEdge = e.binIndex <= 1 || e.binIndex >= 11;
          const isGood = e.payoutMultiplier >= 2;
          return (
            <div key={e.roundId + idx} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: 'var(--bg3)', borderRadius: 6, padding: '8px 10px',
              border: `1px solid ${isEdge ? 'rgba(240,192,64,.3)' : 'var(--border)'}`,
              fontSize: 11,
              animation: idx === 0 ? 'slideIn .3s ease' : undefined,
            }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{
                  background: isEdge ? 'var(--accent)' : isGood ? 'var(--accent2)' : 'var(--bg)',
                  color: isEdge || isGood ? '#000' : 'var(--muted)',
                  borderRadius: 4, padding: '2px 6px', fontWeight: 700, minWidth: 24, textAlign: 'center',
                }}>
                  {e.binIndex}
                </span>
                <span style={{ color: 'var(--muted)' }}>col {e.dropColumn}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ color: isGood ? 'var(--green)' : 'var(--muted)', fontWeight: 700 }}>
                  {e.payoutMultiplier}x
                </span>
                <a href={`/verify?roundId=${e.roundId}`} style={{ color: 'var(--blue)', fontSize: 10 }}>
                  verify
                </a>
              </div>
            </div>
          );
        })}
      </div>
      <style>{`@keyframes slideIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }`}</style>
    </div>
  );
}
