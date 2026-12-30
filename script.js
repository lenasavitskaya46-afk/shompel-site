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
    const list = section.querySelector('.match-list');
    const show = value => value ?? '—';
    data.matches.forEach((m, index) => {
      const row = document.createElement('a');
      row.className = 'match-row ' + (m.win ? 'win' : 'loss');
      row.hidden = index >= 10;
      row.href = 'https://www.faceit.com/ru/cs2/room/' + encodeURIComponent(m.id);
      row.target = '_blank';
      row.rel = 'noopener noreferrer';
      const date = m.finished ? new Date(m.finished).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) : '—';
      [m.win ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ', m.map, show(m.score), [m.kills, m.deaths, m.assists].map(show).join(' / '), 'K/D ' + show(m.kd), date]
        .forEach(text => row.appendChild(document.createElement('span')).textContent = text);
      list.appendChild(row);
    });
    // сначала 10 матчей, кнопка раскрывает ещё по 10 и сворачивает обратно
    const more = section.querySelector('.match-more');
    let shown = 10;
    const update = () => {
      [...list.children].forEach((row, index) => { row.hidden = index >= shown; });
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
