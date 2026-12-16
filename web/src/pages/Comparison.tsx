import { useState } from 'preact/hooks';
import report from '../../../bench/presidio/results.json';
import heldout from '../../../bench/heldout/results.json';
import images from '../../../bench/heldout/ocr-results.json';
import bench from '../bench-summary.json';

type Group = 'combined' | 'old' | 'heldout';
type Result = { labels: number; supported?: boolean; recall?: number; precision?: number | null; ms?: number };
const engines = ['parachute', 'en', 'zh'] as const;
const headings = ['Parachute', 'Presidio EN', 'Presidio ZH'];
const groups: Group[] = ['combined', 'old', 'heldout'];
const order = ['phone', 'password', 'name', 'bank-card', 'email', 'ip', 'iban', 'address', 'cn-id', 'passport', 'plate', 'api-key', 'otp', 'jwt', 'private-key'];
const pair = (r: Result) => `${r.recall}% / ${r.precision == null ? '–' : r.precision + '%'}`;

export function Comparison({ zh }: { zh: boolean }) {
  const [group, setGroup] = useState<Group>('combined');
  const sets = zh ? ['合计', '原始集', '留出集'] : ['All', 'Original', 'Held out'];
  const score = (engine: typeof engines[number], type: string): Result | undefined =>
    (report[engine][group] as Record<string, Result>)[type];
  const label = (type: string) => {
    if (type === 'phone' && zh) return '电话号码';
    const row = bench.pii.types.find((r) => r.type === type)!;
    return zh ? row.labelZh : row.label;
  };
  const metric = zh ? '召回率 / 精确率' : 'Recall / precision';
  return <>
    <section class="panel" id="heldout">
      <h2>{zh ? '电话和密码的变化' : 'Phone and password results'}</h2>
      <p>{zh
        ? '原始集用于开发。我们先提交了 370 条留出样本，再修改检测器。修改前只查看了留出集的汇总分数，看到新版结果后没有再调参。'
        : 'We used the original set for development. We committed 370 held-out examples before changing the detector, saw only baseline totals beforehand and made no further adjustments after scoring v2.'}</p>
      <p class="muted small">{metric}</p>
      <table class="tbl compare">
        <thead><tr><th>{zh ? '类型（标注数）' : 'Type (labels)'}</th><th>v1</th><th>v2</th></tr></thead>
        <tbody>{(['old', 'heldout'] as const).map((key, i) => (['phone', 'password'] as const).map((type, j) => {
          const r = report.parachute[key][type];
          return <tr><th scope="row">{sets[i+1]} · {label(type)} ({r.labels})</th>
            <td data-engine="v1">{[[76.7, 70.5], [56.6, 74.1]][i][j]}% / 100%</td>
            <td data-engine="v2">{pair(r)}</td></tr>;
        }))}</tbody>
      </table>
      <p>{zh
        ? `留出集的 ${heldout.labels} 个值全部识别，精确率 ${heldout.precision}%。120 条干扰项中，同一 USPS 单号在聊天和表单中各被误报为电话一次。`
        : `All ${heldout.labels} held-out values were found at ${heldout.precision}% precision. Two of 120 controls triggered a phone alert on the same USPS tracking number, once in chat and once in a form.`}</p>
      <p class="muted small">{zh
        ? `单独测试截图时，${images.images} 张留出截图中有 ${images.recall}% 出现了类型正确的遮挡框。16 张干扰截图均未画框。`
        : `In a separate OCR test, ${images.recall}% of ${images.images} held-out screenshots got a box of the right type. None of 16 controls got a box.`}</p>
    </section>
    <section class="panel" id="presidio">
      <h2>{zh ? 'Microsoft Presidio 对比' : 'Comparison with Microsoft Presidio'}</h2>
      <p>{zh
        ? '三个配置都处理了相同的 856 条中英文文本。Presidio EN 用默认英文配置。ZH 用中文模型、五类通用规则和中文人名识别，电话地区增加了中国。两者都使用默认阈值 0。'
        : 'Each engine scanned the same 856 English and Chinese texts. Presidio EN uses the default English setup. ZH uses Chinese spaCy, five structured recognizers and adds China to phone regions. Both use the default threshold of 0.'}</p>
      <div class="bench-switch">{groups.map((g, i) => <button type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>
        {sets[i]} · {g === 'combined' ? report.samples : report[g]}
      </button>)}</div>
      <p class="muted small">{metric} · {zh ? '下方为含该类型的整条消息处理耗时中位数（预热后）' : 'Time below each pair is the warm median for whole messages containing that type.'}</p>
      <table class="tbl compare">
        <thead><tr><th>{zh ? '类型（标注数）' : 'Type (labels)'}</th>{headings.map((h) => <th>{h}</th>)}</tr></thead>
        <tbody>{order.filter((type) => score('parachute', type)?.labels).map((type) =>
          <tr><th scope="row">{label(type)} ({score('parachute', type)!.labels})</th>
            {engines.map((key, i) => {
              const r = score(key, type)!;
              return <td data-engine={headings[i]}>{r.supported === false
                ? <span class="muted">{zh ? '不支持' : 'Not supported'}</span>
                : <span>{pair(r)}<small>{r.ms} ms</small></span>}</td>;
            })}
          </tr>)}</tbody>
      </table>
      <p>{zh
        ? 'Parachute 不识别人名。原有 10 条独立人名中，Presidio 英文配置完整识别 4 条，中文配置识别 6 条。为公平统计签名、联系人和表单，本对比另标注了 235 处人名，原始总分不变。'
        : 'Parachute skips names. Presidio EN fully caught 4 of 10 standalone names and ZH caught 6. We also labelled 235 names in signatures, contacts and forms for this comparison only. Original scores are unchanged.'}</p>
      <p class="muted small">{zh
        ? '召回要求同类结果完整覆盖标注，精确率只要求同类重叠。部分遮挡仍可能泄露信息。地点和美国护照不能等同于完整街道地址和中国护照。合成数据含重复模板，不能代表真实使用。'
        : 'Recall requires full coverage by one same-type finding. Precision accepts any same-type overlap, so partial masks can still leak data. Locations and US passports do not match full addresses and Chinese passports. These synthetic templates repeat.'}</p>
      <p class="muted small">Presidio {report.en.metadata['presidio-analyzer']} · spaCy {report.en.metadata.spacy} · en_core_web_lg / zh_core_web_lg 3.8.0 · {report.parachute.metadata.cpu}</p>
    </section>
  </>;
}
