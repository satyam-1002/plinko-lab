'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import PlinkoBoard from './PlinkoBoard';
import GameControls from './GameControls';
import RoundLog from './RoundLog';
import { PAYOUT_TABLE } from '@/lib/constants';

export interface RoundState {
  roundId: string;
  commitHex: string;
  nonce: string;
  status: 'idle' | 'committed' | 'playing' | 'revealed';
  serverSeed?: string;
  clientSeed?: string;
  betCents?: number;
  dropColumn?: number;
  binIndex?: number;
  payoutMultiplier?: number;
  decisions?: string[];
  pegMap?: number[][];
  pegMapHash?: string;
}

interface LogEntry {
  roundId: string;
  binIndex: number;
  payoutMultiplier: number;
  betCents: number;
  dropColumn: number;
  createdAt: string;
}

export default function PlinkoGame() {
  const [round, setRound] = useState<RoundState | null>(null);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [balance, setBalance] = useState(10000); // start with 100 units (in cents)
  const [lastResult, setLastResult] = useState<{ win: boolean; amount: number } | null>(null);
  const [tiltMode, setTiltMode] = useState(false);
  const [dungeonMode, setDungeonMode] = useState(false);
  const [goldenBall, setGoldenBall] = useState(false);
  const lastThreeBins = useRef<number[]>([]);
  const secretBuffer = useRef('');
  const reducedMotion = useRef(false);

  // Check prefers-reduced-motion
  useEffect(() => {
    reducedMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Easter eggs: keyboard listener
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // T = tilt mode
      if (e.key === 't' || e.key === 'T') {
        setTiltMode(p => {
          const next = !p;
          document.body.classList.toggle('tilt', next);
          return next;
        });
      }

      // Secret "open sesame"
      secretBuffer.current = (secretBuffer.current + e.key).slice(-11);
      if (secretBuffer.current.toLowerCase() === 'open sesame') {
        setDungeonMode(p => {
          const next = !p;
          document.body.classList.toggle('dungeon', next);
          return next;
        });
        secretBuffer.current = '';
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const commit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/rounds/commit', { method: 'POST' });
      const data = await res.json();
      setRound({
        roundId: data.roundId,
        commitHex: data.commitHex,
        nonce: data.nonce,
        status: 'committed',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const startRound = useCallback(
    async (clientSeed: string, betCents: number, dropColumn: number) => {
      if (!round) return;
      if (betCents > balance) {
        alert('Insufficient balance!');
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`/api/rounds/${round.roundId}/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientSeed, betCents, dropColumn }),
        });
        const data = await res.json();
        setRound(r => r ? ({
          ...r,
          status: 'playing',
          clientSeed,
          betCents,
          dropColumn,
          binIndex: data.binIndex,
          payoutMultiplier: data.payoutMultiplier,
          decisions: data.decisions,
          pegMap: data.pegMap,
          pegMapHash: data.pegMapHash,
        }) : null);
        setBalance(b => b - betCents);
      } finally {
        setLoading(false);
      }
    },
    [round, balance],
  );

  const onBallLanded = useCallback(async (binIndex: number) => {
    if (!round?.roundId) return;
    // Reveal
    const res = await fetch(`/api/rounds/${round.roundId}/reveal`, { method: 'POST' });
    const data = await res.json();

    const mult = round.payoutMultiplier ?? 1;
    const bet = round.betCents ?? 100;
    const won = Math.floor(bet * mult);
    setBalance(b => b + won);
    const profit = won - bet;
    setLastResult({ win: profit >= 0, amount: profit });

    setRound(r => r ? ({ ...r, status: 'revealed', serverSeed: data.serverSeed }) : null);

    // Update last 3 bins for golden ball
    lastThreeBins.current = [...lastThreeBins.current, binIndex].slice(-3);
    if (lastThreeBins.current.length === 3 && lastThreeBins.current.every(b => b === 6)) {
      setGoldenBall(true);
    } else {
      setGoldenBall(false);
    }

    // Add to log
    setLog(l => [
      {
        roundId: round.roundId,
        binIndex,
        payoutMultiplier: mult,
        betCents: bet,
        dropColumn: round.dropColumn ?? 6,
        createdAt: new Date().toISOString(),
      },
      ...l.slice(0, 19),
    ]);
  }, [round]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{
        borderBottom: '1px solid var(--border)',
        padding: '12px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'var(--bg2)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 24, fontFamily: 'var(--font-head)', fontWeight: 800, color: 'var(--accent)', letterSpacing: '-1px' }}>
            ◉ PLINKO LAB
          </span>
          <span style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--font-mono)', border: '1px solid var(--border)', padding: '2px 6px', borderRadius: 4 }}>
            PROVABLY FAIR
          </span>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
            ¢{balance.toLocaleString()}
          </span>
          <button
            onClick={() => setMuted(m => !m)}
            style={{ background: 'var(--bg3)', color: muted ? 'var(--muted)' : 'var(--accent)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 12px', fontSize: 14 }}
            title="Toggle sound"
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <a href="/verify" style={{ fontSize: 12, color: 'var(--blue)', border: '1px solid var(--border)', padding: '6px 12px', borderRadius: 6 }}>
            Verify →
          </a>
        </div>
      </header>

      {/* Hint bar */}
      <div style={{ background: 'var(--bg3)', borderBottom: '1px solid var(--border)', padding: '6px 24px', fontSize: 11, color: 'var(--muted)', display: 'flex', gap: 24 }}>
        <span>Press <kbd style={{ background: 'var(--bg2)', padding: '1px 5px', borderRadius: 3, border: '1px solid var(--border)' }}>T</kbd> for TILT mode</span>
        <span>Type <kbd style={{ background: 'var(--bg2)', padding: '1px 5px', borderRadius: 3, border: '1px solid var(--border)' }}>open sesame</kbd> for dungeon theme</span>
        {goldenBall && <span style={{ color: 'var(--accent)' }}>✨ GOLDEN BALL unlocked! Three center hits in a row!</span>}
        {tiltMode && <span style={{ color: 'var(--accent2)' }}>⚡ TILT MODE ACTIVE</span>}
        {dungeonMode && <span style={{ color: 'var(--accent)' }}>🕯️ DUNGEON MODE ACTIVE</span>}
      </div>

      <main style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 0, maxWidth: 1200, margin: '0 auto', width: '100%', padding: '24px 16px', alignItems: 'start' }}>
        {/* Board section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Last result flash */}
          {lastResult && (
            <div style={{
              background: lastResult.win ? 'rgba(74,222,128,.15)' : 'rgba(248,113,113,.15)',
              border: `1px solid ${lastResult.win ? 'var(--green)' : 'var(--red)'}`,
              borderRadius: 8, padding: '10px 16px',
              color: lastResult.win ? 'var(--green)' : 'var(--red)',
              fontWeight: 700, fontSize: 14, textAlign: 'center',
            }}>
              {lastResult.win ? `+¢${lastResult.amount.toLocaleString()} WIN` : `-¢${Math.abs(lastResult.amount).toLocaleString()} LOSS`}
            </div>
          )}

          <div className="plinko-board-wrap">
            <PlinkoBoard
              decisions={round?.status === 'playing' ? round.decisions : undefined}
              dropColumn={round?.dropColumn ?? 6}
              muted={muted}
              goldenBall={goldenBall}
              onLanded={onBallLanded}
            />
          </div>

          {/* Payout table */}
          <PayoutTable />
        </div>

        {/* Controls & log */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <GameControls
            round={round}
            loading={loading}
            onCommit={commit}
            onStart={startRound}
          />
          <RoundLog entries={log} />
        </div>
      </main>
    </div>
  );
}

function PayoutTable() {
  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 10, letterSpacing: 1, textTransform: 'uppercase' }}>Payout Table</div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {PAYOUT_TABLE.map((mult, i) => (
          <div key={i} style={{
            flex: '1 1 0',
            minWidth: 36,
            textAlign: 'center',
            padding: '4px 2px',
            borderRadius: 4,
            background: i === 0 || i === 12 ? 'rgba(240,192,64,.25)' :
                        i === 1 || i === 11 ? 'rgba(240,192,64,.15)' :
                        i === 6 ? 'rgba(96,165,250,.1)' : 'var(--bg3)',
            color: i === 0 || i === 12 ? 'var(--accent)' :
                   i === 1 || i === 11 ? 'var(--accent)' :
                   i === 6 ? 'var(--blue)' : 'var(--muted)',
            fontSize: 11,
            fontWeight: 700,
          }}>
            <div style={{ fontSize: 9, color: 'var(--muted)' }}>{i}</div>
            {mult}x
          </div>
        ))}
      </div>
    </div>
  );
}
