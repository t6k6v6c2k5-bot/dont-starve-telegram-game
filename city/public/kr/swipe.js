// Drag a sheet down from its top edge, or anywhere if it has not been scrolled.
// Use individual translate so both centred and full-width panels keep their X position.
export function swipeClose(sheet, close, top = 0) {
  let start = null;
  const reset = () => {
    if (!start) return;
    start = null;
    sheet.style.transition = sheet.style.translate = sheet.style.opacity = '';
  };
  const distance = t => {
    const dy = t.clientY - start.clientY;
    return dy > Math.abs(t.clientX - start.clientX) ? dy : 0;
  };
  sheet.addEventListener('touchstart', e => {
    reset();
    const t = e.touches[0];
    if (e.touches.length !== 1 || e.target.closest('input,textarea') || (top ? t.clientY - sheet.getBoundingClientRect().top > top : sheet.scrollTop > 0)) return;
    start = t;
  }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (!start) return;
    const dy = distance(e.touches[0]);
    sheet.style.transition = 'none';
    sheet.style.translate = dy ? '0 ' + dy + 'px' : '';
    sheet.style.opacity = dy ? String(Math.max(.4, 1 - dy / 400)) : '';
  }, { passive: true });
  sheet.addEventListener('touchend', e => {
    if (!start) return;
    const dy = distance(e.changedTouches[0]);
    reset();
    if (dy > 90) close();
  });
  sheet.addEventListener('touchcancel', reset);
}
