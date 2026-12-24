// Henter RSS, vær og flytider og skriver public/data/news.json. Ingen avhengigheter (Node 20+).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const REPO = process.env.GITHUB_REPOSITORY || 'of4fiskebeck/Pappa-TV';
const UA = `PerEinarsTekstTV/1.0 (+https://github.com/${REPO})`;
const KATS = ['varanger', 'finnmark', 'troms', 'nordland', 'nord', 'norge', 'verden', 'nordsport', 'sport'];
const NORD = KATS.slice(0, 5);
const TIMER = 3600e3;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', ndash: '–', mdash: '–', hellip: '…', aring: 'å', Aring: 'Å', oslash: 'ø', Oslash: 'Ø', aelig: 'æ', AElig: 'Æ', eacute: 'é', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', shy: '' };
const kode = n => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
const dekod = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] !== '#' ? (ENT[e] ?? m) : kode(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)));

export function rens(s = '') {
  const cdata = /<!\[CDATA\[/.test(s);
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  if (!cdata) s = dekod(s);
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, ' ');
  return dekod(s).replace(/[\u00ad\u200b-\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}
const kutt = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …');
const felt = (x, navn) => x.match(new RegExp(`<${navn}(?:\\s[^>]*)?>([\\s\\S]*?)</${navn}>`, 'i'))?.[1];

// Stedsnavn som avgjør hvilken landsdel-side en sak havner på (skiller store og små bokstaver)
const STED = {
  varanger: 'Varanger|Vadsø|Vardø|Kirkenes|Tana|Nesseby|Unjárga|Båtsfjord|Berlevåg|Bugøynes|Pasvik|Kiberg|Bjørnevatn|Storskog|Sydvaranger|Grense Jakobselv',
  finnmark: 'Finnmark|Alta|Hammerfest|Honningsvåg|Nordkapp|Karasjok|Kautokeino|Porsanger|Lakselv|Mehamn|Gamvik|Kjøllefjord|Lebesby|Måsøy|Havøysund|Hasvik|Øksfjord|Skaidi|Melkøya|Kárášjo|Guovdageai',
  troms: 'Troms|Tromsø|Harstad|Senja|Finnsnes|Bardufoss|Målselv|Bardu|Skjervøy|Nordreisa|Storslett|Kvænangen|Lyngen|Storfjord|Balsfjord|Karlsøy|Kåfjord|Skibotn|Setermoen|Kvæfjord|TIL',
  nordland: 'Nordland|Bodø|Glimt|Narvik|Lofoten|Svolvær|Leknes|Vesterålen|Sortland|Stokmarknes|Andøya|Andenes|Fauske|Saltdal|Mo i Rana|Mosjøen|Helgeland|Sandnessjøen|Brønnøysund|Røst|Værøy|Steigen|Hamarøy|Evenes|Saltstraumen'
};
const RE = Object.entries(STED).map(([k, s]) => [k, new RegExp(`(?<![\\p{L}\\d])(?:${s})(?:s|er|ere|ing|ingen|væring|væringen)?(?![\\p{L}\\d])`, 'gu')]);
export function landsdel(tittel, ingress) {
  let best = null, mest = 0;
  for (const [k, re] of RE) { const n = 2 * (tittel.match(re) || []).length + (ingress.match(re) || []).length; if (n > mest) { mest = n; best = k; } }
  if (!best && /(?<!\p{L})(?:Nord-Norge|[Nn]ordnorsk\p{L}*|Finnmarksvidda|Sápmi|Sametinget)/u.test(tittel + ' ' + ingress)) best = 'nord';
  return best;
}
export function gjettKat(sak, kategorier, standard, fast) {
  let sti = ''; try { const u = new URL(sak.lenke); sti = u.hostname + u.pathname; } catch {}
  const h = (sti + ' ' + kategorier).toLowerCase();
  const sted = landsdel(sak.tittel, sak.ingress), nord = NORD.includes(standard);
  if (standard === 'sport' || /(?<!tran)sport|fotball|langrenn|skiskyting|handball/.test(h)) return nord || sted ? 'nordsport' : 'sport';
  if (fast) return standard;
  if (sted && standard !== 'verden') return sted;
  if (!nord && /urix|utenriks|\/verden|ukraina/.test(h)) return 'verden';
  return standard;
}
// Leserinnlegg, reklame og lignende hører ikke hjemme på tekst-TV
const uaktuell = u => /\/(meninger|mening|opinions?|debatt|ytring|leder|kommentar|kronikk|ordetfritt|annonse|annonsorinnhold|partnerstudio|dodsfall)(\/|$)/i.test(u.split(/[?#]/)[0]);
const UTEN = /^(leserinnlegg|leder|debatt|kronikk|kommentar|annonse) ?:|quiz|julekalender/i;

export function lesFeed(xml, kilde, kat, fast) {
  const ut = [];
  for (const [, x] of xml.matchAll(/<(?:item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/(?:item|entry)>/gi)) {
    const tittel = rens(felt(x, 'title'));
    let lenke = rens(felt(x, 'link'));
    if (!lenke) lenke = dekod(x.match(/<link[^>]*href=["']([^"']+)/i)?.[1] || '');
    if (!/^https?:\/\//.test(lenke)) lenke = rens(felt(x, 'guid'));
    if (!tittel || !/^https?:\/\//.test(lenke) || uaktuell(lenke) || UTEN.test(tittel)) continue;
    const t = Date.parse(rens(felt(x, 'pubDate') || felt(x, 'published') || felt(x, 'dc:date') || felt(x, 'updated')));
    const kategorier = [...x.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map(m => rens(m[1])).join(' ');
    let ingress = rens(felt(x, 'description') || felt(x, 'summary'));
    ingress = ingress.replace(/ ?(The post|Innlegget) .{0,300}(appeared first on|dukket først opp på) .*$/, '');  // WordPress-hale
    if (ingress === tittel) ingress = '';
    const sak = { kilde, tittel: kutt(tittel, 180), ingress: kutt(ingress, 480), lenke, tid: Number.isFinite(t) ? Math.min(t, Date.now()) : null };
    ut.push({ ...sak, kat: gjettKat(sak, kategorier, kat, fast) });
  }
  return ut;
}

async function hent(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/rss+xml, application/xml, application/json, */*' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  const hode = (r.headers.get('content-type') || '') + buf.subarray(0, 200).toString('latin1');
  return new TextDecoder(/iso-8859-1|windows-1252/i.test(hode) ? 'windows-1252' : 'utf-8').decode(buf);
}

async function hentKilde(k) {
  const saker = [], feil = [];
  for (const f of k.feeds) {
    let siste = '';
    for (const url of f.url) {
      try {
        const s = lesFeed(await hent(url), k.id, f.kat, k.fast);
        if (!s.length) throw new Error('ingen saker i svaret');
        saker.push(...s); siste = ''; break;
      } catch (e) { siste = e.name === 'TimeoutError' ? 'tidsavbrudd' : e.cause?.code || e.message; }
    }
    if (siste) { feil.push(siste); console.log(`  ! ${k.navn}: ${f.url[0]} – ${siste}`); }
  }
  console.log(`${saker.length ? 'OK ' : 'FEIL'} ${k.navn}: ${saker.length} saker`);
  return { saker, feil: feil[0] || '' };
}

const nokkel = s => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '');
export function rydd(saker, na = Date.now(), timer = {}) {
  const sett = new Set(), antall = {};
  return saker.filter(s => na - (s.tid ?? na) < (timer[s.kilde] || 72) * TIMER)
    .sort((a, b) => (b.tid ?? 0) - (a.tid ?? 0))
    .filter(s => {
      const a = s.lenke.split(/[?#]/)[0], b = nokkel(s.tittel);
      if (sett.has(a) || sett.has(b)) return false;
      const n = s.kilde + s.kat;            // hindrer at én avis fyller hele kategorien
      if ((antall[n] = (antall[n] || 0) + 1) > 12) return false;
      sett.add(a).add(b); return true;
    });
}

async function hentVaer(grupper) {
  const steder = Object.entries(grupper).flatMap(([g, l]) => l.map(s => [...s, g]));
  const res = await Promise.all(steder.map(async ([navn, lat, lon, gruppe]) => {
    try {
      const j = JSON.parse(await hent(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`));
      const ts = j.properties.timeseries;
      const punkt = p => ({ temp: p.data.instant.details.air_temperature, vind: p.data.instant.details.wind_speed,
        symbol: (p.data.next_1_hours || p.data.next_6_hours || p.data.next_12_hours)?.summary.symbol_code || '' });
      const naa = [...ts].reverse().find(p => Date.parse(p.time) <= Date.now()) || ts[0];
      const d = new Date(Date.now() + 24 * TIMER); d.setUTCHours(12, 0, 0, 0);
      const imorgen = ts.find(p => Date.parse(p.time) >= +d);
      return { navn, gruppe, lat, lon, naa: punkt(naa), imorgen: imorgen ? punkt(imorgen) : null };
    } catch (e) { console.log(`  ! Vær ${navn}: ${e.message}`); return null; }
  }));
  return res.filter(Boolean);
}

export function lesFly(xml) {
  return [...xml.matchAll(/<flight\s[^>]*>([\s\S]*?)<\/flight>/gi)].map(([, x]) => {
    const st = x.match(/<status\s([^>]*)>/i)?.[1] || '', tid = Date.parse(felt(x, 'schedule_time'));
    return { nr: rens(felt(x, 'flight_id')), retning: rens(felt(x, 'arr_dep')), sted: rens(felt(x, 'airport')), tid,
      kode: st.match(/code="(\w)"/)?.[1] || '', ny: Date.parse(st.match(/time="([^"]+)"/)?.[1]) || null };
  }).filter(f => f.nr && f.tid && /^[AD]$/.test(f.retning)).sort((a, b) => a.tid - b.tid);
}
async function hentFly(koder) {
  const ut = {};
  await Promise.all(koder.map(async k => {
    try { ut[k] = lesFly(await hent(`https://asrv.avinor.no/XmlFeed/v1.0?airport=${k}&TimeFrom=1&TimeTo=16`)); }
    catch (e) { console.log(`  ! Fly ${k}: ${e.cause?.code || e.message}`); }
  }));
  console.log('Fly: ' + Object.entries(ut).map(([k, f]) => `${k} ${f.length}`).join(', '));
  return ut;
}

async function main() {
  const oppsett = JSON.parse(await readFile(process.env.FEEDS || 'feeds.json', 'utf8'));
  let forrige = null;
  const [eier, repo] = REPO.split('/');
  try { forrige = JSON.parse(await hent(process.env.FORRIGE || `https://${eier}.github.io/${repo}/data/news.json`)); } catch {}
  const [res, vaer, fly] = await Promise.all([Promise.all(oppsett.kilder.map(hentKilde)), hentVaer(oppsett.steder), hentFly(oppsett.flyplasser)]);
  let saker = [];
  const kilder = oppsett.kilder.map((k, i) => {
    const { saker: s, feil } = res[i];
    // Svarer ikke kilden, beholdes sakene fra sist (de faller ut når de blir for gamle)
    saker.push(...(s.length ? s : (forrige?.saker || []).filter(x => x.kilde === k.id)));
    return { id: k.id, navn: k.navn, ok: s.length > 0, antall: s.length, feil };
  });
  saker = rydd(saker, Date.now(), Object.fromEntries(oppsett.kilder.map(k => [k.id, k.timer])));
  const ut = { oppdatert: Date.now(), kilder, saker, vaer: vaer.length ? vaer : forrige?.vaer || [], fly };
  await mkdir('public/data', { recursive: true });
  await writeFile('public/data/news.json', JSON.stringify(ut));
  for (const s of saker) console.log(`SAK|${s.kat}|${s.kilde}|${s.tid}|${s.tittel}|${s.ingress.slice(0, 200)}`);
  console.log(`Skrev ${saker.length} saker, ${ut.vaer.length} værsteder. ${KATS.map(k => k + ':' + saker.filter(s => s.kat === k).length).join(' ')}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
