// Drag a bottom sheet down to close it: from anywhere while it is not scrolled, or only from its top strip (top: px)
// when the sheet holds its own scrolling list. The sheets are centred with translateX(-50%).
export function swipeClose(sheet, close, top = 0) {
  let y0 = null, dy = 0;
  sheet.addEventListener('touchstart', e => {
    const t = e.touches[0];
    if (e.touches.length > 1 || e.target.closest('input,textarea') || (top ? t.clientY - sheet.getBoundingClientRect().top > top : sheet.scrollTop > 0)) return;
    y0 = t.clientY; dy = 0;
  }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (y0 == null) return; dy = e.touches[0].clientY - y0;
    if (dy > 0) { sheet.style.transition = 'none'; sheet.style.transform = `translateX(-50%) translateY(${dy}px)`; sheet.style.opacity = String(Math.max(.4, 1 - dy / 400)); }
  }, { passive: true });
  const end = () => {
    if (y0 == null) return; y0 = null; sheet.style.transition = sheet.style.transform = sheet.style.opacity = '';
    if (dy > 90) close();
  };
  sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
}
