document.addEventListener('DOMContentLoaded', () => {
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('open', !open);
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }));
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // счётчики: цифры набегают от нуля до значения из HTML
  if (!still) document.querySelectorAll('.quick-card strong, .stat-card strong, .elo-row strong, .elo-display strong').forEach(el => {
    const text = el.textContent;
    const match = text.match(/^([\d\s.]+)(%?)$/);
    if (!match) return;
    const raw = match[1].replace(/\s/g, '');
    const target = Number(raw);
    const digits = (raw.split('.')[1] || '').length;
    const start = performance.now();
    const step = now => {
      const p = Math.min((now - start) / 1100, 1);
      if (p === 1) { if (!el.dataset.fresh) el.textContent = text; return; }
      if (el.dataset.fresh) return;
      const value = target * (1 - Math.pow(1 - p, 3));
      el.textContent = (digits ? value.toFixed(digits) : Math.round(value).toLocaleString('ru-RU')) + match[2];
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  if ('IntersectionObserver' in window) {
    const items = document.querySelectorAll('.quick-card, .platform-card, .feature-card, .setup-card, .stat-card, .info-card');
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
    }), { threshold: 0.08 });
    items.forEach(item => { item.classList.add('reveal'); observer.observe(item); });
  }
});

document.querySelectorAll('[data-copy]').forEach(button => {
  button.addEventListener('click', () => {
    navigator.clipboard.writeText(button.dataset.copy)
      .then(() => { button.textContent = 'СКОПИРОВАНО'; })
      .catch(() => { button.textContent = 'ВЫДЕЛИ КОД И СКОПИРУЙ'; });
  });
});

fetch('leetify.json')
  .then(r => r.ok ? r.json() : Promise.reject())
  .then(data => {
    document.querySelectorAll('[data-leetify]').forEach(el => {
      const value = data[el.dataset.leetify];
      if (typeof value === 'number') {
        el.dataset.fresh = '1';
        el.textContent = Math.round(value).toLocaleString('ru-RU');
      }
    });
  })
  .catch(() => {});

// помощники и таблица матчей: главная и страница FACEIT
const matchTools = (() => {
  const add = (parent, tag, text, className) => {
    const el = parent.appendChild(document.createElement(tag));
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const tone = (value, good, bad = good) => value == null ? '' : value >= good ? 'good' : value < bad ? 'bad' : '';
  const fixed = (value, digits) => value == null ? '—' : value.toFixed(digits);
  const title = map => map ? map[0].toUpperCase() + map.slice(1) : '—';
  return { add, tone, fixed, title };
})();

function fillMatches(section, data, count) {
  const { add, tone, fixed, title } = matchTools;
  const matches = data.matches;
  const elo = Object.fromEntries((data.history || []).map(p => [p.id, p.elo]));
  const table = section;
  matches.slice(0, count).forEach((m, i) => {
    const row = add(table.querySelector('tbody'), 'tr', undefined, m.win ? 'win' : 'loss');
    const date = m.finished ? new Date(m.finished) : null;
    add(row, 'td', date ? date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

    // свой счёт слева: при победе больший, при поражении меньший
    const rounds = String(m.score || '').split('/').map(Number).sort((a, b) => m.win ? b - a : a - b);
    const result = add(row, 'td', undefined, m.win ? 'good' : 'bad');
    add(result, 'span', m.win ? 'В' : 'П', 'badge ' + (m.win ? 'good' : 'bad'));
    const link = add(result, 'a', rounds.length === 2 ? rounds.join(' : ') : '—');
    link.href = 'https://www.faceit.com/ru/cs2/room/' + encodeURIComponent(m.id);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';

    const cell = add(row, 'td', elo[m.id] ?? '—');
    const before = matches[i + 1] && elo[matches[i + 1].id];
    if (elo[m.id] != null && before != null) {
      const delta = elo[m.id] - before;
      add(cell, 'span', (delta >= 0 ? '↑ ' : '↓ ') + Math.abs(delta), 'delta ' + (delta >= 0 ? 'good' : 'bad'));
    }

    const score = add(row, 'td');
    const colour = tone(m.kd, 1);
    add(score, 'span', m.kills ?? '—', colour);
    add(score, 'span', ' / ');
    add(score, 'span', m.deaths ?? '—', colour);
    add(score, 'span', ' / ' + (m.assists ?? '—'));

    add(row, 'td', fixed(m.kd, 2), colour);
    add(row, 'td', fixed(m.kr, 2), tone(m.kr, 0.7));
    add(row, 'td', fixed(m.adr, 1), tone(m.adr, 80, 75));
    add(row, 'td', m.hs == null ? '—' : m.hs + '%');
    add(row, 'td', title(m.map));
  });
}

fetch('faceit.json', { cache: 'no-cache' })
  .then(r => r.ok ? r.json() : Promise.reject())
  .then(data => {
    const updated = 'Обновлено ' + new Date(data.updated).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const values = { level: data.level, elo: data.elo, updated };
    document.querySelectorAll('[data-faceit]').forEach(el => {
      el.dataset.fresh = '1';
      el.textContent = values[el.dataset.faceit];
    });
    // полоска до следующего уровня: нижние границы уровней FACEIT CS2
    const floors = [100, 501, 751, 901, 1051, 1201, 1351, 1531, 1751, 2001];
    const progress = document.querySelector('.elo-progress');
    if (progress) {
      const from = floors[data.level - 1];
      const next = floors[data.level];
      const share = next ? Math.min(Math.max((data.elo - from) / (next - from), 0), 1) : 1;
      const [left, middle, right] = progress.querySelector('.elo-scale').children;
      progress.querySelector('i').style.width = share * 100 + '%';
      left.textContent = from;
      middle.textContent = next ? `ДО ${data.level + 1} LVL: ${Math.max(next - data.elo, 0)} ELO` : 'МАКСИМАЛЬНЫЙ УРОВЕНЬ';
      right.textContent = next || '';
      progress.hidden = false;
    }
    // форма за 5 игр: слева самый свежий матч
    const form = document.querySelector('.form-row');
    if (form && data.matches.length) {
      data.matches.slice(0, 5).forEach(m => {
        const square = document.createElement('i');
        square.className = m.win ? 'win' : 'loss';
        square.textContent = m.win ? 'В' : 'П';
        square.title = (m.win ? 'Победа' : 'Поражение') + ' · ' + m.map + ' · ' + (m.score ?? '');
        form.querySelector('.form-squares').appendChild(square);
      });
      const first = data.matches[0].win;
      let streak = data.matches.findIndex(m => m.win !== first);
      if (streak < 0) streak = data.matches.length;
      const label = form.querySelector('b');
      label.textContent = `СЕРИЯ: ${streak}${first ? 'В' : 'П'}`;
      label.className = first ? 'win' : 'loss';
      form.hidden = false;
    }
    const section = document.getElementById('faceit-matches');
    if (!section || !data.matches.length) return;
    // сначала 10 матчей, кнопка раскрывает ещё по 10 и сворачивает обратно
    const more = section.querySelector('.match-more');
    let shown = 10;
    const update = () => {
      section.querySelector('tbody').replaceChildren();
      fillMatches(section, data, shown);
      more.textContent = shown < data.matches.length ? 'ПОКАЗАТЬ ЕЩЁ 10' : 'СВЕРНУТЬ';
    };
    more.hidden = data.matches.length <= 10;
    more.addEventListener('click', () => {
      if (shown < data.matches.length) shown += 10;
      else { shown = 10; section.scrollIntoView(); }
      update();
    });
    update();
    section.hidden = false;
  })
  .catch(() => {});
