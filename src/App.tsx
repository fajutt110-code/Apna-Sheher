import { useEffect, useRef, useState } from 'react';
import { FullMapModal } from './components/FullMapModal';
import { HudOverlay } from './components/HudOverlay';
import { LocationModal } from './components/LocationModal';
import { PhoneModal } from './components/PhoneModal';
import { TouchControls } from './components/TouchControls';
import { CITY_LOCATIONS } from './game/data';
import { GameEngine } from './game/engine';
import { loadSave } from './game/save';
import { CityLocation, HudSnapshot, NearbyPrompt } from './game/types';
import {
  isPortraitViewport,
  isVirtualLandscapeActive,
  lockLandscapeOrientation,
} from './utils/fullscreen';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [hasSave, setHasSave] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [activeLocation, setActiveLocation] = useState<CityLocation | null>(null);
  const [isPortrait, setIsPortrait] = useState<boolean>(() => isPortraitViewport());

  const hudRef = useRef<HudSnapshot | null>(null);
  hudRef.current = hud;
  const modalOpenRef = useRef(false);
  modalOpenRef.current = mapOpen || phoneOpen || activeLocation !== null;

  useEffect(() => {
    const syncOrientation = () => {
      const next = isPortraitViewport();
      setIsPortrait(next);
      window.requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void lockLandscapeOrientation();
        syncOrientation();
      }
    };
    syncOrientation();
    void lockLandscapeOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    document.addEventListener('fullscreenchange', syncOrientation);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      document.removeEventListener('fullscreenchange', syncOrientation);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (mapOpen || phoneOpen || activeLocation) {
      engineRef.current?.resetInputs();
    }
  }, [mapOpen, phoneOpen, activeLocation]);

  useEffect(() => {
    setHasSave(loadSave() !== null);
    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;

    // Camera drag rotation & quick-click attack on canvas (single pointer tracked to prevent multi-touch jitter)
    let activePointerId: number | null = null;
    let movedDist = 0;
    let lastX = 0;
    const el = mountRef.current;

    const onPointerDown = (e: PointerEvent) => {
      if (activePointerId !== null) return;
      if (e.target !== el.querySelector('canvas')) return;
      activePointerId = e.pointerId;
      movedDist = 0;
      lastX = isVirtualLandscapeActive() ? e.clientY : e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const cur = isVirtualLandscapeActive() ? e.clientY : e.clientX;
      const dx = cur - lastX;
      movedDist += Math.abs(dx);
      engine.input.camDeltaX += dx;
      lastX = cur;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== activePointerId) return;
      if (
        movedDist < 6 &&
        e.pointerType === 'mouse' &&
        hudRef.current?.mode === 'playing' &&
        !modalOpenRef.current
      ) {
        engine.performFireOrAttack();
      }
      activePointerId = null;
    };
    const onPointerCancel = (e: PointerEvent) => {
      if (e.pointerId === activePointerId) activePointerId = null;
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    const onKey = (e: KeyboardEvent) => {
      const mode = hudRef.current?.mode;
      if (e.code === 'Escape') {
        setMapOpen(false);
        setPhoneOpen(false);
        setActiveLocation(null);
        return;
      }
      if (mode !== 'playing') return;
      if (e.code === 'KeyM') {
        setPhoneOpen(false);
        setActiveLocation(null);
        setMapOpen((v) => !v);
      } else if (e.code === 'KeyE' && !modalOpenRef.current) {
        const prompt = hudRef.current?.prompt;
        if (prompt?.kind === 'location' && prompt.locationId) {
          const loc = CITY_LOCATIONS.find((l) => l.id === prompt.locationId);
          if (loc) setActiveLocation(loc);
        }
      } else if (e.code === 'Enter' && !modalOpenRef.current) {
        engine.performFireOrAttack();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handlePromptOpen = (p: NearbyPrompt) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (p.kind === 'vehicle') {
      engine.toggleVehicle();
    } else if (p.kind === 'location' && p.locationId) {
      const loc = CITY_LOCATIONS.find((l) => l.id === p.locationId);
      if (loc) setActiveLocation(loc);
    }
  };

  return (
    <div className="game-viewport">
      <div
        className={isPortrait ? 'game-stage game-stage-rotated' : 'game-stage'}
        data-rotated={isPortrait ? 'true' : 'false'}
      >
        {/* Isolated WebGL canvas mount container */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {hud && engineRef.current && (
        <>
          <HudOverlay
            hud={hud}
            engine={engineRef.current}
            hasSave={hasSave}
            onOpenMap={() => {
              setPhoneOpen(false);
              setActiveLocation(null);
              setMapOpen(true);
            }}
            onOpenPhone={() => {
              setMapOpen(false);
              setActiveLocation(null);
              setPhoneOpen(true);
            }}
            onOpenPrompt={handlePromptOpen}
          />

          {hud.mode === 'playing' && !mapOpen && !phoneOpen && !activeLocation && (
            <TouchControls
              engine={engineRef.current}
              hud={hud}
              onOpenPrompt={handlePromptOpen}
            />
          )}

          {mapOpen && (
            <FullMapModal
              hud={hud}
              onClose={() => setMapOpen(false)}
              onMarkWaypoint={(x, z, label) => {
                engineRef.current?.setWaypoint(x, z, label);
              }}
              onClearWaypoint={() => engineRef.current?.clearWaypoint()}
            />
          )}

          {phoneOpen && (
            <PhoneModal
              hud={hud}
              onClose={() => setPhoneOpen(false)}
              onContactAction={(action, cost) =>
                engineRef.current?.handlePhoneContact(action, cost)
              }
              onStartJob={(jid) => engineRef.current?.startJob(jid)}
              onCancelJob={() => engineRef.current?.cancelJob()}
              onClaimMission={(id) => engineRef.current?.claimDailyMission(id)}
              onMarkMessagesRead={() => engineRef.current?.markMessagesRead()}
              onSaveGame={() => {
                engineRef.current?.persistNow();
                engineRef.current?.showToast('Game offline save ho gayi!', 'success');
              }}
            />
          )}

          {activeLocation && (
            <LocationModal
              location={activeLocation}
              hud={hud}
              engine={engineRef.current}
              onClose={() => setActiveLocation(null)}
            />
          )}
        </>
      )}
      </div>
    </div>
  );
}
