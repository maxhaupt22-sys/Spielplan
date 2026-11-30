#!/usr/bin/env node
/*
  Baut aus der Spielplan-PDF im Ordner "spielplan/" die Webseite.

  node scripts/build.js            -> Webseite in _site/ (für GitHub Pages)
  node scripts/build.js app <dir>  -> einzelne App-Dateien in <dir>:
                                      Spielplan-App.html (offline) und spielplan.html (Claude-Artifact)
*/
const fs = require('fs');
const path = require('path');
const SP = require('../app/lib.js');

const ROOT = path.join(__dirname, '..');
const PDF_DIR = path.join(ROOT, 'spielplan');
const COLORS_FILE = path.join(ROOT, 'vereinsfarben.json');

function findPdf() {
  if (!fs.existsSync(PDF_DIR)) throw new Error('Ordner "spielplan" fehlt.');
  const pdfs = fs.readdirSync(PDF_DIR).filter((f) => /\.pdf$/i.test(f)).sort();
  if (!pdfs.length) throw new Error('Keine PDF im Ordner "spielplan" gefunden.');
  if (pdfs.length > 1) console.warn('Mehrere PDFs gefunden, verwende: ' + pdfs[pdfs.length - 1] + ' (lösch die alten aus dem Ordner)');
  return path.join(PDF_DIR, pdfs[pdfs.length - 1]);
}

async function readPdf(file) {
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0, isEvalSupported: false }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const tc = await (await doc.getPage(n)).getTextContent();
    pages.push({ items: tc.items.filter((i) => typeof i.str === 'string').map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5] })) });
  }
  return SP.parseSchedule(pages);
}

function readColors() {
  if (!fs.existsSync(COLORS_FILE)) return {};
  const raw = JSON.parse(fs.readFileSync(COLORS_FILE, 'utf8'));
  const out = {};
  Object.keys(raw).forEach((team) => {
    if (team.startsWith('_')) return;
    const c = raw[team];
    if (c && /^#[0-9a-f]{6}$/i.test(c.hauptfarbe) && /^#[0-9a-f]{6}$/i.test(c.zweitfarbe)) out[team] = { c1: c.hauptfarbe, c2: c.zweitfarbe };
    else console.warn('Vereinsfarben für "' + team + '" ignoriert: Farben bitte als #rrggbb angeben.');
  });
  return out;
}

function renderPage(data) {
  const tpl = fs.readFileSync(path.join(ROOT, 'app', 'template.html'), 'utf8');
  const lib = fs.readFileSync(path.join(ROOT, 'app', 'lib.js'), 'utf8');
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return tpl.replace('__LIB__', () => lib).replace('__DATA__', () => json);
}

function fullDocument(page) {
  return '<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' +
    '<style>[hidden]{display:none!important}body{margin:0}img{max-width:100%}</style>\n</head>\n<body>\n' +
    page + '\n</body>\n</html>\n';
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

async function main() {
  const mode = process.argv[2] || 'site';
  const pdf = findPdf();
  const data = await readPdf(pdf);
  if (!data.games.length) throw new Error('In ' + path.basename(pdf) + ' wurde keine Spieltabelle erkannt.');
  if (!data.title) data.title = path.basename(pdf, '.pdf');
  const colors = readColors();
  if (Object.keys(colors).length) data.colors = colors;
  console.log(path.basename(pdf) + ': ' + data.games.length + ' Spiele, ' + SP.teams(data).length + ' Mannschaften, Stand ' + (data.stand || '?'));

  if (mode === 'site') {
    const out = path.join(ROOT, '_site');
    fs.rmSync(out, { recursive: true, force: true });
    data.hosted = true;
    write(path.join(out, 'index.html'), fullDocument(renderPage(data)));
    write(path.join(out, 'data.json'), JSON.stringify(data));
    write(path.join(out, '.nojekyll'), '');
    fs.copyFileSync(pdf, path.join(out, 'spielplan.pdf'));
    const files = SP.siteFiles(data);
    files.forEach((f) => write(path.join(out, f.path), f.content));
    console.log('Webseite gebaut: _site/ (' + files.length + ' Kalenderdateien)');
  } else if (mode === 'app') {
    const out = path.resolve(process.argv[3] || '.');
    const page = renderPage(data);
    write(path.join(out, 'spielplan.html'), page);
    write(path.join(out, 'Spielplan-App.html'), fullDocument(page));
    console.log('App-Dateien gebaut in ' + out);
  } else {
    throw new Error('Unbekannter Modus: ' + mode);
  }
}

main().catch((e) => { console.error('Fehler: ' + e.message); process.exit(1); });
