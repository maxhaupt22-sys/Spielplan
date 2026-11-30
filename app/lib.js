/* Spielplan-Bibliothek: liest Spielplan-PDFs (Textpositionen aus pdf.js) und baut Kalendereinträge.
   Wird im Browser (App) und in Node (Webseiten-Build) gleich verwendet. */
(function (root) {
  var SP = {};
  var GAME_MIN = 120;

  // ---------- PDF-Tabelle lesen ----------
  // pages: [{items:[{s,x,y}]}]  (y wächst nach oben, PDF-Koordinaten)
  SP.parseSchedule = function (pages) {
    var COLS = [
      ['date', /datum|termin/i], ['nr', /^#$|^nr\.?$|spielnr/i], ['day', /spieltag/i],
      ['t1', /mannschaft\s*1|^heim(mannschaft)?$/i], ['t2', /mannschaft\s*2|^gast(mannschaft)?$/i],
      ['ref', /schiedsgericht|schiri|^sr$/i], ['host', /gastgeber|ausrichter/i],
      ['venue', /austragungsort|spielort|halle|ort/i]
    ];
    var DATE_RE = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/;
    var games = [], title = '', stand = '';
    function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
    function clean(s) { return s.replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim(); }
    pages.forEach(function (page) {
      var items = page.items.filter(function (i) { return i.s.trim() !== ''; });
      items.forEach(function (i) {
        var m = i.s.match(/erstellt am\s*(\d{1,2}\.\d{1,2}\.\d{4})/i);
        if (m) stand = m[1];
        if (!title && /spielplan/i.test(i.s) && !/erstellt/i.test(i.s)) title = i.s.replace(/\s*[—–-]\s*spielplan.*$/i, '').trim();
      });
      var cols = [];
      COLS.forEach(function (c) {
        var hit = items.find(function (i) { return c[1].test(i.s.trim()) && !cols.some(function (k) { return k.it === i; }); });
        if (hit) cols.push({ key: c[0], x: hit.x, y: hit.y, it: hit });
      });
      if (!cols.some(function (c) { return c.key === 't1'; }) || !cols.some(function (c) { return c.key === 't2'; })) return;
      cols.sort(function (a, b) { return a.x - b.x; });
      var headerY = Math.min.apply(null, cols.map(function (c) { return c.y; }));
      function colOf(x) { var k = null; cols.forEach(function (c) { if (x >= c.x - 3) k = c.key; }); return k; }
      var body = items.filter(function (i) { return i.y < headerY - 2; });
      var dateCol = cols.find(function (c) { return c.key === 'date'; });
      var anchors = body.filter(function (i) { return DATE_RE.test(i.s.trim()) && (!dateCol || colOf(i.x) === 'date'); });
      anchors.sort(function (a, b) { return b.y - a.y; });
      anchors.forEach(function (a, idx) {
        var up = idx > 0 ? (anchors[idx - 1].y - a.y) / 2 : 14;
        var down = idx < anchors.length - 1 ? (a.y - anchors[idx + 1].y) / 2 : 14;
        var lo = a.y - Math.min(down, 14), hi = a.y + Math.min(up, 14);
        var cells = {};
        body.forEach(function (i) {
          if (i.y < lo || i.y > hi) return;
          var k = colOf(i.x); if (!k) return;
          (cells[k] = cells[k] || []).push(i);
        });
        function txt(k) {
          var arr = (cells[k] || []).slice().sort(function (p, q) { return (q.y - p.y) || (p.x - q.x); });
          var out = '', lastY = null;
          arr.forEach(function (i) {
            var s = i.s.replace(/\s+/g, ' ').trim(); if (!s) return;
            if (out === '') out = s;
            else if (lastY !== null && Math.abs(lastY - i.y) < 1.5) out += ' ' + s;
            else out += (/[-\/]$/.test(out) ? '' : ' ') + s;
            lastY = i.y;
          });
          return out.trim();
        }
        var m = a.s.trim().match(DATE_RE);
        var yr = +m[3]; if (yr < 100) yr += 2000;
        var hasTime = m[4] != null && !(+m[4] === 0 && +m[5] === 0);
        var ref = txt('ref');
        if (/^[-–—]?$/.test(ref)) ref = '';
        games.push({
          d: yr + '-' + pad(m[2]) + '-' + pad(m[1]),
          t: hasTime ? pad(m[4]) + ':' + m[5] : '',
          nr: txt('nr'), t1: clean(txt('t1')), t2: clean(txt('t2')), ref: clean(ref),
          host: clean(txt('host')), venue: clean(txt('venue'))
        });
      });
    });
    games.sort(function (a, b) { return (a.d + (a.t || '99')).localeCompare(b.d + (b.t || '99')); });
    return { title: title, stand: stand, games: games };
  };

  // ---------- Allgemein ----------
  SP.slug = function (s) { return String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  SP.pad2 = function (n) { return ('0' + n).slice(-2); };
  SP.teams = function (data) {
    var set = {};
    data.games.forEach(function (g) { [g.t1, g.t2].forEach(function (t) { if (t) set[t] = 1; }); });
    return Object.keys(set).sort(function (a, b) { return a.localeCompare(b, 'de'); });
  };
  // opts: {past: bool, noDuty: bool}; today: 'YYYY-MM-DD'
  SP.entriesFor = function (data, team, opts, today) {
    var out = [];
    data.games.forEach(function (g) {
      var role = (g.t1 === team || g.t2 === team) ? 'game' : (g.ref === team ? 'duty' : null);
      if (!role) return;
      if (role === 'duty' && opts && opts.noDuty) return;
      if (opts && !opts.past && today && g.d < today) return;
      out.push({ g: g, role: role, past: !!today && g.d < today, host: g.host === team, s: data });
    });
    return out;
  };
  SP.kind = function (en) { return en.role === 'game' ? (en.host ? 'Heimspiel' : 'Auswärtsspiel') : 'Pfeifen'; };
  SP.opponent = function (en, team) { return en.g.t1 === team ? en.g.t2 : en.g.t1; };
  // Stabile Kennung eines Termins (bleibt gleich, auch wenn sich Datum oder Uhrzeit ändern).
  SP.eventId = function (en) {
    var g = en.g;
    return SP.slug(g.nr ? 'spiel-' + g.nr + '-' + en.role : g.d + '-' + g.t1 + '-' + g.t2 + '-' + en.role);
  };

  // ---------- Kalender ----------
  SP.evTimes = function (g) {
    var p = g.d.split('-');
    if (!g.t) { var d = new Date(+p[0], +p[1] - 1, +p[2]), e = new Date(+p[0], +p[1] - 1, +p[2] + 1); return { allDay: true, s: d, e: e }; }
    var hm = g.t.split(':');
    var s = new Date(+p[0], +p[1] - 1, +p[2], +hm[0], +hm[1]);
    return { allDay: false, s: s, e: new Date(s.getTime() + GAME_MIN * 60000) };
  };
  SP.stamp = function (d, allDay) { var b = d.getFullYear() + SP.pad2(d.getMonth() + 1) + SP.pad2(d.getDate()); return allDay ? b : b + 'T' + SP.pad2(d.getHours()) + SP.pad2(d.getMinutes()) + '00'; };
  SP.evInfo = function (data, en, team) {
    var g = en.g;
    var title = en.role === 'game' ? SP.kind(en) + ' gegen ' + SP.opponent(en, team) : 'Pfeifen: ' + g.t1 + ' – ' + g.t2;
    var lines = [];
    if (en.role === 'duty') lines.push('Wir stellen das Schiedsgericht.');
    else lines.push(g.t1 + ' – ' + g.t2);
    if (data.title) lines.push(data.title + (g.nr ? ' · Spiel ' + g.nr : ''));
    if (en.role === 'game') lines.push('Schiedsgericht: ' + (g.ref || 'noch offen'));
    if (g.host) lines.push('Gastgeber: ' + g.host);
    if (!g.t) lines.push('Uhrzeit noch nicht bekannt');
    lines.push('Spielbeginn kann sich durch vorherige Spiele verzögern.');
    return { title: title, details: lines.join('\n'), location: g.venue || '' };
  };
  SP.googleUrl = function (data, en, team) {
    var t = SP.evTimes(en.g), i = SP.evInfo(data, en, team);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(i.title) +
      '&dates=' + SP.stamp(t.s, t.allDay) + '/' + SP.stamp(t.e, t.allDay) +
      '&details=' + encodeURIComponent(i.details) + '&location=' + encodeURIComponent(i.location) + (t.allDay ? '' : '&ctz=Europe/Berlin');
  };
  function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function utf8len(ch) { var c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; }
  function fold(line) {
    var out = [], cur = '', len = 0;
    for (var ch of line) {
      var b = utf8len(ch);
      if (len + b > 73) { out.push(cur); cur = ' '; len = 1; }
      cur += ch; len += b;
    }
    out.push(cur); return out.join('\r\n');
  }
  // opts: {name: Kalendername, feed: true für Abo-Kalender}
  SP.buildIcs = function (data, list, team, opts) {
    opts = opts || {};
    var p2 = SP.pad2, now = new Date();
    var dtstamp = now.getUTCFullYear() + p2(now.getUTCMonth() + 1) + p2(now.getUTCDate()) + 'T' + p2(now.getUTCHours()) + p2(now.getUTCMinutes()) + '00Z';
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Spielplan Teamansicht//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEsc(opts.name || team), 'X-WR-TIMEZONE:Europe/Berlin'];
    if (opts.feed) L.push('REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H');
    L.push('BEGIN:VTIMEZONE', 'TZID:Europe/Berlin',
      'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
      'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
      'END:VTIMEZONE');
    list.forEach(function (en) {
      var src = en.s || data, t = SP.evTimes(en.g), i = SP.evInfo(src, en, team);
      L.push('BEGIN:VEVENT');
      L.push('UID:' + SP.slug((src.uidBase || src.title || 'spielplan') + '-' + SP.eventId(en) + '-' + team) + '@spielplan-teamansicht');
      L.push('DTSTAMP:' + dtstamp);
      if (t.allDay) { L.push('DTSTART;VALUE=DATE:' + SP.stamp(t.s, true)); L.push('DTEND;VALUE=DATE:' + SP.stamp(t.e, true)); }
      else { L.push('DTSTART;TZID=Europe/Berlin:' + SP.stamp(t.s)); L.push('DTEND;TZID=Europe/Berlin:' + SP.stamp(t.e)); }
      L.push('SUMMARY:' + icsEsc(i.title));
      if (i.location) L.push('LOCATION:' + icsEsc(i.location));
      L.push('DESCRIPTION:' + icsEsc(i.details));
      if (!t.allDay) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(i.title), 'TRIGGER:-PT90M', 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  };

  // ---------- Dateien der Webseite ----------
  // Pfade relativ zur Webseite: kalender/<team>.ics (Abo, ganze Saison) und kalender/<team>/<termin>.ics
  // sid = Kennung des Spielplans (aus dem Dateinamen); ohne sid: alte Pfade aus der ersten Version.
  SP.teamIcsPath = function (team, sid) { return 'kalender/' + (sid ? sid + '/' : '') + SP.slug(team) + '.ics'; };
  SP.eventIcsPath = function (team, en, sid) { return 'kalender/' + (sid ? sid + '/' : '') + SP.slug(team) + '/' + SP.eventId(en) + '.ics'; };
  // schedule: {id, title, uidBase, stand, games}
  SP.siteFiles = function (schedule) {
    var files = [];
    SP.teams(schedule).forEach(function (team) {
      var all = SP.entriesFor(schedule, team, { past: true }, '');
      files.push({ path: SP.teamIcsPath(team, schedule.id), content: SP.buildIcs(schedule, all, team, { name: team + ' – ' + (schedule.title || 'Spielplan'), feed: true }) });
      all.forEach(function (en) { files.push({ path: SP.eventIcsPath(team, en, schedule.id), content: SP.buildIcs(schedule, [en], team, { name: team }) }); });
    });
    return files;
  };
  // Alte Adressen (erste Version ohne Spielplan-Ordner) weiter bedienen: Abo je Mannschaft über alle Spielpläne.
  SP.legacyFiles = function (schedules) {
    var files = [], seen = {}, teams = {};
    schedules.forEach(function (s) { SP.teams(s).forEach(function (t) { teams[t] = 1; }); });
    Object.keys(teams).forEach(function (team) {
      var all = [];
      schedules.forEach(function (s) { all = all.concat(SP.entriesFor(s, team, { past: true }, '')); });
      all.sort(function (a, b) { return (a.g.d + (a.g.t || '99')).localeCompare(b.g.d + (b.g.t || '99')); });
      files.push({ path: SP.teamIcsPath(team), content: SP.buildIcs({}, all, team, { name: team, feed: true }) });
      all.forEach(function (en) {
        var p = SP.eventIcsPath(team, en);
        if (seen[p]) return; seen[p] = 1;
        files.push({ path: p, content: SP.buildIcs({}, [en], team, { name: team }) });
      });
    });
    return files;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = SP; else root.SP = SP;
})(typeof window !== 'undefined' ? window : this);
