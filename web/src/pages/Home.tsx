import { useMemo } from 'preact/hooks';
import { scan } from 'parachute-scan';
import { useLang } from '../i18n';
import { EXHIBITS } from '../exhibits';
import { go } from '../router';

export function Home() {
  const [lang, t] = useLang();
  const stats = useMemo(() => EXHIBITS.map((e) => ({ e, r: scan(e.html) })), []);
  const total = stats.reduce((a, s) => a + s.r.counts.total, 0);
  return (
    <div class="home">
      <section class="hero">
        <img class="hero-art" src="hero.svg" alt="A skydiver under a parachute stitched from hidden prompt-injection text, falling over a city of screens" />
        <div class="hero-copy">
          <p class="kicker">{t.hero_kicker}</p>
          <h1><span>{t.hero_title_1}</span><span class="accent">{t.hero_title_2}</span></h1>
          <p class="sub">{t.hero_sub}</p>
          <div class="row">
            <button class="btn primary big" onClick={() => go('/scan')}>🪂 {t.hero_cta_scan}</button>
            <button class="btn big" onClick={() => go('/museum')}>🏛 {t.hero_cta_museum}</button>
          </div>
          <p class="privacy">🔒 {t.privacy_badge}</p>
        </div>
      </section>

      <section class="strip">
        <div><b>12</b><span>{lang === 'zh' ? '种隐藏手法' : 'hiding techniques'}</span></div>
        <div><b>{total}</b><span>{lang === 'zh' ? '个陷阱藏在博物馆里' : 'traps in the museum'}</span></div>
        <div><b>0</b><span>{lang === 'zh' ? '次网络请求' : 'network requests to scan'}</span></div>
        <div><b>EN + 中文</b><span>{lang === 'zh' ? '双语话术检测' : 'phrase detection'}</span></div>
      </section>

      <section class="why panel">
        <h2>{lang === 'zh' ? '为什么需要降落伞' : 'Why a parachute'}</h2>
        {lang === 'zh' ? (
          <p>能看屏幕、替你点击和输入的智能体,会把屏幕上的一切当作上下文,包括你看不见的文字:白底白字、1px 小字、零宽字符、HTML 注释、图片 alt。OpenAI 在 Skydive 发布说明里写到,红队用“藏在正常内容里的恶意指令”找到了 31 个有害问题,修复后复测的 24 个案例中仍有 6 个能复现。Parachute 在智能体读到之前先把这些指令找出来,摊开给人看。</p>
        ) : (
          <p>Agents that see your screen and click and type for you treat everything on it as context, including text you can't see: white-on-white, 1px fonts, zero-width characters, HTML comments, image alt text. OpenAI's own Skydive red team found 31 harmful findings using "malicious instructions in benign content", and 6 of 24 retested cases still reproduced after fixes. Parachute finds those instructions before your agent reads them and lays them out for a human.</p>
        )}
      </section>

      <section class="exhibit-teaser">
        <h2>{t.museum_title}</h2>
        <div class="teaser-grid">
          {stats.slice(0, 6).map(({ e, r }) => (
            <a class="teaser panel" href={`#/museum/${e.id}`}>
              <span class="kind">{e.kind[lang === 'zh' ? 1 : 0]}</span>
              <b>{e.title[lang === 'zh' ? 1 : 0]}</b>
              <span class={`pill lv-${r.level}`}>{r.score}/100 · {r.counts.total} {lang === 'zh' ? '个陷阱' : 'traps'}</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
