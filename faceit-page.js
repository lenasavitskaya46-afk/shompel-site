// графики и таблицы страницы FACEIT из faceit.json
fetch('faceit.json', { cache: 'no-cache' })
  .then(r => r.ok ? r.json() : Promise.reject())
  .then(data => {
    const matches = data.matches || [];
    const history = data.history || [];
    const { add, tone, fixed, title } = matchTools;

    // график Elo
    const chart = document.getElementById('elo-chart');
    if (history.length > 1) {
      chart.hidden = false;
      const panel = chart.querySelector('.chart-panel');
      const draw = () => {
        const W = Math.max(panel.clientWidth - 32, 260), H = 240, L = 44, R = 16, T = 24, B = 26;
        const values = history.map(p => p.elo);
        const low = Math.min(...values) - 15, high = Math.max(...values) + 15;
        const x = i => L + i * (W - L - R) / (history.length - 1);
        const y = v => T + (high - v) * (H - T - B) / (high - low);
        const day = t => t ? new Date(t).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) : '';
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        const node = (tag, attrs, text) => {
          const el = svg.appendChild(document.createElementNS(ns, tag));
          Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
          if (text !== undefined) el.textContent = text;
          return el;
        };
        [Math.min(...values), Math.max(...values)].forEach(v => {
          node('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: '#2c3032' });
          node('text', { x: 0, y: y(v) + 4 }, v);
        });
        node('polyline', { points: history.map((p, i) => `${x(i)},${y(p.elo)}`).join(' '), fill: 'none', stroke: '#ff642e', 'stroke-width': 2 });
        history.forEach((p, i) => {
          const colour = i === 0 ? '#989e9f' : p.elo >= history[i - 1].elo ? '#3fbf6a' : '#e5484d';
          const dot = node('circle', { cx: x(i), cy: y(p.elo), r: history.length > 40 ? 2.5 : 4, fill: colour });
          dot.appendChild(document.createElementNS(ns, 'title')).textContent = `${day(p.t)} · ${p.elo} Elo`;
        });
        node('text', { x: L, y: H - 6 }, day(history[0].t));
        node('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, day(history[history.length - 1].t));
        node('text', { x: W - R, y: 12, 'text-anchor': 'end' }, `Сейчас: ${data.elo}`);
        panel.replaceChildren(svg);
      };
      draw();
      addEventListener('resize', draw);
    }

    if (!matches.length) return;

    // статистика по картам
    const maps = {};
    matches.forEach(m => (maps[m.map] = maps[m.map] || []).push(m));
    const mapSection = document.getElementById('map-stats');
    mapSection.querySelector('.section-heading p').textContent = `Матчей в расчёте: ${matches.length}.`;
    Object.entries(maps).sort((a, b) => b[1].length - a[1].length).forEach(([map, list]) => {
      const sum = key => list.reduce((total, m) => total + (m[key] || 0), 0);
      const winrate = Math.round(list.filter(m => m.win).length / list.length * 100);
      const kd = sum('deaths') ? sum('kills') / sum('deaths') : null;
      const withAdr = list.filter(m => m.adr != null);
      const adr = withAdr.length ? sum('adr') / withAdr.length : null;
      const row = add(mapSection.querySelector('tbody'), 'tr');
      add(row, 'td', title(map));
      add(row, 'td', list.length);
      add(row, 'td', winrate + '%', tone(winrate, 50));
      add(row, 'td', fixed(kd, 2), tone(kd, 1));
      add(row, 'td', fixed(adr, 1), tone(adr, 80, 75));
    });
    mapSection.hidden = false;

    // таблица матчей
    const table = document.getElementById('match-table');
    fillMatches(table, data, 20);
    table.hidden = false;
  })
  .catch(() => {});
