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
