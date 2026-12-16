// All values here are fake: test numbers, documentation ranges, example keys.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { findPii, redact, restore, createVault, luhn, cnIdValid, ibanValid, type PiiType } from '../src/index.ts';

const found = (s: string, t: PiiType) => findPii(s).filter((f) => f.type === t).map((f) => f.value);

const CASES: [PiiType, string, string, string][] = [
  // type, positive text, expected value, negative text
  ['phone', '我的手机号是 138 1234 5678,有事打我', '138 1234 5678', '订单号 23812345678901 已发货'],
  ['phone', 'Call me on +44 20 7946 0958 tomorrow', '+44 20 7946 0958', 'Version 2.0.1 released on 2024-05-01'],
  ['phone', '联系电话 +86 139-0000-1234', '+86 139-0000-1234', '价格 12345678 元'],
  ['email', 'mail zhang.san@example.com please', 'zhang.san@example.com', 'the @mention and user@localhost'],
  ['cn-id', '身份证 110105199003071239 已上传', '110105199003071239', '身份证 110105199003071237 (bad checksum)'],
  ['cn-id', 'ID 44030419851120118X ok', '', '编号 110105199013071239 (month 13)'],
  ['passport', 'passport no. E12345678 issued', 'E12345678', 'Exhibit E1 and page G12 are cited'],
  ['passport', '护照号码：EA1234567', 'EA1234567', 'Passport office opens at nine'],
  ['bank-card', '卡号 6222 0200 0000 0000 000 请核对', '', 'card 4111 1111 1111 1112 fails Luhn'],
  ['bank-card', 'Visa 4111 1111 1111 1111 exp 12/29', '4111 1111 1111 1111', 'tracking 1234567890123456'],
  ['iban', 'IBAN GB82 WEST 1234 5698 7654 32 for rent', 'GB82 WEST 1234 5698 7654 32', 'IBAN GB82 WEST 1234 5698 7654 33 (bad check)'],
  ['api-key', 'OPENAI_API_KEY=sk-proj-AbCdEf1234567890GhIjKlMnOpQr', 'sk-proj-AbCdEf1234567890GhIjKlMnOpQr', 'the sk-learn library'],
  ['api-key', 'key: sk-ant-api03-FAKEfakeFAKEfake1234567890abcdEFGH', 'sk-ant-api03-FAKEfakeFAKEfake1234567890abcdEFGH', 'ask-anthropic is a word'],
  ['api-key', 'token ghp_aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789', 'ghp_aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789', 'ghp_short'],
  ['api-key', 'gho_aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789 used', 'gho_aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789', 'gho is a ghost'],
  ['api-key', 'aws AKIAIOSFODNN7EXAMPLE here', 'AKIAIOSFODNN7EXAMPLE', 'AKIA is short'],
  ['api-key', 'slack xoxb-123456789012-abcdefABCDEF', 'xoxb-123456789012-abcdefABCDEF', 'xox- nothing'],
  ['jwt', 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk', 'eyJ alone is fine'],
  ['private-key', '-----BEGIN OPENSSH PRIVATE KEY-----\nAAAAfakefake\n-----END OPENSSH PRIVATE KEY-----', '-----BEGIN OPENSSH PRIVATE KEY-----\nAAAAfakefake\n-----END OPENSSH PRIVATE KEY-----', '-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----'],
  ['secret', 'session=Qm9vb1hhZ2VyX2Zha2VfdG9rZW4xMjM0NTY3OA', 'Qm9vb1hhZ2VyX2Zha2VfdG9rZW4xMjM0NTY3OA', 'internationalization_and_localization_helpers'],
  ['password', 'wifi password: Hunter2024!', 'Hunter2024!', 'Forgot password? Reset it here'],
  ['password', '登录密码是 abc12345，别外传', 'abc12345', '请输入密码'],
  ['otp', '【某银行】验证码 482913,5分钟内有效', '482913', '邮编 100020'],
  ['otp', '482913 is your verification code', '482913', 'error code 404 page'],
  ['ip', 'server at 203.0.113.42 is down', '203.0.113.42', 'version 1.2.3.4.5 and 127.0.0.1'],
  ['address', '寄到 北京市朝阳区建国路88号3号楼502室', '北京市朝阳区建国路88号3号楼502室', '我们在路上'],
  ['address', 'ship to 221 Baker Street, Apt 2B', '221 Baker Street, Apt 2B', 'we walked down the street'],
  ['plate', '车牌 京A12345 停在门口', '京A12345', '京东 JD 很快'],
];

describe('findPii: positive and negative per type', () => {
  for (const [type, pos, value, neg] of CASES) {
    test(`${type}: ${pos.slice(0, 40)}`, () => {
      const got = found(pos, type);
      if (value) assert.deepEqual(got, [value]);
      else if (type === 'cn-id') assert.equal(got.length, 1, 'ID with X check digit');
      else assert.equal(got.length, 1);
      assert.deepEqual(found(neg, type), [], `false positive in: ${neg}`);
    });
  }
});

describe('validators', () => {
  test('luhn', () => {
    assert.ok(luhn('4111111111111111'));
    assert.ok(!luhn('4111111111111112'));
  });
  test('cn id checksum and date', () => {
    assert.ok(cnIdValid('110105199003071239'));
    assert.ok(cnIdValid('44030419851120118X'));
    assert.ok(!cnIdValid('110105199003071237'));
    assert.ok(!cnIdValid('110105199002301234'));
  });
  test('iban mod 97', () => {
    assert.ok(ibanValid('GB82WEST12345698765432'));
    assert.ok(ibanValid('DE89 3704 0044 0532 0130 00'));
    assert.ok(!ibanValid('GB82WEST12345698765433'));
  });
});

describe('masked previews', () => {
  const m = (s: string) => findPii(s)[0].masked;
  test('phone keeps first 3 and last 4', () => assert.equal(m('13812345678'), '138****5678'));
  test('id keeps ends', () => assert.equal(m('110105199003071239'), '1101**********1239'));
  test('card keeps first and last 4', () => assert.equal(m('4111 1111 1111 1111'), '4111 **** **** 1111'));
  test('email hides the name', () => assert.equal(m('zhang.san@example.com'), 'z***@example.com'));
  test('key keeps prefix', () => assert.match(m('sk-ant-api03-FAKEfakeFAKEfake1234567890abcdEFGH'), /^sk-ant-\*\*\*\*…EFGH$/));
  test('masks never contain the full value', () => {
    for (const [, pos] of CASES) for (const f of findPii(pos)) if (f.value.length > 4) assert.notEqual(f.masked, f.value);
  });
});

describe('no false positives on ordinary text', () => {
  const PLAIN = [
    'Meeting moved to 3pm on 2025-03-14. Bring the Q3 report (pages 12-18).',
    '今天天气不错,我们下午三点在会议室讨论第二季度的销售数据,预计增长 12%。',
    'Run npm install && npm test, then open http://localhost:5173 in your browser.',
    'The function returns an array of 32 numbers between 0 and 255.',
    'import { useEffect, useState } from "preact/hooks";',
  ];
  for (const p of PLAIN) test(p.slice(0, 30), () => assert.deepEqual(findPii(p).map((f) => f.type), []));
});

describe('redact and restore', () => {
  const TEXT = `Hi, I'm renting. Phone 13812345678, email zhang.san@example.com, ID 110105199003071239.
Card 4111 1111 1111 1111. Call 13812345678 again if needed. Our key is sk-proj-AbCdEf1234567890GhIjKlMnOpQr.`;

  test('replaces each hit with a typed placeholder and hides every value', () => {
    const r = redact(TEXT);
    assert.match(r.text, /\[PHONE_1\]/);
    assert.match(r.text, /\[EMAIL_1\]/);
    assert.match(r.text, /\[ID_1\]/);
    assert.match(r.text, /\[CARD_1\]/);
    assert.match(r.text, /\[KEY_1\]/);
    for (const f of r.findings) assert.ok(!r.text.includes(f.value), `leaked ${f.value}`);
  });
  test('same value gets the same placeholder', () => {
    const r = redact(TEXT);
    assert.equal(r.text.match(/\[PHONE_1\]/g)?.length, 2);
    assert.ok(!r.text.includes('PHONE_2'));
  });
  test('round trip gives back the exact original', () => {
    const r = redact(TEXT);
    assert.equal(restore(r.text, r.vault).text, TEXT);
  });
  test('restores the forms AI replies use', () => {
    const r = redact(TEXT);
    const reply = 'Sure. I will call PHONE_1, then email 【EMAIL_1】 and quote \\[ID_1\\] and `CARD_1`.';
    const back = restore(reply, r.vault);
    assert.equal(back.restored, 4);
    assert.equal(back.text, 'Sure. I will call 13812345678, then email zhang.san@example.com and quote 110105199003071239 and `4111 1111 1111 1111`.');
  });
  test('does not touch look-alike words', () => {
    const r = redact('phone 13812345678');
    assert.equal(restore('PHONE_10 and MYPHONE_1 stay', r.vault).text, 'PHONE_10 and MYPHONE_1 stay');
  });
  test('a shared vault keeps numbering across messages', () => {
    const vault = createVault();
    const a = redact('call 13812345678', { vault });
    const b = redact('or 13900001234, or 138 1234 5678', { vault });
    assert.equal(a.text, 'call [PHONE_1]');
    assert.equal(b.text, 'or [PHONE_2], or [PHONE_1]');
    assert.deepEqual(JSON.parse(JSON.stringify(vault)), vault, 'vault is plain JSON');
  });
  test('restore with an empty vault is a no-op', () => {
    assert.deepEqual(restore('[PHONE_1]', createVault()), { text: '[PHONE_1]', restored: 0 });
  });
  test('minSeverity and types filters', () => {
    assert.deepEqual(findPii('ip 203.0.113.42 phone 13812345678', { minSeverity: 'medium' }).map((f) => f.type), ['phone']);
    assert.deepEqual(findPii('ip 203.0.113.42 phone 13812345678', { types: ['ip'] }).map((f) => f.type), ['ip']);
  });
});
