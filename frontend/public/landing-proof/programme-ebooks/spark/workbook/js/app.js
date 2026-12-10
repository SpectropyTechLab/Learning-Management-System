(()=>{
  const TOTAL = 22;
  const COMPLETE_AT = 0.90;
  const ANIM_MS = 720;
  const STATE_KEY = 'spectropy_matter_around_us_mentor_manual_v1';
  const $ = id => document.getElementById(id);

  const els = {
    book: $('book'),
    leftPage: $('leftPage'), rightPage: $('rightPage'),
    leftImage: $('leftImage'), rightImage: $('rightImage'),
    leftNumber: $('leftNumber'), rightNumber: $('rightNumber'),
    flipper: $('flipper'), flipFrontImage: $('flipFrontImage'), flipBackImage: $('flipBackImage'),
    progressBar: $('progressBar'), progressText: $('progressText'),
    pageInput: $('pageInput'), zoomText: $('zoomText'), viewBtn: $('viewBtn'),
    prevBtn: $('prevBtn'), nextBtn: $('nextBtn'), prevBottomBtn: $('prevBottomBtn'), nextBottomBtn: $('nextBottomBtn'),
    firstBtn: $('firstBtn'), lastBtn: $('lastBtn'), zoomInBtn: $('zoomInBtn'), zoomOutBtn: $('zoomOutBtn'), fitBtn: $('fitBtn'),
    fullscreenBtn: $('fullscreenBtn'), helpBtn: $('helpBtn'), helpDialog: $('helpDialog'), closeHelpBtn: $('closeHelpBtn')
  };

  let page = 1;
  let maxVisited = 1;
  let zoom = 1;
  let busy = false;
  let twoPage = true;

  SCORM.init();

  const src = n => `pages/page-${String(n).padStart(3,'0')}.jpg`;
  const valid = n => n >= 1 && n <= TOTAL;
  const isDesktop = () => window.innerWidth > 800;
  const isSpread = () => twoPage && isDesktop();
  const spreadStart = n => {
    n = Math.max(1, Math.min(TOTAL, Number(n) || 1));
    if (n <= 1) return 1;
    return n % 2 === 0 ? n : n - 1;
  };

  function loadState(){
    let local = {};
    let remote = {};
    try { local = JSON.parse(localStorage.getItem(STATE_KEY) || '{}'); } catch(e){}
    const scormLoc = parseInt(SCORM.get('cmi.core.lesson_location'), 10);
    try { remote = JSON.parse(SCORM.get('cmi.suspend_data') || '{}'); } catch(e){}
    page = Math.min(TOTAL, Math.max(1, scormLoc || remote.page || local.page || 1));
    maxVisited = Math.min(TOTAL, Math.max(page, remote.maxVisited || local.maxVisited || 1));
    twoPage = (remote.twoPage ?? local.twoPage ?? true) !== false;
    if (isSpread()) page = spreadStart(page);
  }

  function visiblePages(start = page){
    if (isSpread()) {
      if (start === 1) return [0, 1];
      return [start, valid(start + 1) ? start + 1 : 0];
    }
    return [0, start];
  }

  function setPage(pageEl, imgEl, numEl, n){
    if (valid(n)) {
      imgEl.src = src(n);
      imgEl.alt = `Page ${n} of ${TOTAL}`;
      pageEl.classList.remove('blank');
      numEl.textContent = n;
    } else {
      imgEl.removeAttribute('src');
      imgEl.alt = '';
      pageEl.classList.add('blank');
      numEl.textContent = '';
    }
  }

  function updateProgress(){
    const pct = Math.round(maxVisited / TOTAL * 100);
    els.progressBar.style.width = pct + '%';
    els.progressText.textContent = pct + '%';
    SCORM.set('cmi.core.score.raw', pct);
    SCORM.set('cmi.core.score.min', '0');
    SCORM.set('cmi.core.score.max', '100');
    if (maxVisited / TOTAL >= COMPLETE_AT) {
      SCORM.set('cmi.core.lesson_status', 'completed');
    }
  }

  function save(){
    const state = { page, maxVisited, twoPage };
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch(e){}
    SCORM.set('cmi.core.lesson_location', page);
    SCORM.set('cmi.suspend_data', JSON.stringify(state));
    updateProgress();
    SCORM.commit();
  }

  function preload(n){
    if (valid(n)) {
      const img = new Image();
      img.src = src(n);
    }
  }

  function paint(start = page){
    if (isSpread() && start > 1) start = spreadStart(start);
    page = start;
    els.book.classList.toggle('one-page', !isSpread());
    els.book.classList.toggle('two-page', isSpread());
    els.viewBtn.textContent = isSpread() ? '2 Pages' : '1 Page';
    els.viewBtn.disabled = !isDesktop();
    els.firstBtn.disabled = page === 1;
    els.lastBtn.disabled = Math.max(...visiblePages(page)) === TOTAL;

    const [leftN, rightN] = visiblePages(page);
    setPage(els.leftPage, els.leftImage, els.leftNumber, leftN);
    setPage(els.rightPage, els.rightImage, els.rightNumber, rightN);
    els.pageInput.value = page;

    const lastVisible = Math.max(page, rightN || leftN || page);
    maxVisited = Math.max(maxVisited, lastVisible);
    const hasPrev = page > 1;
    const hasNext = lastVisible < TOTAL;
    els.prevBtn.disabled = els.prevBottomBtn.disabled = !hasPrev;
    els.nextBtn.disabled = els.nextBottomBtn.disabled = !hasNext;

    preload(lastVisible + 1); preload(lastVisible + 2); preload(page - 1); preload(page - 2);
    save();
  }

  function animationImages(currentPage, targetPage, dir){
    const oldPages = visiblePages(currentPage);
    const newPages = visiblePages(targetPage);

    if (!isSpread()) {
      return {
        front: oldPages[1] || currentPage,
        back: newPages[1] || targetPage
      };
    }

    if (dir > 0) {
      return {
        front: oldPages[1] || currentPage,
        back: newPages[0] || newPages[1] || targetPage
      };
    }

    return {
      front: oldPages[0] || oldPages[1] || currentPage,
      back: newPages[1] || newPages[0] || targetPage
    };
  }

  function animateTo(target, dir){
    if (busy) return;
    busy = true;

    const imgs = animationImages(page, target, dir);
    els.flipFrontImage.src = src(imgs.front);
    els.flipBackImage.src = src(imgs.back);

    const old = visiblePages(page), dest = visiblePages(target);
    if (isSpread()) {
      setPage(els.leftPage, els.leftImage, els.leftNumber, dir > 0 ? old[0] : dest[0]);
      setPage(els.rightPage, els.rightImage, els.rightNumber, dir > 0 ? dest[1] : old[1]);
    } else {
      setPage(els.rightPage, els.rightImage, els.rightNumber, dest[1]);
    }
    els.flipper.className = `flipper active ${dir > 0 ? 'next' : 'prev'}`;

    window.setTimeout(() => {
      els.flipper.className = 'flipper';
      busy = false;
      paint(target);
    }, ANIM_MS + 40);
  }

  function go(n){
    n = Math.min(TOTAL, Math.max(1, Number(n) || 1));
    if (isSpread() && n > 1) n = spreadStart(n);
    if (n === page || busy) { els.pageInput.value = page; return; }
    animateTo(n, n > page ? 1 : -1);
  }

  function next(){
    let target;
    if (isSpread()) {
      target = page === 1 ? 2 : page + 2;
    } else {
      target = page + 1;
    }
    go(Math.min(TOTAL, target));
  }

  function prev(){
    let target;
    if (isSpread()) {
      if (page <= 2) target = 1;
      else target = page - 2;
    } else {
      target = page - 1;
    }
    go(Math.max(1, target));
  }

  function setZoom(v){
    zoom = Math.min(2.2, Math.max(.6, v));
    document.documentElement.style.setProperty('--zoom', zoom);
    els.zoomText.textContent = Math.round(zoom * 100) + '%';
  }

  function setView(value){
    if (busy || !isDesktop()) return;
    twoPage = !!value;
    if (isSpread() && page > 1) page = spreadStart(page);
    paint(page);
  }

  loadState();
  setZoom(1);
  paint(page);

  els.prevBtn.onclick = els.prevBottomBtn.onclick = prev;
  els.nextBtn.onclick = els.nextBottomBtn.onclick = next;
  els.firstBtn.onclick = () => go(1);
  els.lastBtn.onclick = () => go(isSpread() ? spreadStart(TOTAL) : TOTAL);
  els.pageInput.onchange = () => go(els.pageInput.value);
  els.viewBtn.onclick = () => setView(!twoPage);
  els.zoomInBtn.onclick = () => setZoom(zoom + .1);
  els.zoomOutBtn.onclick = () => setZoom(zoom - .1);
  els.fitBtn.onclick = () => setZoom(1);
  els.fullscreenBtn.onclick = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  };
  els.helpBtn.onclick = () => els.helpDialog.showModal();
  els.closeHelpBtn.onclick = () => els.helpDialog.close();

  document.addEventListener('keydown', e => {
    if (e.target === els.pageInput) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') next();
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') prev();
    else if (e.key === 'Home') go(1);
    else if (e.key === 'End') go(isSpread() ? spreadStart(TOTAL) : TOTAL);
    else if (e.key === '+' || e.key === '=') setZoom(zoom + .1);
    else if (e.key === '-') setZoom(zoom - .1);
  });

  let startX = 0;
  document.addEventListener('touchstart', e => startX = e.changedTouches[0].clientX, {passive:true});
  document.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 55) (dx < 0 ? next : prev)();
  }, {passive:true});

  window.addEventListener('resize', () => {
    if (!busy) paint(page);
  });

  window.addEventListener('beforeunload', () => {
    save();
    SCORM.finish();
  });

  setInterval(() => SCORM.commit(), 60000);
})();
