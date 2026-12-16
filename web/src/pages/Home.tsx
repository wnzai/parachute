import { useEffect, useRef, useState } from 'preact/hooks';
import { useSite } from '../site-i18n';
import { baseOf } from '../i18n';
import { detectPlatform } from '../lib/platform';
import BENCH from '../bench-summary.json';

// Every value in the demo chat is fake (test card, made-up ID, 555 number).
const FAKE = { phone: '138 1234 5678', id: '110105199003071239', card: '4111 1111 1111 1111' };

/** A chat screenshot drawn in HTML. The masked copy sits on top and is
 *  revealed up to the slider; it moves by itself until the visitor drags. */
export function BeforeAfter() {
  const [, s] = useSite();
  const [pos, setPos] = useState(50);
  const [auto, setAuto] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!auto || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let t = 0;
    const id = setInterval(() => { t += 0.035; setPos(50 - 36 * Math.sin(t)); }, 40);
    return () => clearInterval(id);
  }, [auto]);
  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  const chat = (masked: boolean) => {
    // same text in both layers, so bubbles line up; the masked layer lays a bar over it
    const v = (real: string, tag: string) => <span class={masked ? 'ba-real masked' : 'ba-real'}>{real}{masked && <span class="ba-bar">{tag}</span>}</span>;
    return (
      <div class="ba-chat">
        <div class="ba-title">💬 {s.ba.chatTitle}</div>
        <div class="ba-msg them">{s.ba.msg1}</div>
        <div class="ba-msg me">{s.ba.msg2}: {v(FAKE.phone, '[PHONE_1]')}<br />{s.ba.msg3}: {v(FAKE.id, '[ID_1]')}</div>
        <div class="ba-msg me">{s.ba.msg4}: {v(FAKE.card, '[CARD_1]')}</div>
        <div class="ba-msg them ba-last">{s.ba.msg5}</div>
      </div>
    );
  };
  return (
    <div class="ba" ref={box} role="slider" tabIndex={0} aria-label={s.ba.drag} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)}
      onPointerDown={(e) => { setAuto(false); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); move(e.clientX); }}
      onPointerMove={(e) => { if (e.buttons) move(e.clientX); }}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setAuto(false); setPos((p) => Math.max(0, Math.min(100, p + (e.key === 'ArrowLeft' ? -5 : 5)))); } }}>
      <div class="ba-layer">{chat(false)}</div>
      <div class="ba-layer ba-after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>{chat(true)}</div>
      <div class="ba-handle" style={{ left: `${pos}%` }}><span>⇆</span></div>
      <span class="ba-tag l">{s.ba.before}</span>
      <span class="ba-tag r">🪂 {s.ba.after}</span>
    </div>
  );
}

const CATCH: [string, string, string][] = [
  ['📱', 'Phone numbers', '手机号'], ['🪪', 'ID numbers', '身份证号'], ['💳', 'Bank cards', '银行卡'], ['🏦', 'IBAN', 'IBAN'],
  ['🔑', 'API keys', 'API 密钥'], ['🎟', 'Login tokens', '登录令牌'], ['🗝', 'Private keys', '私钥'], ['🔒', 'Passwords', '密码'],
  ['🔢', 'Verification codes', '验证码'], ['✉️', 'Emails', '邮箱'], ['🛂', 'Passports', '护照号'], ['🏠', 'Street addresses', '地址'],
  ['🚗', 'License plates', '车牌号'], ['🌐', 'IP addresses', 'IP 地址'], ['🖼', 'Text in screenshots', '截图里的文字'],
];

export function Home() {
  const [locale, s] = useSite();
  const zh = baseOf(locale) === 'zh';
  const plat = detectPlatform();
  const P = BENCH.pii;
  const O = (BENCH as { ocr?: { recall: number } }).ocr;
  return (
    <div class="home2">
      <section class="hero2">
        <div class="hero2-copy">
          <h1>{s.hero.title}</h1>
          <p class="sub">{s.hero.sub}</p>
          <div class="cta">
            <a class="btn primary big" href="#/redact/example">🙈 {s.hero.try}</a>
            <a class="btn big" href="#/install">⬇️ {s.hero.installFor(plat.label)}</a>
          </div>
          <p class="hero-small">{s.hero.free}</p>
        </div>
        <BeforeAfter />
      </section>

      <section class="trust" aria-labelledby="trust-h">
        <h2 id="trust-h">🔒 {s.trust.title}</h2>
        <div class="trust-grid">
          {s.trust.items.map(([i, t, d]) => <div><b>{i} {t}</b><p>{d}</p></div>)}
        </div>
      </section>

      <section class="sec">
        <h2>{s.how.title}</h2>
        <ol class="steps3">
          {s.how.steps.map(([i, t, d], n) => <li><span class="n">{n + 1}</span><b>{i} {t}</b><p>{d}</p></li>)}
        </ol>
      </section>

      <section class="sec">
        <h2>{s.catches.title}</h2>
        <ul class="catch-grid">
          {CATCH.map(([i, en, z]) => <li><span aria-hidden="true">{i}</span>{zh ? z : en}</li>)}
        </ul>
        <p class="muted small">{s.catches.note} <a href="#/bench">→</a></p>
      </section>

      <section class="sec results">
        <h2>{s.results.title}</h2>
        <p class="muted">{s.results.sub(P.samples)}</p>
        <div class="stat-row">
          <div><b>{P.recallMain}%</b><span>{s.results.recall}</span></div>
          <div><b>{P.recallWild}%</b><span>{s.results.wild}</span></div>
          <div><b>{P.precision}%</b><span>{s.results.precision}</span></div>
          {O && <div><b>{O.recall}%</b><span>{s.results.ocr}</span></div>}
          <div><b>&lt;0.1 ms</b><span>{s.results.speed}</span></div>
        </div>
        <a class="btn" href="#/bench">📊 {s.results.all}</a>
      </section>

      <section class="sec arena-teaser panel">
        <div>
          <h2>🥊 {s.arena.title}</h2>
          <p>{s.arena.sub}</p>
        </div>
        <a class="btn primary big" href="#/arena">{s.arena.cta} →</a>
      </section>

      <section class="sec">
        <h2>{s.installSec.title}</h2>
        <div class="opt-grid">
          {[s.installSec.web, s.installSec.ext, s.installSec.cli].map(([i, t, d]) => (
            <a class="opt panel" href="#/install"><b>{i} {t}</b><p>{d}</p></a>
          ))}
        </div>
        <a class="btn" href="#/install">{s.installSec.more} →</a>
      </section>

      <section class="sec inbound panel">
        <h2>🪂 {s.inbound.title}</h2>
        <p>{s.inbound.sub}</p>
        <div class="row">
          <a class="btn" href="#/scan">{s.inbound.scan}</a>
          <a class="btn ghost" href="#/museum">🏛 {s.inbound.museum}</a>
        </div>
      </section>

      <section class="sec">
        <h2>{s.faqTitle}</h2>
        <FaqList items={s.faq.slice(0, 5)} />
        <a class="btn ghost" href="#/faq">{s.nav.faq} →</a>
      </section>
    </div>
  );
}

export function FaqList({ items }: { items: [string, string][] }) {
  return (
    <div class="faq">
      {items.map(([q, a]) => <details><summary>{q}</summary><p>{a}</p></details>)}
    </div>
  );
}
