export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function isPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

export function isVirtualLandscapeActive(): boolean {
  if (typeof document === 'undefined') return false;
  return document.querySelector('[data-rotated="true"]') !== null;
}

export async function lockLandscapeOrientation(): Promise<void> {
  if (typeof window === 'undefined') return;
  const orient = screen?.orientation as (ScreenOrientation & {
    lock?: (o: string) => Promise<void>;
  }) | undefined;
  if (!orient?.lock) return;
  try {
    await orient.lock('landscape');
  } catch {
    try {
      await orient.lock('landscape-primary');
    } catch {
      // Blocked by browser/iOS/iframe policy — CSS 90deg landscape stage handles fallback
    }
  }
}

export async function enterGameFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!isFullscreenActive()) {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    }
  } catch {
    // Blocked by iframe/browser policy — continue gracefully
  }

  await lockLandscapeOrientation();
}

export async function exitGameFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (isFullscreenActive()) {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    }
  } catch {
    // ignore
  }
}
