// Prevent Android WebView / TWA / mobile Chrome pull-to-refresh while keeping .hud-scroll modals scrollable
export function installPullToRefreshBlocker() {
  if (typeof window === 'undefined') return;
  let lastY = 0;

  window.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        lastY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      const target = e.target as HTMLElement | null;
      const scrollEl = target?.closest?.('.hud-scroll') as HTMLElement | null;
      if (!scrollEl) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      const curY = e.touches[0]?.clientY ?? lastY;
      const pullingDown = curY > lastY;
      lastY = curY;
      if (pullingDown && scrollEl.scrollTop <= 0 && e.cancelable) {
        e.preventDefault();
      }
    },
    { passive: false }
  );
}
