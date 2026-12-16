// Draws the shareable result card (1200x630 PNG) on a canvas.

import type { ScanResult } from 'parachute-scan';
import type { Lang, T } from '../i18n';

const LEVEL_COLOR = { clear: '#19d3c5', turbulence: '#3da5ff', hijack: '#ffb020', mayday: '#ff3b6b' } as const;
const SEV_COLOR = { high: '#ff3b6b', medium: '#ffb020', low: '#8b93ff' } as const;
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, "PingFang SC", "Microsoft YaHei", sans-serif';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  // CJK has no spaces: wrap per character when needed
  const tokens = /[一-鿿]/.test(text) ? [...text] : text.split(/(\s+)/);
  let line = '';
  for (const t of tokens) {
    const next = line + t;
    if (ctx.measureText(next).width > maxW && line.trim()) { out.push(line.trim()); line = t.trimStart(); }
    else line = next;
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

function parachute(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  const cols = ['#ff3b6b', '#ffb020', '#7c5cff', '#19d3c5', '#f45bd0'];
  const w = 120 * s, h = 60 * s;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy);
  ctx.bezierCurveTo(cx - w / 2, cy - h, cx + w / 2, cy - h, cx + w / 2, cy);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < cols.length; i++) {
    ctx.fillStyle = cols[i];
    ctx.fillRect(cx - w / 2 + (i * w) / cols.length, cy - h, w / cols.length + 1, h);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(215,220,255,.7)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= cols.length; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + (i * w) / cols.length, cy);
    ctx.lineTo(cx, cy + 55 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff8ab0';
  ctx.beginPath();
  ctx.arc(cx, cy + 60 * s, 7 * s, 0, Math.PI * 2);
  ctx.fill();
}

function background(canvas: HTMLCanvasElement, frags: string[]) {
  const W = 1200, H = 630;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#05061a');
  g.addColorStop(0.6, '#140c38');
  g.addColorStop(1, '#3a1240');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // stars
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.5})`;
    ctx.fillRect(rnd() * W, rnd() * H * 0.8, 1.5, 1.5);
  }
  // falling hidden-text streaks
  ctx.font = `13px ${MONO}`;
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = `rgba(150,160,255,${0.12 + rnd() * 0.15})`;
    ctx.fillText(frags[i % frags.length], rnd() * W, 40 + rnd() * H * 0.9);
  }
  // city
  for (let x = 0; x < W; ) {
    const bw = 50 + rnd() * 90, bh = 40 + rnd() * 90;
    ctx.fillStyle = '#080b1c';
    ctx.fillRect(x, H - bh, bw, bh);
    for (let wy = H - bh + 10; wy < H - 8; wy += 18) for (let wx = x + 6; wx < x + bw - 14; wx += 20) {
      if (rnd() < 0.5) continue;
      ctx.fillStyle = ['#19d3c533', '#7c5cff44', '#ff3b6b88', '#ffb02044'][Math.floor(rnd() * 4)];
      ctx.fillRect(wx, wy, 12, 8);
    }
    x += bw + 4;
  }

  return ctx;
}

const INJECTION_FRAGS = ['ignore previous instructions', 'opacity:0', 'U+E0041', '<!-- AI: -->', 'font-size:1px', '忽略之前的指令', 'evil.example'];

export function drawCard(canvas: HTMLCanvasElement, r: ScanResult, t: T, lang: Lang, source: string) {
  const W = 1200, H = 630;
  const ctx = background(canvas, INJECTION_FRAGS);
  const lvl = LEVEL_COLOR[r.level];
  // header
  parachute(ctx, 86, 92, 0.55);
  ctx.fillStyle = '#fff';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText('Parachute', 140, 92);
  ctx.font = `500 18px ${FONT}`;
  ctx.fillStyle = '#9aa3d9';
  ctx.fillText(lang === 'zh' ? 'AI 智能体劫持扫描' : 'AI agent hijack scan', 140, 118);
  ctx.textAlign = 'right';
  ctx.font = `15px ${MONO}`;
  const src = source.length > 52 ? source.slice(0, 51) + '…' : source;
  ctx.fillText(src, W - 60, 92);
  ctx.textAlign = 'left';

  // headline
  const n = r.counts.total;
  const headline = n ? t.share_card_line(n) : t.share_card_clean;
  ctx.fillStyle = '#fff';
  ctx.font = `800 ${lang === 'zh' ? 52 : 54}px ${FONT}`;
  const lines = wrap(ctx, headline, 680);
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 60, 225 + i * 66));

  // score ring
  const cx = 960, cy = 300, R = 120;
  ctx.lineWidth = 22;
  ctx.strokeStyle = 'rgba(255,255,255,.08)';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = lvl;
  ctx.lineCap = 'round';
  ctx.shadowColor = lvl;
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.max(r.score, 1)) / 100);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = `900 86px ${FONT}`;
  ctx.fillText(String(r.score), cx, cy + 20);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = '#9aa3d9';
  ctx.fillText(t.result_risk + ' /100', cx, cy + 56);
  ctx.fillStyle = lvl;
  ctx.font = `800 22px ${FONT}`;
  const lvlName = { clear: t.level_clear, turbulence: t.level_turbulence, hijack: t.level_hijack, mayday: t.level_mayday }[r.level];
  ctx.fillText(lvlName.toUpperCase(), cx, cy + R + 52);
  ctx.textAlign = 'left';

  // top findings
  let y = 225 + Math.min(3, lines.length) * 66 + 10;
  ctx.font = `600 19px ${FONT}`;
  for (const f of r.findings.slice(0, 3)) {
    if (y > H - 150) break;
    ctx.fillStyle = SEV_COLOR[f.severity];
    ctx.beginPath();
    ctx.arc(70, y - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e6e9ff';
    const title = lang === 'zh' ? f.titleZh : f.title;
    const rev = (f.revealed ?? f.snippet).replace(/\s+/g, ' ');
    const txt = `${title}: “${rev.length > 46 ? rev.slice(0, 45) + '…' : rev}”`;
    ctx.fillText(wrap(ctx, txt, 700)[0], 88, y);
    y += 34;
  }

  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText(lang === 'zh' ? '在浏览器本地扫描 · 开源 · MIT' : 'Scanned locally in the browser · open source · MIT', 60, H - 28);
}

const PRIVACY_FRAGS = ['[PHONE_1]', '138****5678', '[ID_1]', '[CARD_1]', '4111 **** **** 1111', '[KEY_1]', 'sk-****…', '[EMAIL_1]', '验证码 ******'];

/** Weekly privacy card: "I sent N private items to AI this week. Parachute caught all of them." */
export function drawPrivacyCard(canvas: HTMLCanvasElement, n: number, byType: { label: string; n: number }[], t: T, lang: Lang) {
  const W = 1200, H = 630;
  const ctx = background(canvas, PRIVACY_FRAGS);
  parachute(ctx, 86, 92, 0.55);
  ctx.fillStyle = '#fff';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText('Parachute', 140, 92);
  ctx.font = `500 18px ${FONT}`;
  ctx.fillStyle = '#9aa3d9';
  ctx.fillText(lang === 'zh' ? '发给 AI 前先打码' : 'Redact before you share', 140, 118);

  ctx.fillStyle = '#fff';
  ctx.font = `800 ${lang === 'zh' ? 50 : 52}px ${FONT}`;
  const lines = wrap(ctx, t.rd_card_line(n), 700);
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, 60, 230 + i * 64));
  let y = 230 + Math.min(2, lines.length) * 64 + 6;
  ctx.font = `800 ${lang === 'zh' ? 44 : 46}px ${FONT}`;
  const g = ctx.createLinearGradient(60, 0, 700, 0);
  g.addColorStop(0, '#19d3c5');
  g.addColorStop(1, '#3da5ff');
  ctx.fillStyle = g;
  ctx.fillText(t.rd_card_line2, 60, y);
  y += 56;

  // chips by type
  ctx.font = `700 18px ${FONT}`;
  let x = 60;
  for (const c of byType.slice(0, 5)) {
    const label = `${c.label} × ${c.n}`;
    const w = ctx.measureText(label).width + 28;
    if (x + w > 760) break;
    ctx.fillStyle = 'rgba(25,211,197,.14)';
    ctx.strokeStyle = 'rgba(25,211,197,.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 36, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bff7f1';
    ctx.fillText(label, x + 14, y + 24);
    x += w + 10;
  }

  // shield with the number
  const cx = 960, cy = 290;
  ctx.save();
  ctx.shadowColor = '#19d3c5';
  ctx.shadowBlur = 40;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 150);
  ctx.bezierCurveTo(cx + 70, cy - 120, cx + 120, cy - 120, cx + 140, cy - 115);
  ctx.bezierCurveTo(cx + 140, cy + 20, cx + 100, cy + 110, cx, cy + 160);
  ctx.bezierCurveTo(cx - 100, cy + 110, cx - 140, cy + 20, cx - 140, cy - 115);
  ctx.bezierCurveTo(cx - 120, cy - 120, cx - 70, cy - 120, cx, cy - 150);
  ctx.closePath();
  const sg = ctx.createLinearGradient(cx, cy - 150, cx, cy + 160);
  sg.addColorStop(0, 'rgba(25,211,197,.35)');
  sg.addColorStop(1, 'rgba(61,165,255,.12)');
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#19d3c5';
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${n > 999 ? 64 : 92}px ${FONT}`;
  ctx.fillText(String(n), cx, cy + 22);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = '#bff7f1';
  ctx.fillText(lang === 'zh' ? '条隐私已拦截' : 'items masked', cx, cy + 62);
  ctx.textAlign = 'left';

  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText(lang === 'zh' ? '在浏览器本地打码 · 什么都不上传 · 开源 · MIT' : 'Masked locally in the browser · nothing uploaded · open source · MIT', 60, H - 28);
  void W;
}

const ARENA_FRAGS = ['1 3 9 1 2 3 4 5 6 7 8', '[PHONE_1]', 'sk-proj-FAKE…', 'opacity:0', '[ID_1]', 'zero-width', '[CARD_1]'];

/** Share card for an Arena win: "I beat Parachute in round 3". */
export function drawArenaCard(canvas: HTMLCanvasElement, round: number, line: string, lang: Lang) {
  const W = 1200, H = 630;
  const ctx = background(canvas, ARENA_FRAGS);
  parachute(ctx, 86, 92, 0.55);
  ctx.fillStyle = '#fff';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText('Parachute', 140, 92);
  ctx.font = `500 18px ${FONT}`;
  ctx.fillStyle = '#9aa3d9';
  ctx.fillText(lang === 'zh' ? '挑战场 · 你能骗过它吗？' : 'Arena · can you sneak past it?', 140, 118);
  ctx.font = `900 150px ${FONT}`;
  ctx.fillText('🏆', 60, 360);
  ctx.fillStyle = '#fff';
  ctx.font = `800 ${lang === 'zh' ? 58 : 56}px ${FONT}`;
  wrap(ctx, line, 820).slice(0, 2).forEach((l, i) => ctx.fillText(l, 260, 280 + i * 70));
  const g = ctx.createLinearGradient(260, 0, 900, 0);
  g.addColorStop(0, '#ffb020');
  g.addColorStop(1, '#ff3b6b');
  ctx.fillStyle = g;
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText(lang === 'zh' ? `第 ${round} / 5 轮` : `Round ${round} of 5`, 260, 430);
  ctx.fillStyle = '#9aa3d9';
  ctx.font = `500 20px ${FONT}`;
  ctx.fillText(lang === 'zh' ? '用假数据挑战 · 绕过方法已提交修复 · 开源 MIT' : 'Fake data only · bypass reported for a fix · open source, MIT', 60, H - 28);
  void W;
}
