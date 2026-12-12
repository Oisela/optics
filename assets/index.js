// Overview page: chapters and cards are built from the catalog.
import { CHAPTERS, ITEMS, SITE } from './catalog.js';
import { copyText, toggleTheme, pageURL, feedbackURL } from './kit.js';

const toc = document.getElementById('toc');
const host = document.getElementById('chapters');
const linkIcon = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6.8 9.2a3 3 0 0 0 4.2 0l2.2-2.2a3 3 0 0 0-4.2-4.2l-.9.9"/><path d="M9.2 6.8a3 3 0 0 0-4.2 0L2.8 9a3 3 0 0 0 4.2 4.2l.9-.9"/></svg>';
const theme = () => document.documentElement.dataset.theme || 'light';

for (const ch of CHAPTERS) {
  const items = ITEMS.filter((i) => i.ch === ch.n && i.ready);
  if (!items.length) continue;
  const a = document.createElement('a');
  a.href = `#ch${ch.n}`; a.innerHTML = `<b>${ch.n}</b><span>${ch.title}</span>`;
  toc.append(a);

  const sec = document.createElement('section');
  sec.className = 'chapter'; sec.id = `ch${ch.n}`;
  sec.innerHTML = `<h2><span class="n">${ch.n}</span>${ch.title}</h2><p>${ch.blurb}</p><div class="cards"></div>`;
  const cards = sec.querySelector('.cards');
  for (const it of items) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `<a class="thumb" href="${it.slug}/" tabindex="-1" aria-hidden="true"><img loading="lazy" alt="" data-slug="${it.slug}" src="thumbs/${it.slug}-${theme()}.jpg"></a>
      <div class="body"><div class="sec">Section ${it.sec}</div><h3><a href="${it.slug}/">${it.title}</a></h3><p>${it.blurb}</p>
      <div class="row"><a class="btn primary" href="${it.slug}/">Open</a><button type="button" class="copy">${linkIcon} Copy link</button></div></div>`;
    card.querySelector('.copy').onclick = (e) => copyText(pageURL(it.slug), e.currentTarget, 'Link copied');
    cards.append(card);
  }
  host.append(sec);
}

const swap = () => document.querySelectorAll('img[data-slug]').forEach((img) => { img.src = `thumbs/${img.dataset.slug}-${theme()}.jpg`; });
window.addEventListener('themechange', swap);
document.getElementById('themeBtn').onclick = toggleTheme;
document.getElementById('fbBtn').onclick = () => window.open(feedbackURL('overview', location.href), '_blank', 'noopener');
const ver = document.getElementById('ver'); if (ver) ver.textContent = `Version ${SITE.version}`;
