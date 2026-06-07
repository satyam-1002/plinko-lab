'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

interface VerifyResult {
  commitHex: string;
  combinedSeed: string;
  pegMapHash: string;
  binIndex: number;
  decisions: string[];
  match: boolean | null;
  storedRound?: {
    id: string;
    binIndex: number;
    commitHex: string;
    pegMapHash: string;
  } | null;
}

const TEST_VECTOR = {
  serverSeed: 'b2a5f3f32a4d9c6ee7a8c1d33456677890abcdeffedcba0987654321ffeeddcc',
  clientSeed: 'candidate-hello',
  nonce: '42',
  dropColumn: '6',
};

function VerifierForm() {
  const params = useSearchParams();
  const [form, setForm] = useState({
    serverSeed: params.get('serverSeed') ?? '',
    clientSeed: params.get('clientSeed') ?? '',
    nonce: params.get('nonce') ?? '',
    dropColumn: params.get('dropColumn') ?? '6',
    roundId: params.get('roundId') ?? '',
  });
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Auto-verify if params provided
  useEffect(() => {
    if (params.get('serverSeed') || params.get('roundId')) {
      handleVerify();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const loadTestVector = () => setForm(f => ({ ...f, ...TEST_VECTOR }));

  const handleVerify = async () => {
    if (!form.serverSeed || !form.nonce) {
      setError('serverSeed and nonce are required');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        serverSeed: form.serverSeed,
        clientSeed: form.clientSeed,
        nonce: form.nonce,
        dropColumn: form.dropColumn,
        ...(form.roundId ? { roundId: form.roundId } : {}),
      });
      const res = await fetch(`/api/verify?${qs}`);
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Verification failed'); return; }
      setResult(data);
    } catch (e) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  const PAYOUT = [16,9,4,2,1.5,1.2,1,1.2,1.5,2,4,9,16];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '0 0 60px' }}>
      {/* Header */}
      <header style={{ borderBottom: '1px solid var(--border)', padding: '12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg2)', position: 'sticky', top: 0, zIndex: 10 }}>
        <a href="/" style={{ fontFamily: 'var(--font-head)', fontWeight: 800, fontSize: 20, color: 'var(--accent)', letterSpacing: '-1px', textDecoration: 'none' }}>
          ← PLINKO LAB
        </a>
        <span style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: 2 }}>PROVABLY FAIR VERIFIER</span>
      </header>

      <div style={{ maxWidth: 800, margin: '40px auto', padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Explanation */}
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 20 }}>
          <h1 style={{ fontFamily: 'var(--font-head)', fontSize: 24, fontWeight: 800, color: 'var(--accent)', marginBottom: 12 }}>
            Round Verifier
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 13, lineHeight: 1.7, marginBottom: 12 }}>
            Each round uses a <strong style={{color:'var(--text)'}}>commit-reveal protocol</strong>. Before you drop,
            we publish a <code style={{color:'var(--blue)'}}>commitHex = SHA256(serverSeed:nonce)</code>.
            You provide your <code style={{color:'var(--blue)'}}>clientSeed</code>.
            After the drop, we reveal <code style={{color:'var(--blue)'}}>serverSeed</code> so you can
            recompute everything independently.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            {[
              { label: 'Hash', value: 'SHA-256' },
              { label: 'PRNG', value: 'xorshift32' },
              { label: 'Seed', value: 'First 4 bytes big-endian' },
            ].map(item => (
              <div key={item.label} style={{ background: 'var(--bg3)', borderRadius: 6, padding: '10px 14px' }}>
                <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 4 }}>{item.label}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Form */}
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>Inputs</h2>
            <button
              onClick={loadTestVector}
              style={{ fontSize: 11, background: 'var(--bg3)', color: 'var(--blue)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 10px', cursor: 'pointer' }}
            >
              Load Test Vector
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              { key: 'serverSeed', label: 'Server Seed (revealed after round)', placeholder: 'hex string...' },
              { key: 'clientSeed', label: 'Client Seed', placeholder: 'your seed...' },
              { key: 'nonce', label: 'Nonce', placeholder: '42' },
              { key: 'dropColumn', label: 'Drop Column (0-12)', placeholder: '6' },
              { key: 'roundId', label: 'Round ID (optional, for DB match)', placeholder: 'cuid...' },
            ].map(({ key, label, placeholder }) => (
              <div key={key}>
                <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</label>
                <input
                  type="text"
                  value={(form as any)[key]}
                  onChange={set(key)}
                  placeholder={placeholder}
                  style={{ width: '100%', fontFamily: 'var(--font-mono)', fontSize: 12 }}
                />
              </div>
            ))}
          </div>

          {error && (
            <div style={{ marginTop: 12, padding: '8px 12px', background: 'rgba(248,113,113,.1)', border: '1px solid var(--red)', borderRadius: 6, color: 'var(--red)', fontSize: 12 }}>
              {error}
            </div>
          )}

          <button
            onClick={handleVerify}
            disabled={loading}
            style={{ marginTop: 16, width: '100%', padding: '12px', borderRadius: 6, fontWeight: 700, fontSize: 14, fontFamily: 'var(--font-mono)', background: 'var(--accent)', color: '#000', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1 }}
          >
            {loading ? '⏳ Verifying...' : '🔍 Verify Round'}
          </button>
        </div>

        {/* Results */}
        {result && (
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>Results</h2>

            {result.match !== null && (
              <div style={{
                padding: '12px 16px', borderRadius: 8,
                background: result.match ? 'rgba(74,222,128,.1)' : 'rgba(248,113,113,.1)',
                border: `1px solid ${result.match ? 'var(--green)' : 'var(--red)'}`,
                display: 'flex', alignItems: 'center', gap: 12, fontSize: 14, fontWeight: 700,
                color: result.match ? 'var(--green)' : 'var(--red)',
              }}>
                <span style={{ fontSize: 24 }}>{result.match ? '✅' : '❌'}</span>
                <div>
                  {result.match ? 'Round verified! All outputs match stored record.' : 'Mismatch detected! Outputs do not match stored round.'}
                  {result.storedRound && (
                    <div style={{ fontSize: 11, fontWeight: 400, marginTop: 4, opacity: 0.8 }}>
                      Round #{result.storedRound.id.slice(0, 12)}… — Stored bin: {result.storedRound.binIndex} | Computed bin: {result.binIndex}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Hash outputs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { label: 'commitHex = SHA256(serverSeed:nonce)', value: result.commitHex },
                { label: 'combinedSeed = SHA256(serverSeed:clientSeed:nonce)', value: result.combinedSeed },
                { label: 'pegMapHash = SHA256(JSON(pegMap))', value: result.pegMapHash },
              ].map(({ label, value }) => (
                <div key={label} style={{ background: 'var(--bg3)', borderRadius: 6, padding: '10px 14px' }}>
                  <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 4 }}>{label}</div>
                  <code style={{ fontSize: 11, color: 'var(--blue)', wordBreak: 'break-all' }}>{value}</code>
                </div>
              ))}
            </div>

            {/* Bin result */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ background: 'var(--bg3)', borderRadius: 6, padding: '14px', textAlign: 'center' }}>
                <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 6 }}>FINAL BIN</div>
                <div style={{ fontSize: 40, fontWeight: 800, fontFamily: 'var(--font-head)', color: 'var(--accent)' }}>
                  {result.binIndex}
                </div>
              </div>
              <div style={{ background: 'var(--bg3)', borderRadius: 6, padding: '14px', textAlign: 'center' }}>
                <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 6 }}>PAYOUT MULTIPLIER</div>
                <div style={{ fontSize: 40, fontWeight: 800, fontFamily: 'var(--font-head)', color: 'var(--green)' }}>
                  {PAYOUT[result.binIndex]}x
                </div>
              </div>
            </div>

            {/* Path replay */}
            <div>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>Ball Path (L=Left, R=Right)</div>
              <PathReplay decisions={result.decisions} binIndex={result.binIndex} />
            </div>
          </div>
        )}

        {/* Test vector info */}
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 20, fontSize: 12 }}>
          <h3 style={{ fontFamily: 'var(--font-head)', fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Reference Test Vector</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              ['serverSeed', 'b2a5f3f32a4d9c6ee7a8c1d33456677890abcdeffedcba0987654321ffeeddcc'],
              ['clientSeed', 'candidate-hello'],
              ['nonce', '42'],
              ['dropColumn', '6'],
              ['commitHex', 'bb9acdc67f3f18f3345236a01f0e5072596657a9005c7d8a22cff061451a6b34'],
              ['combinedSeed', 'e1dddf77de27d395ea2be2ed49aa2a59bd6bf12ee8d350c16c008abd406c07e0'],
              ['Expected binIndex', '6 (center)'],
            ].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', gap: 12, background: 'var(--bg3)', borderRadius: 4, padding: '6px 10px' }}>
                <span style={{ color: 'var(--muted)', minWidth: 120 }}>{k}</span>
                <code style={{ color: 'var(--blue)', wordBreak: 'break-all', fontSize: 11 }}>{v}</code>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PathReplay({ decisions, binIndex }: { decisions: string[]; binIndex: number }) {
  const ROWS = 12;
  return (
    <div style={{ background: 'var(--bg3)', borderRadius: 6, padding: 16, fontFamily: 'var(--font-mono)', fontSize: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {decisions.map((d, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9, color: 'var(--muted)' }}>R{i}</span>
            <span style={{
              padding: '3px 8px', borderRadius: 4, fontWeight: 700,
              background: d === 'L' ? 'rgba(96,165,250,.2)' : 'rgba(240,192,64,.2)',
              color: d === 'L' ? 'var(--blue)' : 'var(--accent)',
              border: `1px solid ${d === 'L' ? 'rgba(96,165,250,.4)' : 'rgba(240,192,64,.4)'}`,
            }}>
              {d}
            </span>
          </div>
        ))}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <span style={{ fontSize: 9, color: 'var(--muted)' }}>BIN</span>
          <span style={{ padding: '3px 8px', borderRadius: 4, fontWeight: 700, background: 'rgba(74,222,128,.2)', color: 'var(--green)', border: '1px solid rgba(74,222,128,.4)' }}>
            {binIndex}
          </span>
        </div>
      </div>
      <div style={{ marginTop: 8, color: 'var(--muted)', fontSize: 11 }}>
        {decisions.filter(d => d === 'L').length}L + {decisions.filter(d => d === 'R').length}R = bin {binIndex}
      </div>
    </div>
  );
}

export default function VerifierClient() {
  return (
    <Suspense fallback={<div style={{ color: 'var(--text)', padding: 40 }}>Loading verifier…</div>}>
      <VerifierForm />
    </Suspense>
  );
}
