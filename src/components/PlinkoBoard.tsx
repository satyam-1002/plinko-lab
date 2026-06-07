'use client';

import { useEffect, useRef, useCallback } from 'react';
import { ROWS, BINS } from '@/lib/constants';

interface Props {
  decisions?: string[];
  dropColumn: number;
  muted: boolean;
  goldenBall: boolean;
  onLanded: (binIndex: number) => void;
}

const W = 520;
const H = 560;
const TOP_PAD = 40;
const BOTTOM_PAD = 60;
const PEG_R = 5;
const BALL_R = 10;

function getPegPositions() {
  const pegs: { x: number; y: number; row: number; col: number }[] = [];
  const rowH = (H - TOP_PAD - BOTTOM_PAD) / ROWS;

  for (let r = 0; r < ROWS; r++) {
    const cols = r + 1;
    const totalW = W * 0.85;
    const startX = (W - totalW * (cols / ROWS)) / 2;
    const gap = cols > 1 ? (totalW * (cols / ROWS)) / (cols - 1) : 0;

    for (let c = 0; c < cols; c++) {
      const x = cols === 1 ? W / 2 : startX + c * gap;
      const y = TOP_PAD + (r + 1) * rowH;
      pegs.push({ x, y, row: r, col: c });
    }
  }
  return pegs;
}

function getBinPositions() {
  const bins: { x: number; width: number }[] = [];
  const totalW = W * 0.85;
  const binW = totalW / BINS;
  const startX = (W - totalW) / 2;
  for (let b = 0; b < BINS; b++) {
    bins.push({ x: startX + b * binW, width: binW });
  }
  return bins;
}

// Confetti particles
interface Particle {
  x: number; y: number; vx: number; vy: number;
  color: string; size: number; life: number; maxLife: number;
}

// Audio context lazy init
let audioCtx: AudioContext | null = null;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  return audioCtx;
}

function playPegTick(muted: boolean) {
  if (muted) return;
  try {
    const ctx = getAudioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = 400 + Math.random() * 200;
    o.type = 'sine';
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    o.start(); o.stop(ctx.currentTime + 0.05);
  } catch { /* ignore */ }
}

function playCelebrate(muted: boolean, mult: number) {
  if (muted) return;
  try {
    const ctx = getAudioCtx();
    const freqs = mult >= 9 ? [523, 659, 784, 1047] : mult >= 4 ? [440, 554, 659] : [330, 392];
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.value = f;
      o.type = 'triangle';
      g.gain.setValueAtTime(0, ctx.currentTime + i * 0.1);
      g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + i * 0.1 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.3);
      o.start(ctx.currentTime + i * 0.1);
      o.stop(ctx.currentTime + i * 0.1 + 0.35);
    });
  } catch { /* ignore */ }
}

export default function PlinkoBoard({ decisions, dropColumn, muted, goldenBall, onLanded }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const particlesRef = useRef<Particle[]>([]);
  const runningRef = useRef(false);
  const pegs = useRef(getPegPositions());
  const bins = useRef(getBinPositions());
  const decisionRef = useRef<string[]>([]);
  const dropColRef = useRef(dropColumn);
  const mutedRef = useRef(muted);
  const goldenRef = useRef(goldenBall);

  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => { goldenRef.current = goldenBall; }, [goldenBall]);
  useEffect(() => { dropColRef.current = dropColumn; }, [dropColumn]);

  // Draw static board (pegs, bins)
  const drawBoard = useCallback((ctx: CanvasRenderingContext2D, highlightBin?: number) => {
    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, W * dpr, H * dpr);

    // Background
    ctx.fillStyle = '#0d0d16';
    ctx.fillRect(0, 0, W, H);

    // Grid lines subtle
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }

    // Pegs
    pegs.current.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, PEG_R, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fill();
      // Glow
      ctx.shadowColor = '#60a5fa';
      ctx.shadowBlur = 8;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // Bins
    const binColors = [
      '#f0c040','#e8b030','#d09020','#b87020','#906030','#7050a0','#4060c0',
      '#7050a0','#906030','#b87020','#d09020','#e8b030','#f0c040',
    ];
    const bH = BOTTOM_PAD - 10;
    bins.current.forEach((b, i) => {
      const active = highlightBin === i;
      ctx.fillStyle = active
        ? binColors[i] ?? '#888'
        : (binColors[i] ?? '#888') + '55';
      if (active) {
        ctx.shadowColor = binColors[i] ?? '#888';
        ctx.shadowBlur = 20;
      }
      ctx.fillRect(b.x + 2, H - bH, b.width - 4, bH);
      ctx.shadowBlur = 0;

      // Multiplier text
      ctx.fillStyle = active ? '#fff' : 'rgba(255,255,255,0.5)';
      ctx.font = `bold ${active ? 11 : 9}px 'Space Mono', monospace`;
      ctx.textAlign = 'center';
      const mult = [16,9,4,2,1.5,1.2,1,1.2,1.5,2,4,9,16][i];
      ctx.fillText(`${mult}x`, b.x + b.width / 2, H - bH / 2 + 4);
    });
    ctx.textAlign = 'left';
  }, []);

  // Animate ball along decisions
  const animateBall = useCallback((decisions: string[], dropCol: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rowH = (H - TOP_PAD - BOTTOM_PAD) / ROWS;
    const totalW = W * 0.85;
    const startX = W / 2; // always start center-ish for visual
    let startY = TOP_PAD - BALL_R;

    // Ball visual start x influenced by dropColumn
    const binPositions = bins.current;
    const dropBinX = binPositions[dropCol]?.x ?? W / 2;
    const dropBinW = binPositions[dropCol]?.width ?? 40;
    let ballX = dropBinX + dropBinW / 2;
    let ballY = startY;

    // Build waypoints from decisions
    const waypoints: { x: number; y: number; pegHit: boolean }[] = [{ x: ballX, y: ballY, pegHit: false }];
    let pos = 0;
    for (let r = 0; r < ROWS; r++) {
      const cols = r + 1;
      const rowStartX = (W - totalW * (cols / ROWS)) / 2;
      const gap = cols > 1 ? (totalW * (cols / ROWS)) / (cols - 1) : 0;
      const pegIdx = Math.min(pos, r);
      const pegX = cols === 1 ? W / 2 : rowStartX + pegIdx * gap;
      const pegY = TOP_PAD + (r + 1) * rowH;

      // Arc toward peg
      waypoints.push({ x: pegX, y: pegY, pegHit: true });

      const dec = decisions[r];
      if (dec === 'R') pos++;

      // Move to next side
      const nextPegIdx = Math.min(pos, r + 1);
      const nextCols = r + 2;
      const nextRowStartX = (W - totalW * (nextCols / ROWS)) / 2;
      const nextGap = nextCols > 1 ? (totalW * (nextCols / ROWS)) / (nextCols - 1) : 0;
      const nextX = nextCols === 1 ? W / 2 : nextRowStartX + nextPegIdx * nextGap;
      const nextY = pegY + rowH * 0.7;
      waypoints.push({ x: nextX, y: nextY, pegHit: false });
    }

    // Final bin
    const finalBin = bins.current[pos];
    waypoints.push({ x: finalBin.x + finalBin.width / 2, y: H - BOTTOM_PAD + 5, pegHit: false });

    let wpIdx = 0;
    let t = 0;
    const SPEED = 0.04;
    const hitPegs = new Set<number>();
    let finished = false;

    const particles = particlesRef.current;

    function spawnConfetti(cx: number, cy: number, count = 20) {
      const colors = ['#f0c040','#ff6b35','#60a5fa','#4ade80','#a78bfa','#f472b6'];
      for (let i = 0; i < count; i++) {
        particles.push({
          x: cx, y: cy,
          vx: (Math.random() - 0.5) * 6,
          vy: Math.random() * -8 - 2,
          color: colors[Math.floor(Math.random() * colors.length)],
          size: 3 + Math.random() * 5,
          life: 1, maxLife: 1,
        });
      }
    }

    function frame() {
      if (finished) return;

      drawBoard(ctx!, undefined);

      // Update particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.life -= 0.02;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
       ctx!.globalAlpha = p.life;
ctx!.fillStyle = p.color;
ctx!.fillRect(p.x, p.y, p.size, p.size);
ctx!.globalAlpha = 1;
      }

      // Interpolate along waypoints
      if (wpIdx < waypoints.length - 1) {
        const from = waypoints[wpIdx];
        const to = waypoints[wpIdx + 1];
        t = Math.min(t + SPEED, 1);

        // Ease in-out
        const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
        ballX = from.x + (to.x - from.x) * ease;
        ballY = from.y + (to.y - from.y) * ease;

        // Peg hit sound
        if (to.pegHit && t > 0.8 && !hitPegs.has(wpIdx + 1)) {
          hitPegs.add(wpIdx + 1);
          playPegTick(mutedRef.current);
          spawnConfetti(to.x, to.y, 4);
        }

        if (t >= 1) { wpIdx++; t = 0; }
      } else {
        finished = true;
        // Landing!
        drawBoard(ctx!, pos);
        spawnConfetti(ballX, ballY, 40);
        playCelebrate(mutedRef.current, [16,9,4,2,1.5,1.2,1,1.2,1.5,2,4,9,16][pos] ?? 1);
        onLanded(pos);
        // Keep particles going a bit
        let extraFrames = 60;
        const finishParticles = () => {
  drawBoard(ctx!, pos);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.3;
    p.life -= 0.015;

    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    ctx!.globalAlpha = p.life;
    ctx!.fillStyle = p.color;
    ctx!.fillRect(p.x, p.y, p.size, p.size);
    ctx!.globalAlpha = 1;
  }

  if (extraFrames-- > 0 || particles.length > 0) {
    animRef.current = requestAnimationFrame(finishParticles);
  }
};
        animRef.current = requestAnimationFrame(finishParticles);
        return;
      }

      // Draw ball
      const isGolden = goldenRef.current;
const gradient = ctx!.createRadialGradient(
  ballX - 3,
  ballY - 3,
  1,
  ballX,
  ballY,
  BALL_R
);
gradient.addColorStop(0, isGolden ? '#fff7aa' : '#ffffff');
gradient.addColorStop(1, isGolden ? '#f0c040' : '#60a5fa');

ctx!.beginPath();
ctx!.arc(ballX, ballY, BALL_R, 0, Math.PI * 2);
ctx!.fillStyle = gradient;
ctx!.shadowColor = isGolden ? '#f0c040' : '#60a5fa';
ctx!.shadowBlur = isGolden ? 20 : 12;
ctx!.fill();
ctx!.shadowBlur = 0;

      // Golden trail
      if (isGolden) {
        const trail = ctx!.createRadialGradient(ballX, ballY, 0, ballX, ballY, BALL_R * 2.5);

trail.addColorStop(0, 'rgba(240,192,64,0.3)');
trail.addColorStop(1, 'rgba(240,192,64,0)');

ctx!.beginPath();
ctx!.arc(ballX, ballY, BALL_R * 2.5, 0, Math.PI * 2);
ctx!.fillStyle = trail;
ctx!.fill();
      }

      animRef.current = requestAnimationFrame(frame);
    }

    animRef.current = requestAnimationFrame(frame);
  }, [drawBoard, onLanded]);

  // Draw idle board on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawBoard(ctx);
  }, [drawBoard]);

  // Start animation when decisions arrive
  useEffect(() => {
    if (!decisions || decisions.length === 0) return;
    cancelAnimationFrame(animRef.current);
    particlesRef.current = [];
    animateBall(decisions, dropColumn);
    return () => cancelAnimationFrame(animRef.current);
  }, [decisions, dropColumn, animateBall]);

  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: W, margin: '0 auto' }}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        style={{ width: '100%', height: 'auto', borderRadius: 12, border: '1px solid var(--border)' }}
      />
      {/* Drop column indicator */}
      <div style={{
        position: 'absolute',
        top: 8,
        left: `${(bins.current[dropColumn]?.x / W) * 100}%`,
        width: `${(bins.current[dropColumn]?.width / W) * 100}%`,
        height: 4,
        background: 'var(--accent)',
        borderRadius: 2,
        opacity: 0.8,
        transition: 'left .2s',
      }} />
    </div>
  );
}
