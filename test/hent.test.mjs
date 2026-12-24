import test from 'node:test';
import assert from 'node:assert/strict';
import { lesFeed, landsdel, rydd, lesFly } from '../scripts/hent.mjs';
const item = (t, l, i = '') => `<item><title>${t}</title><link>${l}</link><description>${i}</description><pubDate>Wed, 23 Dec 2026 12:00:00 +0100</pubDate></item>`;
const kat = (t, l, std, fast, i) => lesFeed(item(t, l, i), 'x', std, fast)[0]?.kat;
test('saker havner på riktig side', () => {
  assert.equal(kat('Brann i Vadsø', 'https://a.no/nyheter/1', 'finnmark'), 'varanger');
  assert.equal(kat('Storm på vei', 'https://a.no/nyheter/1', 'nord', 0, 'Hardest går det ut over Hammerfest.'), 'finnmark');
  assert.equal(kat('Tromsøværing kåret', 'https://a.no/x', 'nord'), 'troms');
  assert.equal(kat('Renta opp', 'https://a.no/x', 'norge'), 'norge');
  assert.equal(kat('Bodø-mann savnet', 'https://a.no/x', 'norge'), 'nordland');
  assert.equal(kat('Glimt vant', 'https://nrk.no/sport/1', 'sport'), 'nordsport');
  assert.equal(kat('Ny buss', 'https://a.no/transport/1', 'troms', 1), 'troms');
  assert.equal(kat('Leserbrev', 'https://a.no/meninger/o/1', 'troms', 1), undefined);
  assert.equal(landsdel('Altaner og montanamat', 'Tanaka'), null);
});
test('små lokalaviser får ha eldre saker', () => {
  const na = Date.now(), s = { kilde: 'b', kat: 'varanger', tittel: 'A', lenke: 'https://a/1', tid: na - 100 * 36e5 };
  assert.equal(rydd([s], na).length, 0); assert.equal(rydd([s], na, { b: 240 }).length, 1);
});
test('flytider fra Avinor', () => {
  const [f] = lesFly('<airport name="VDS"><flights lastUpdate="x"><flight uniqueID="1"><airline>WF</airline><flight_id>WF967</flight_id><dom_int>D</dom_int><schedule_time>2026-12-24T15:00:00Z</schedule_time><arr_dep>D</arr_dep><airport>TOS</airport><status code="E" time="2026-12-24T15:20:00Z"/></flight></flights></airport>');
  assert.deepEqual(f, { nr: 'WF967', retning: 'D', sted: 'TOS', tid: Date.UTC(2026, 11, 24, 15), kode: 'E', ny: Date.UTC(2026, 11, 24, 15, 20) });
});
