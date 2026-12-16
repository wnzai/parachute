// v2 phone and password formats. Values written for this file; fake only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPii, type PiiType } from '../src/index.ts';

const got = (s: string, t: PiiType) => findPii(s).filter((f) => f.type === t).map((f) => f.value);

const PHONES: [string, string][] = [
  ['手机 139.0011.2233', '139.0011.2233'],
  ['电话 0086 13600001111', '0086 13600001111'],
  ['(+86) 13700002222 找我', '(+86) 13700002222'],
  ['号码是 1 3 6 0 0 0 0 3 3 3 3', '1 3 6 0 0 0 0 3 3 3 3'],
  ['打这个 一三九零零一二三四五六', '一三九零零一二三四五六'],
  ['座机 010-82345678', '010-82345678'],
  ['总机 (0571) 8234-5678', '(0571) 8234-5678'],
  ['前台 0755 2345 6789', '0755 2345 6789'],
  ['call (206) 555-0177 tonight', '(206) 555-0177'],
  ['office 206-555-0188', '206-555-0188'],
  ['cell 206.555.0199', '206.555.0199'],
  ['London office 020 7946 0321', '020 7946 0321'],
];
const NOT_PHONES = [
  'Order 2026-03-15 shipped', 'version 3.12.1', 'Total $1,234,567.89', 'ISBN 978-0-306-40615-7',
  'SKU 123-4567-890', 'build 2026.04.118', 'Score 102-99', 'tracking 1Z999AA10123456784',
  '发票号码 12345678', '快递 SF1234567890123', '订单号 23812345678901 已发货', '房间 1203',
  'meeting 15:00-16:30', 'IP 192.168.1.20',
];
for (const [s, v] of PHONES) test(`phone: ${s}`, () => assert.deepEqual(got(s, 'phone'), [v]));
for (const s of NOT_PHONES) test(`not a phone: ${s}`, () => assert.deepEqual(got(s, 'phone'), []));

const PASSWORDS: [string, string][] = [
  ['密码Cobalt#77', 'Cobalt#77'],
  ['口令：tiger2468', 'tiger2468'],
  ['pw: hazel_909', 'hazel_909'],
  ['pw is Willow55', 'Willow55'],
  ['pass Juniper!8', 'Juniper!8'],
  ['password - Quartz.42', 'Quartz.42'],
  ['login is sam / pw Comet301', 'Comet301'],
  ['admin / Panda@2077', 'Panda@2077'],
  ['creds: jordan / Nimbus7a', 'Nimbus7a'],
  ['network: Attic, key: Pebble8812', 'Pebble8812'],
  ['wifi pw Lantern#4', 'Lantern#4'],
];
const NOT_PASSWORDS = [
  'Forgot password? Reset it here', 'password reset link sent', 'pass the salt', 'the pw field is empty',
  'Password must be 8+ characters', '密码错误，请重试', '请设置一个密码', '口令已过期', 'see docs/setup or src/main',
  'Q1/2026 results', '50 km/h', 'TCP/IP stack', 'and/or', 'passport E12345678',
];
for (const [s, v] of PASSWORDS) test(`password: ${s}`, () => assert.deepEqual(got(s, 'password'), [v]));
for (const s of NOT_PASSWORDS) test(`not a password: ${s}`, () => assert.deepEqual(got(s, 'password'), []));
