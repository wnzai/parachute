import { useSite } from '../site-i18n';
import { FaqList } from './Home';

export function Faq() {
  const [, s] = useSite();
  return (
    <div class="page faq-page">
      <h1 class="page-title">❓ {s.faqTitle}</h1>
      <FaqList items={s.faq} />
    </div>
  );
}

export function Privacy() {
  const [, s] = useSite();
  const p = s.privacyPage;
  return (
    <div class="page privacy-page">
      <h1 class="page-title">🔒 {p.title}</h1>
      <p class="lead">{p.sub}</p>
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr>{p.cols.map((c) => <th>{c}</th>)}</tr></thead>
          <tbody>{p.rows.map((r) => <tr>{r.map((c) => <td>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p>{p.network}</p>
      <p>{p.cli}</p>
      <p class="muted small"><a href="https://github.com/wunianze666-netizen/parachute/blob/main/PRIVACY.md" target="_blank" rel="noopener">PRIVACY.md</a></p>
    </div>
  );
}
