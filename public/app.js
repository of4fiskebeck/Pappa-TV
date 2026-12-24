'use strict';
(() => {
const W = '#fff', Y = '#ff0', C = '#0ff', G = '#0f0', M = '#f0f', R = '#f33', B = '#00f';
const BR = 40, RADH = 34;
const $ = s => document.querySelector(s);
const skjerm = $('#skjerm'), tv = $('#tv');
const KAT = [ // id, navn, oversiktsside, siste mulige artikkelside
  ['varanger', 'Varanger', 110, 129], ['finnmark', 'Finnmark', 130, 149], ['troms', 'Troms', 150, 169],
  ['nordland', 'Nordland', 170, 184], ['nord', 'Nord-Norge', 185, 196], ['nordsport', 'Sport i nord', 200, 229],
  ['sport', 'Sport', 230, 249], ['norge', 'Norge', 300, 319], ['verden', 'Verden', 320, 339]];
const NORD = ['varanger', 'finnmark', 'troms', 'nordland', 'nord'];
const HURTIG = [['Nyheter', 101, R], ['Finnmark', 130, G], ['Sport', 200, Y], ['Været', 600, C]];
const VAER = [['finnmark', 'Finnmark', 600], ['troms', 'Troms', 601], ['nordland', 'Nordland', 602], ['norge', 'Resten av landet', 603]];
const LUFTHAVN = { VDS: 'Vadsø', VAW: 'Vardø', KKN: 'Kirkenes', BJF: 'Båtsfjord', BVG: 'Berlevåg', MEH: 'Mehamn', HVG: 'Honningsvåg', HFT: 'Hammerfest', HAA: 'Hasvik', LKL: 'Lakselv', ALF: 'Alta', SOJ: 'Sørkjosen', TOS: 'Tromsø', BDU: 'Bardufoss', EVE: 'Harst./Narvik', BOO: 'Bodø', ANX: 'Andenes', SKN: 'Stokmarknes', LKN: 'Leknes', SVJ: 'Svolvær', RET: 'Røst', MQN: 'Mo i Rana', MJF: 'Mosjøen', SSJ: 'Sandnessjøen', BNN: 'Brønnøysund', LYR: 'Longyearbyen', OSL: 'Oslo', TRD: 'Trondheim', BGO: 'Bergen', SVG: 'Stavanger', TRF: 'Sandefjord', KRS: 'Kristiansand', AES: 'Ålesund', CPH: 'København', ARN: 'Stockholm', HEL: 'Helsinki', LHR: 'London', LGW: 'London', STN: 'London', LTN: 'London', AMS: 'Amsterdam', FRA: 'Frankfurt', MUC: 'München', CDG: 'Paris', ZRH: 'Zürich', GDN: 'Gdansk', RIX: 'Riga', LPA: 'Gran Canaria', ALC: 'Alicante', KEF: 'Reykjavik', RVN: 'Rovaniemi', OUL: 'Oulu' };
let data = null, feil = false, sider = {}, side = 100, under = 0, inntasting = '', rull = 0, teller = null;

/* ---------- tekst ---------- */
const TEGN = { '–': '-', '—': '-', '−': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '„': '"', '…': '...', '•': '*' };
// Tekst-TV har et lite tegnsett: bytt ut typografi og fjern emojier
const enkel = s => String(s).replace(/[–—−’‘“”„…•]/g, m => TEGN[m]).normalize('NFC').replace(/[^\x20-\x7e\u00a1-\u00ff]/g, m => {
  const d = m.normalize('NFD')[0]; return /[\x20-\x7e]/.test(d) ? d : ''; });
function bryt(tekst, n) {
  const ut = []; let l = '';
  for (let o of enkel(tekst).split(/\s+/).filter(Boolean)) {
    while (o.length > n) { if (l) { ut.push(l); l = ''; } ut.push(o.slice(0, n - 1) + '-'); o = o.slice(n - 1); }
    if (!l) l = o; else if (l.length + 1 + o.length <= n) l += ' ' + o; else { ut.push(l); l = o; }
  }
  if (l) ut.push(l); return ut;
}
const kutt = (linjer, n) => { if (linjer.length <= n) return linjer; const a = linjer.slice(0, n); a[n - 1] = a[n - 1].slice(0, 30).replace(/[\s.,]+$/, '') + '...'; return a; };
const oslo = o => new Intl.DateTimeFormat('nb-NO', { timeZone: 'Europe/Oslo', ...o });
const fKl = oslo({ hour: '2-digit', minute: '2-digit' }), fDag = oslo({ weekday: 'short' }), fD = oslo({ day: 'numeric' }), fMnd = oslo({ month: 'short' }), fUr = oslo({ hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dato = t => `${fDag.format(t).slice(0, 2)} ${fD.format(t).replace('.', '')} ${fMnd.format(t).slice(0, 3)}`;
const kl = t => fKl.format(t);

const fDel = oslo({ year: 'numeric', month: 'numeric', day: 'numeric' });

/* ---------- byggeklosser: en rad = {r, deler:[{t,c,b,til,url}], dobbel} ---------- */
const d = (t, c = W, x = {}) => ({ t, c, ...x });
const tittelrad = (r, t, c, b) => ({ r, dobbel: true, deler: [d((' ' + t).padEnd(BR), c, { b })] });
const kildenavn = id => data.kilder.find(k => k.id === id)?.navn || id;
const melding = (r, t, c = W) => bryt(t, 38).map((l, i) => ({ r: r + i, deler: [d(' ' + l, c)] }));

// Overskrift med prikker fram til sidetallet, slik NRK gjorde det
const punktlinje = (t, side, c, cs, br = BR) => { const p = br - 4 - t.length; return [d(t + (p > 1 ? ' ' + '.'.repeat(p - 1) : ' '.repeat(Math.max(0, p))) + ' ', c, { til: side }), d(String(side), cs, { til: side })]; };
function sakrader(s, r, c, maks = 2) {
  const l = kutt(bryt(s.tittel, 35), maks);
  return l.map((t, i) => ({ r: r + i, deler: i === l.length - 1 ? punktlinje(t, s.side, c, c) : [d(t.padEnd(BR), c, { til: s.side })] }));
}
const band = (r, tekst, side, bak = B) => { const n = tekst.length + (side ? 1 + String(side).length : 0), v = Math.floor((BR - n) / 2), x = side ? { til: parseInt(side) } : {};
  return { r, deler: [d(' '.repeat(v) + tekst + (side ? ' ' : ''), W, { b: bak, ...x }), d(side ? String(side) : '', C, { b: bak, ...x }), d(' '.repeat(BR - v - n), W, { b: bak, ...x })] }; };

function liste(saker, tittel) {
  const ut = []; let rader = null, r = 99, nr = 0;
  for (const s of saker) {
    const n = Math.min(2, bryt(s.tittel, 35).length);
    if (r + n > 23) { rader = [tittelrad(1, tittel, W, B)]; ut.push(rader); r = 4; nr = 0; }
    rader.push(...sakrader(s, r, nr++ % 2 ? C : W)); r += n;
  }
  return ut.length ? ut : [[tittelrad(1, tittel, W, B), ...melding(5, 'Ingen saker akkurat nå. Prøv igjen om en liten stund.')]];
}

function artikkel(s, kat) {
  const navn = enkel(kildenavn(s.kilde)), rader = [{ r: 1, deler: [d((' ' + kat[1]).padEnd(36), W, { b: B, til: kat[2] }), d(kat[2] + ' ', C, { b: B, til: kat[2] })] }];
  let r = 3;
  kutt(bryt(s.tittel, 38), 4).forEach(l => { rader.push({ r, dobbel: true, deler: [d(' ' + l, W)] }); r += 2; });
  r++;
  const ing = bryt(s.ingress || 'Kilden har ikke lagt ved noen ingress til denne saken.', 38);
  kutt(ing, 20 - r).forEach(l => rader.push({ r: r++, deler: [d(' ' + l, C)] }));
  rader.push({ r: 21, deler: [d(' ' + navn, Y), d(s.tid ? `  ${dato(s.tid)} kl ${kl(s.tid)}` : '')] });
  rader.push({ r: 22, deler: [d(` Les hele saken hos ${navn} >`.padEnd(BR), W, { b: B, url: s.lenke })] });
  return [rader];
}

/* ---------- forside ---------- */
const BOKST = { P: ['1110', '1001', '1110', '1000', '1000'], E: ['1111', '1000', '1110', '1000', '1111'], R: ['1110', '1001', '1110', '1010', '1001'], '-': ['00', '00', '11', '00', '00'], I: ['1', '1', '1', '1', '1'], N: ['10001', '11001', '10101', '10011', '10001'], A: ['0110', '1001', '1111', '1001', '1001'], S: ['0111', '1000', '0110', '0001', '1110'] };
function logo() { // blokkgrafikk, slik tekst-TV tegnet store bokstaver
  let x = 1.6, r = `<rect width="400" height="102" fill="${B}"/>`;
  for (const b of 'PER-EINARS') { BOKST[b].forEach((l, y) => [...l].forEach((p, k) => { if (p === '1') r += `<rect x="${(x + k) * 8}" y="${7 + y * 11}" width="8.2" height="11.2" fill="${W}"/>`; })); x += BOKST[b][0].length + 1; }
  return `<svg width="400" height="102" viewBox="0 0 400 102" style="top:34px" shape-rendering="crispEdges" role="img" aria-label="Per-Einars">${r}</svg>`;
}
const temp = p => { const t = Math.round(p.temp) || 0; return `${t}°`; };
function forside(alle) {
  const rader = [{ r: 1, svg: logo() }, { r: 3, deler: [d('     T E K S T   T V     ', C)] }];
  ['Vadsø', 'Tromsø', 'Bodø'].forEach((n, i) => { const v = (data.vaer || []).find(x => x.navn === n); if (v?.naa) rader.push({ r: 1 + i, hoyre: true, deler: [d(' '.repeat(26)), d(n.padEnd(8), C, { til: 600 + i }), d(temp(v.naa).padStart(5), W, { til: 600 + i })] }); });
  rader.push({ r: 4, svg: `<svg width="640" height="10" style="top:${34 * 4 + 10}px"><rect width="640" height="10" fill="${B}"/></svg>` });
  const saker = topp(alle, 8); let r = 5;
  if (saker.length) {
    const h = saker.shift(), kat = KAT.find(k => k[0] === h.kat);
    rader.push({ r: r++, deler: [d(kat[1] + ':', W, { til: kat[2] })] });
    const l = kutt(bryt(h.tittel, 35), 2);
    l.forEach((t, i) => { rader.push({ r, dobbel: true, deler: i === l.length - 1 ? punktlinje(t, h.side, W, W) : [d(t.padEnd(BR), W, { til: h.side })] }); r += 2; });
    for (const s of saker) { const n = Math.min(2, bryt(s.tittel, 35).length); if (r + n > 16) continue; rader.push(...sakrader(s, r, C)); r += n; }
  } else rader.push(...melding(6, 'Ingen saker akkurat nå.'));
  rader.push(band(16, 'Sol opp og ned', 197));
  const inn = [['Siste nytt', 101, 104], ['Været', 600], ['Varanger', 110], ['Fly avg./ank.', 720], ['Finnmark', 130], ['Sport i nord', 200], ['Troms', 150], ['Sport', 230], ['Nordland', 170], ['Norge', 300], ['Nord-Norge', 185], ['Verden', 320]];
  for (let i = 0; i < inn.length; i += 2) rader.push({ r: 17 + i / 2, deler: [...indeks(inn[i], 20), d(' '), ...indeks(inn[i + 1], 19)] });
  rader.push(band(23, 'Sideoversikt', 890));
  return [rader];
}
const indeks = ([n, p, q], br) => { const t = q ? `${p}-${q}` : String(p), f = br - n.length - t.length - 1; return [d(n + (f > 1 ? ' ' + '.'.repeat(f - 1) : ' '.repeat(Math.max(f, 0))) + ' ', W, { til: p }), d(t, C, { til: p })]; };
// Forsiden: Finnmark først, deretter variasjon mellom landsdeler, og samme hendelse bare én gang
const stikkord = s => new Set((enkel(s.tittel).toLowerCase().match(/[a-zæøåé]{5,}/g) || []).map(o => o.slice(0, 6)));
function topp(alle, n) {
  const ut = [], fersk = s => Date.now() - (s.tid || 0) < 36 * 36e5;
  const ny = s => { const o = stikkord(s); return !ut.some(u => u === s || [...stikkord(u)].filter(x => o.has(x)).length >= 2); };
  const ta = (kats, krav = fersk) => { const s = alle.find(x => kats.includes(x.kat) && krav(x) && ny(x)); if (s) ut.push(s); };
  const F = ['varanger', 'finnmark'];
  ta(F); if (!ut.length) ta(NORD);
  for (const k of [F, ['troms'], ['nordland'], F, ['nord'], ['nordsport'], ['norge']]) ta(k);
  while (ut.length < n) { const f = ut.length; ta(NORD, () => true); if (ut.length === f) break; }
  return ut;
}

/* ---------- sol opp og ned: beregnes for hvert sted ---------- */
const RAD = Math.PI / 180;
function sol(lat, lon, dag) { // dag = UTC-midnatt i ms. Gir { opp, ned } eller { polar: 'natt' | 'dag' }
  const T = (dag / 864e5 + 2440587.5 + 0.5 - lon / 360 - 2451545) / 36525;
  const L = (280.46646 + 36000.76983 * T) % 360, M = (357.52911 + 35999.05029 * T) * RAD, e = 0.016708634 - 0.000042037 * T;
  const lam = (L + (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M) - 0.00569) * RAD, eps = (23.43929 - 0.013004 * T) * RAD;
  const dek = Math.asin(Math.sin(eps) * Math.sin(lam)), y = Math.tan(eps / 2) ** 2, l = L * RAD;
  const eqt = 4 / RAD * (y * Math.sin(2 * l) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * l) - y * y / 2 * Math.sin(4 * l) - 1.25 * e * e * Math.sin(2 * M));
  const c = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(dek)) / (Math.cos(lat * RAD) * Math.cos(dek));
  if (c > 1) return { polar: 'natt' }; if (c < -1) return { polar: 'dag' };
  const midt = dag + (720 - 4 * lon - eqt) * 6e4, h = Math.acos(c) / RAD * 4 * 6e4;
  return { opp: midt - h, ned: midt + h };
}
window.solOppNed = sol;
function solside() {
  const p = Object.fromEntries(fDel.formatToParts(Date.now()).map(x => [x.type, +x.value])), dag = Date.UTC(p.year, p.month - 1, p.day);
  return VAER.map(([g, navn]) => {
    const rader = [tittelrad(1, 'SOL OPP OG NED', W, B), { r: 4, deler: [d(navn.padEnd(16), Y), d('Opp    Ned    Daglengde', C)] }]; let r = 6;
    (data.vaer || []).filter(v => v.gruppe === g).forEach((v, i) => {
      const s = sol(v.lat, v.lon, dag), n = enkel(v.navn).padEnd(16), c = i % 2 ? C : W;
      if (s.polar) { let j = 1; while (j < 250 && sol(v.lat, v.lon, dag + j * 864e5).polar) j++; const t = dag + j * 864e5 + 432e5;
        rader.push({ r: r++, deler: [d(n, c), d(s.polar === 'natt' ? 'Mørketid ' : 'Midnattssol ', s.polar === 'natt' ? '#88f' : Y), d(`til ${fD.format(t).replace('.', '')}. ${fMnd.format(t).slice(0, 3)}`, c)] });
      } else { const m = Math.round((s.ned - s.opp) / 6e4); rader.push({ r: r++, deler: [d(n, c), d(`${kl(s.opp)}  ${kl(s.ned)}  ${Math.floor(m / 60)} t ${m % 60} min`, c)] }); }
    });
    if (r === 6) rader.push(...melding(7, 'Ingen steder akkurat nå.'));
    rader.push(...melding(20, 'Beregnet for fri horisont. Fjell kan gjøre at sola vises senere.', C));
    return rader;
  });
}

/* ---------- fly ---------- */
function flyside(kode) {
  const ut = [], na = Date.now(), navn = LUFTHAVN[kode] || kode;
  for (const [ret, tittel, retn] of [['D', 'Avganger', 'Til'], ['A', 'Ankomster', 'Fra']]) {
    const f = (data.fly?.[kode] || []).filter(x => x.retning === ret && (x.ny || x.tid) > na - 45 * 6e4).slice(0, 48);
    for (let i = 0; i === 0 || i < f.length; i += 15) {
      const rader = [tittelrad(1, `FLY ${navn.toUpperCase()}`, W, B), { r: 4, deler: [d(tittel, Y)] }, { r: 5, deler: [d('Tid   Fly     ' + retn.padEnd(14) + 'Status', C)] }];
      f.slice(i, i + 15).forEach((x, j) => { const c = j % 2 ? C : W, ny = x.ny ? ' ' + kl(x.ny) : '';
        const st = { C: ['Innstilt', '#f55'], D: ['Avgått' + ny, G], A: ['Landet' + ny, G], E: ['Ny tid' + ny, Y] }[x.kode] || ['', c];
        rader.push({ r: 6 + j, deler: [d(kl(x.tid) + ' ', c), d(enkel(x.nr).padEnd(8).slice(0, 8), c), d(enkel(LUFTHAVN[x.sted] || x.sted).padEnd(14).slice(0, 14), c), d(st[0], st[1])] }); });
      if (!f.length) rader.push(...melding(7, data.fly?.[kode] ? 'Ingen flere fly de neste timene.' : 'Får ikke flytider fra Avinor akkurat nå.'));
      rader.push({ r: 22, deler: [d(`Kilde: Avinor, hentet kl ${kl(data.oppdatert)}`, M, { url: 'https://avinor.no/' })] });
      ut.push(rader);
    }
  }
  return ut;
}

/* ---------- vær ---------- */
function symbol(s) {
  s = s.replace(/_(day|night|polartwilight)$/, '');
  const fast = { clearsky: 'Klart', fair: 'Lettskyet', partlycloudy: 'Delvis skyet', cloudy: 'Skyet', fog: 'Tåke' };
  if (fast[s]) return fast[s];
  const styrke = /thunder/.test(s) ? '' : /^light/.test(s) ? 'Lett ' : /^heavy/.test(s) ? 'Mye ' : '';
  const n = (/sleet/.test(s) ? 'sludd' : /snow/.test(s) ? 'snø' : /rain/.test(s) ? 'regn' : '') + (/showers/.test(s) && n0(s) ? 'byger' : '') + (/thunder/.test(s) ? '/torden' : '');
  const t = styrke + n; return t ? t[0].toUpperCase() + t.slice(1) : '-';
}
const n0 = s => /sleet|snow|rain/.test(s);
function vaer(felt, gruppe, navn, side) {
  const naa = felt === 'naa', rader = [tittelrad(1, naa ? 'VÆRET NÅ' : 'VÆRET I MORGEN', W, B), { r: 3, deler: [d(navn, Y), d(naa ? '' : ', midt på dagen', Y)] }, { r: 5, deler: [d('Sted'.padEnd(14) + '  °C  ' + 'Vær'.padEnd(16) + 'm/s', C)] }];
  const v = (data.vaer || []).filter(x => x.gruppe === gruppe && x[felt]); let r = 6;
  v.forEach((x, i) => { const p = x[felt], t = Math.round(p.temp) || 0, c = i % 2 ? C : W;
    rader.push({ r: r++, deler: [d(enkel(x.navn).padEnd(14).slice(0, 14), c), d(String(t).padStart(4) + '  ', t < 0 ? '#88f' : '#f55'), d(symbol(p.symbol).slice(0, 16).padEnd(16), c), d(String(Math.round(p.vind)).padStart(3), c)] }); });
  if (!v.length) rader.push(...melding(7, 'Ingen værdata akkurat nå.'));
  const m = naa ? side + 10 : side - 10;
  rader.push({ r: 20, deler: punktlinje(naa ? 'Været i morgen' : 'Været nå', m, W, C) });
  if (side % 10 < 3) rader.push({ r: 21, deler: punktlinje(VAER[side % 10 + 1][1], side + 1, W, C) });
  rader.push({ r: 22, deler: [d('Kilde: Meteorologisk institutt (MET)', M)] });
  return [rader];
}

/* ---------- bygg alle sider ---------- */
function bygg() {
  sider = {};
  const alle = [];
  for (const k of KAT) {
    const s = data.saker.filter(x => x.kat === k[0]).slice(0, k[3] - k[2]);
    s.forEach((x, i) => { x.side = k[2] + 1 + i; sider[x.side] = { lag: () => artikkel(x, k), id: x.lenke }; });
    sider[k[2]] = { navn: k[1], lag: () => liste(s, k[1].toUpperCase()) };
    alle.push(...s);
  }
  alle.sort((a, b) => (b.tid || 0) - (a.tid || 0));
  sider[100] = { navn: 'Forside', lag: () => forside(alle) };
  // Siste nytt fra nord ligger på fire faste sider, 101-104
  const nytt = liste(alle.filter(s => NORD.includes(s.kat)), 'SISTE NYTT FRA NORD').slice(0, 4);
  nytt.forEach((rader, i) => { sider[101 + i] = { navn: i ? null : 'Siste nytt', til: 100 + nytt.length, lag: () => [[...rader, ...(i < nytt.length - 1 ? [{ r: 23, deler: punktlinje('Flere nyheter', 102 + i, Y, Y) }] : [])]] }; });
  sider[197] = { navn: 'Sol opp og ned', lag: solside };
  VAER.forEach(([g, n, p]) => { sider[p] = { navn: 'Været nå, ' + n, lag: () => vaer('naa', g, n, p) }; sider[p + 10] = { navn: 'I morgen, ' + n, lag: () => vaer('imorgen', g, n, p + 10) }; });
  const fly = Object.keys(LUFTHAVN).filter(k => data.fly?.[k]);
  fly.forEach((k, i) => { sider[721 + i] = { navn: 'Fly ' + LUFTHAVN[k], lag: () => flyside(k) }; });
  sider[720] = { navn: 'Fly, oversikt', lag: () => [[tittelrad(1, 'FLY AVGANG OG ANKOMST', W, B), ...fly.map((k, i) => ({ r: 4 + i, deler: punktlinje(LUFTHAVN[k], 721 + i, i % 2 ? C : W, i % 2 ? C : W) })),
    ...(fly.length ? melding(17, 'Tidene hentes omtrent hvert kvarter og kan være litt gamle. Sjekk avinor.no før du reiser.', C) : melding(5, 'Får ikke flytider fra Avinor akkurat nå.'))]] };
  data.kilder.forEach((k, i) => { sider[871 + i] = { lag: () => liste(alle.filter(s => s.kilde === k.id), k.navn.toUpperCase()) }; });
  sider[870] = { navn: 'Kilder', lag: () => {
    const rader = [tittelrad(1, 'KILDER', W, B)]; let r = 3;
    data.kilder.forEach((k, i) => rader.push({ r: r++, deler: [d(enkel(k.navn).padEnd(20), i % 2 ? C : W, { til: 871 + i }), d((k.ok ? k.antall + ' saker' : 'svarer ikke').padEnd(17), k.ok ? G : '#f55', { til: 871 + i }), d(String(871 + i), C, { til: 871 + i })] }));
    rader.push(...melding(20, 'Overskrifter og ingresser tilhører kildene. Privat hobbyside, ikke tilknyttet NRK.', C));
    return [rader]; } };
  sider[890] = { navn: 'Sideoversikt', lag: () => {
    const s = Object.keys(sider).map(Number).filter(n => sider[n].navn && n !== 890), ut = [];
    for (let i = 0; i < s.length; i += 18) ut.push([tittelrad(1, 'SIDEOVERSIKT', W, B), ...s.slice(i, i + 18).map((n, j) => ({ r: 4 + j, deler: punktlinje(sider[n].navn, n, j % 2 ? C : W, j % 2 ? C : W) }))]);
    return ut; } };
}

/* ---------- tegning ---------- */
function tegnRad(rad) {
  const el = document.createElement('div');
  el.className = 'rad' + (rad.dobbel ? ' dobbel' : ''); el.style.top = rad.r * RADH + 'px';
  for (const x of rad.deler) {
    const s = document.createElement(x.til || x.url ? 'a' : 'span');
    s.textContent = x.t; s.style.color = x.c; if (x.b) s.style.background = x.b; if (x.id) s.id = x.id; if (x.bred) s.style.width = '160px';
    if (x.til) s.href = '#' + x.til;
    if (x.url && /^https?:\/\//.test(x.url)) { s.href = x.url; s.target = '_blank'; s.rel = 'noopener noreferrer'; }
    el.append(s);
  }
  return el;
}
function tegn() {
  const p = sider[side]; let deler;
  if (!data) deler = [melding(6, feil ? 'Får ikke kontakt med senderen. Sjekk nettet, så prøver vi igjen av seg selv.' : 'Søker ...', Y)];
  else deler = p ? p.lag() : [[...melding(8, `Side ${side} er ikke i bruk.`, Y), { r: 11, deler: [d(' Til forsiden  '.padEnd(16), W, { til: 100 }), d('100', Y, { til: 100 })] }]];
  under = Math.max(0, Math.min(under, deler.length - 1));
  const rader = deler[under], ut = [tegnRad({ r: 0, deler: [d('', W, { id: 'nr' }), d(' Per-Einars TTV ', W, { til: 100 }), d('', W, { id: 'ur' })] })];
  for (const r of rader) if (r.svg) { const t = document.createElement('template'); t.innerHTML = r.svg; ut.push(t.content.firstChild); } else ut.push(tegnRad(r));
  if (deler.length > 1) ut.push(tegnRad({ r: 23, deler: [d(' < Forrige'.padEnd(14), under ? C : '#555', { del: 1 }), d(`${under + 1}/${deler.length}`.padStart(6).padEnd(11), W), d('Neste > '.padStart(15), under < deler.length - 1 ? C : '#555')] }));
  ut.push(tegnRad({ r: 24, deler: HURTIG.map(([n, s, c]) => d(' ' + n, c, { til: s, bred: 1 })) }));
  skjerm.replaceChildren(...ut);
  if (deler.length > 1) { const s = skjerm.children[ut.length - 2].children; s[0].onclick = () => bla(-1); s[2].onclick = () => bla(1); s[0].style.cursor = s[2].style.cursor = 'pointer'; }
  hode(); document.title = `${side} – Per-Einars Tekst TV`;
}
let dagNaa = '';
function hode() {
  const idag = fDel.format(Date.now());
  if (dagNaa && dagNaa !== idag) { dagNaa = idag; return tegn(); }
  dagNaa = idag;
  const nr = $('#nr'), ur = $('#ur'); if (!nr) return;
  nr.textContent = ' ' + (inntasting ? inntasting.padEnd(3, '-') : rull || side);
  nr.style.color = inntasting ? Y : W;
  const t = Date.now(); ur.textContent = `${dato(t)} `.padStart(11) + fUr.format(t); ur.style.color = W;
}

/* ---------- styring ---------- */
function gaTil(n, u = 0) { inntasting = ''; if (location.hash === '#' + n) { side = n; under = u; tegn(); } else location.hash = n; }
function bla(r) { const f = under; under += r; tegn(); if (under === f && sider[side]?.id) nabo(r); }
function nabo(r) { const a = Object.keys(sider).map(Number).sort((x, y) => x - y); if (!a.length) return;
  gaTil(r > 0 ? a.find(x => x > side) ?? a[0] : a.filter(x => x < side).pop() ?? a[a.length - 1]); }
function siffer(n) {
  if (!inntasting && n === '0') return;
  inntasting += n; clearTimeout(teller);
  if (inntasting.length === 3) sok(+inntasting); else teller = setTimeout(() => { inntasting = ''; hode(); }, 4000);
  hode();
}
// Den klassiske ventingen: sidetallet ruller før siden dukker opp
function sok(mal) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return gaTil(mal);
  let i = 0; clearInterval(sok.t);
  sok.t = setInterval(() => { rull = Math.max(100, mal - 8 + i); hode(); if (++i > 8) { clearInterval(sok.t); rull = 0; gaTil(mal); } }, 55);
}
function fraHash() { const n = +location.hash.slice(1); side = n >= 100 && n <= 899 ? n : 100; under = 0; inntasting = ''; clearInterval(sok.t); rull = 0; tegn(); }
addEventListener('hashchange', fraHash);
document.querySelectorAll('[data-f]').forEach(b => { const [n, s] = HURTIG[b.dataset.f]; b.setAttribute('aria-label', `${n}, side ${s}`); b.onclick = () => gaTil(s); });
document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => siffer(b.dataset.n));
document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => nabo(+b.dataset.d));
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^\d$/.test(e.key)) siffer(e.key);
  else if (e.key === 'ArrowLeft') bla(-1); else if (e.key === 'ArrowRight') bla(1);
  else if (e.key === 'ArrowUp') { e.preventDefault(); nabo(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); nabo(1); }
  else if (e.key === 'Escape' || e.key === 'Home') gaTil(100);
});
let sx = null, sy = 0;
tv.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
tv.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) bla(dx < 0 ? 1 : -1); }, { passive: true });

/* ---------- skalering: fyller mobilen, 4:3 på stor skjerm ---------- */
function skaler() {
  const b = tv.clientWidth, h = tv.clientHeight; let w = b - 12, hh = Math.min(h, b * 1.45);
  if (b > h * 4 / 3) { hh = h; w = h * 4 / 3; }
  skjerm.style.transform = `translate(${(b - w) / 2}px,${Math.max(0, (h - hh) / 2)}px) scale(${w / 640},${hh / 850})`;
}
addEventListener('resize', skaler); new ResizeObserver(skaler).observe(tv);

/* ---------- data ---------- */
async function last() {
  try {
    const ny = window.TEKSTTV_DATA || await (await fetch('data/news.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' })).json();
    if (data && ny.oppdatert === data.oppdatert) return;
    const id = sider[side]?.id; data = ny; feil = false; bygg();
    // Leser du en artikkel som har fått nytt sidetall, følger skjermen med saken
    if (id) { const n = Object.keys(sider).find(k => sider[k].id === id); if (n && +n !== side) { side = +n; history.replaceState(null, '', '#' + n); } }
    tegn();
  } catch { feil = true; if (!data) tegn(); }
}
skaler(); fraHash(); last();
setInterval(hode, 1000); setInterval(last, 120000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) last(); });
})();
