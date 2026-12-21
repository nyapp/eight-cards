{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ルール: 読んでいる段に合わせて盤面が進む。動きを減らす設定では、決着した盤面のまま
  const board = $('.board'), steps = $$('.steps li');
  // 実際の置き順(先手1 → 後手2 → 先手2 → 後手2 → 先手1。あなたが先手)で1回だけ置く。先へ進んだらすぐ置き終える
  const cards = $$('.card', board), ORDER = [[0, 'y'], [0, 'o'], [3, 'o'], [1, 'y'], [2, 'y'], [1, 'o'], [2, 'o'], [3, 'y']];
  let timers = [];
  const dealt = () => { timers.forEach(clearTimeout); timers = []; board.classList.remove('dealing'); cards.forEach(c => c.classList.remove('off')); };
  const deal = () => {
    board.classList.add('dealing');
    timers = ORDER.map(([i, who], k) => setTimeout(() => $('.' + who, $$('.col', board)[i]).classList.remove('off'), 150 + k * 240));
    timers.push(setTimeout(dealt, 150 + 8 * 240 + 400));
  };
  const setStep = n => {
    if (n > 1) dealt();
    board.dataset.step = n;
    let o = 0, y = 0;
    $$('.col', board).forEach(c => {
      const on = n >= +c.dataset.at; c.classList.toggle('done', on);
      if (on) c.classList.contains('you') ? y += +c.dataset.pt : o += +c.dataset.pt;
    });
    $('#so').textContent = o; $('#sy').textContent = y;
    steps.forEach((s, i) => s.classList.toggle('on', i === n - 1));
  };
  if (calm) { setStep(5); steps.forEach(s => s.classList.add('on')); }
  else {
    setStep(1);
    if ('IntersectionObserver' in window) {
      cards.forEach(c => c.classList.add('off'));
      const seen = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { seen.disconnect(); if (+board.dataset.step === 1) deal(); } }, { threshold: .5 });
      seen.observe($('.cols', board));
    }
    const pick = () => {
      const line = innerHeight * (innerWidth < 800 ? .8 : .6);
      let n = 1; steps.forEach((s, i) => { if (s.getBoundingClientRect().top < line) n = i + 1; });
      if (n !== +board.dataset.step) setStep(n);
    };
    addEventListener('scroll', pick, { passive: true }); addEventListener('resize', pick); pick();
  }

  // アルカナ: 中央の札に合わせて場の色が変わる。同じ並びを前後に足し、止まったときに真ん中の組へ戻すので、端がない
  const sec = $('.arcana'), ul = $('.arc'), real = $$('li', ul), N = real.length;
  const copy = () => real.map(l => { const c = l.cloneNode(true); c.setAttribute('aria-hidden', 'true'); return c; });
  // 絵は、近づくまで読み込まない
  $$('img', ul).forEach(i => { i.dataset.src = i.getAttribute('src'); i.removeAttribute('src'); });
  ul.prepend(...copy()); ul.append(...copy());
  const load = () => $$('img[data-src]', ul).forEach(i => { i.src = i.dataset.src; i.removeAttribute('data-src'); });
  if ('IntersectionObserver' in window) { const near = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { near.disconnect(); load(); } }, { rootMargin: '900px 0px' }); near.observe(ul); }
  else load();
  const items = $$('li', ul), same = k => items.filter((l, i) => i % N === k % N), nums = $$('.pos button');
  let drawing = false;
  let cur = -1;
  const mid = l => l.offsetLeft + l.offsetWidth / 2;
  const at = () => { const m = ul.scrollLeft + ul.clientWidth / 2; let b = 0, d = 1e9; items.forEach((l, i) => { const e = Math.abs(mid(l) - m); if (e < d) { d = e; b = i; } }); return b; };
  const mark = () => {
    const i = at(); if (i === cur) return;
    const first = cur < 0, was = cur % N, k = i % N; cur = i; if (!first && k === was) return;
    items.forEach((l, j) => l.classList.toggle('now', j % N === k)); if (!drawing) sec.style.backgroundColor = items[i].dataset.bg;
    nums.forEach((d, j) => { d.classList.toggle('on', j === k); d.toggleAttribute('aria-current', j === k); });
  };
  const shift = d => { ul.scrollTo({ left: ul.scrollLeft + d * (items[N].offsetLeft - items[0].offsetLeft), behavior: 'instant' }); mark(); };
  const home = () => { mark(); if (cur < N) shift(1); else if (cur >= 2 * N) shift(-1); };
  const center = (i, now) => ul.scrollTo({ left: mid(items[i]) - ul.clientWidth / 2, behavior: calm || now ? 'instant' : 'smooth' });
  // step: 今の札から何枚動くか
  const move = step => { if (cur + step < 1 || cur + step > 3 * N - 2) home(); center(cur + step); };
  let touching = false, idle;
  const settle = () => { clearTimeout(idle); idle = setTimeout(() => { if (!touching) home(); }, 140); };
  ul.addEventListener('scroll', () => { mark(); settle(); }, { passive: true }); addEventListener('resize', mark);
  const up = real.map((l, i) => l.classList.contains('closed') ? -1 : i).filter(i => i >= 0);
  center(N + (up.length ? up[up.length >> 1] : 4), true); mark();

  // 自動で1枚ずつ回る。札やボタンを押すか、横に送ったら止まる(縦のスクロールでは止まらない)。画面の外・別のタブ・指で触れている間は待つ
  const play = $('#play'); let auto = !calm, seen = false, tick;
  const run = () => { clearTimeout(tick); if (auto && seen && !touching && !document.hidden) tick = setTimeout(() => { move(1); run(); }, 5000); };
  const setAuto = v => { auto = v; play.classList.toggle('paused', !v); play.setAttribute('aria-label', play.title = v ? '自動送りを止める' : '自動で回す'); run(); };
  setAuto(auto);
  play.onclick = () => { if (drawing) return; setAuto(!auto); if (auto) move(1); };
  const hold = v => () => { touching = v; run(); if (!v) settle(); };
  let from;
  ul.addEventListener('touchstart', e => { from = e.touches[0]; hold(true)(); }, { passive: true });
  ul.addEventListener('touchmove', e => { const t = e.touches[0], x = Math.abs(t.clientX - from.clientX); if (auto && x > 8 && x > Math.abs(t.clientY - from.clientY)) setAuto(false); }, { passive: true });
  ['touchend', 'touchcancel'].forEach(t => ul.addEventListener(t, hold(false), { passive: true }));
  ul.addEventListener('wheel', e => { if (auto && Math.abs(e.deltaX) > Math.abs(e.deltaY)) setAuto(false); }, { passive: true });
  document.addEventListener('visibilitychange', run);

  const step = d => { if (drawing) return; setAuto(false); move(d); };
  const near = d => { d = ((d % N) + N) % N; return d > N / 2 ? d - N : d; }; // 近いほうの向き
  $('#prev').onclick = () => step(-1);
  $('#next').onclick = () => step(1);
  nums.forEach((b, k) => { b.onclick = () => step(near(k - cur)); });
  ul.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); step(d); } });
  ul.addEventListener('click', e => { const l = e.target.closest('li'); step(l ? items.indexOf(l) - cur : 0); });
  // 1枚引く: 全部伏せる → 回して、だんだん遅くなって止まる → めくる → 残りも表に戻す。色は止まるまで変えない(点滅を避ける)
  const wait = ms => new Promise(f => setTimeout(f, ms));
  const spin = (dist, ms) => new Promise(done => {
    const P = items[N].offsetLeft - items[0].offsetLeft, low = mid(items[N]) - ul.clientWidth / 2 - P / (2 * N), from = ul.scrollLeft, t0 = performance.now();
    const f = now => {
      const p = Math.min(1, Math.max(0, now - t0) / ms), x = from + dist * (1 - (1 - p ** 1.5) ** 3.2) - low;
      ul.scrollLeft = low + ((x % P) + P) % P;
      p < 1 ? requestAnimationFrame(f) : done();
    };
    requestAnimationFrame(f);
  });
  const reveal = l => {
    const big = $('.big', l), stage = $('.stage'), y = big.offsetTop + big.offsetHeight / 2, ease = 'cubic-bezier(.2,.7,.2,1)';
    stage.style.setProperty('--cy', y + 'px');
    $('.in', l).animate([{ transform: 'rotateY(900deg)' }, { transform: 'rotateY(0deg)' }], { duration: 1300, easing: ease });
    big.animate([{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.12)', offset: .45 }, { transform: 'none' }], { duration: 1500, easing: 'ease-in-out' });
    $('.rays').animate([{ opacity: 0, transform: 'scale(.3) rotate(0deg)' }, { opacity: .55, offset: .3 }, { opacity: 0, transform: 'scale(1.15) rotate(70deg)' }], { duration: 2600, easing: 'ease-out' });
    const box = $('.sparks'), r = big.offsetWidth; box.textContent = '';
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i'), a = i / 26 * Math.PI * 2 + Math.random() * .2, d = r * (.75 + Math.random() * .75), z = .7 + Math.random() * 1.6; box.append(s);
      s.animate([{ opacity: 0, transform: `translate(${Math.cos(a) * r * .3}px,${Math.sin(a) * r * .4}px) scale(.2)` }, { opacity: 1, offset: .25 }, { opacity: 0, transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d * 1.15}px) scale(${z}) rotate(120deg)` }], { duration: 1200 + Math.random() * 700, delay: 250, easing: ease });
    }
  };
  $('#draw').onclick = async () => {
    if (drawing) return;
    setAuto(false); home();
    const face = real.map((l, i) => i).filter(i => i !== cur % N && !real[i].classList.contains('closed')), pool = face.length ? face : real.map((l, i) => i).filter(i => i !== cur % N);
    const k = pool[Math.floor(Math.random() * pool.length)], say = () => { $('.said').textContent = $('h3 ruby', real[k]).firstChild.textContent + '。' + $('p', real[k]).textContent; };
    $('.said').textContent = '';
    if (calm) { move(near(k - cur)); say(); return; }
    drawing = true; sec.classList.add('drawing'); sec.style.backgroundColor = '#141c33';
    const top = $('.big', items[cur]).getBoundingClientRect().top - 44; if (top < 0) scrollBy({ top, behavior: 'smooth' }); // 札の上が切れていたら見える位置へ
    items.forEach((l, i) => { const d = Math.abs(i - cur) % N; setTimeout(() => l.classList.remove('open'), Math.min(d, N - d) * 90); });
    await wait(1150);
    const P = items[N].offsetLeft - items[0].offsetLeft, n = ((k - cur) % N + N) % N;
    await spin(mid(items[cur]) - ul.clientWidth / 2 - ul.scrollLeft + (n + 2 * N) * P / N, 3000);
    center(N + k, true); mark();
    await wait(350);
    reveal(items[N + k]); same(k).forEach(l => l.classList.add('open'));
    sec.style.backgroundColor = items[k].dataset.bg; say();
    await wait(1300);
    drawing = false; sec.classList.remove('drawing');
    await wait(500);
    items.forEach((l, i) => { const d = Math.abs(i - N - k) % N; setTimeout(() => drawing || l.classList.add('open'), Math.min(d, N - d) * 160); });
  };
  const openAll = () => items.forEach((l, i) => { const d = Math.abs(i - cur) % N; setTimeout(() => drawing || l.classList.add('open'), calm ? 0 : 250 + Math.min(d, N - d) * 160); });
  let opened = calm || !('IntersectionObserver' in window);
  if (opened) openAll();
  if (!('IntersectionObserver' in window)) { seen = true; run(); }
  else new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen && !opened) { opened = true; openAll(); } run(); }, { threshold: .35 }).observe(ul);

  const box = $('#box');
  if (box) $('#turn').onclick = e => { const b = box.classList.toggle('back'); e.target.textContent = b ? '箱を表に戻す' : '箱を裏返す'; };
}
