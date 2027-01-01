import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  ChevronDown,
  Crosshair,
  DoorOpen,
  Hand,
  LogOut,
  Megaphone,
  RotateCcw,
  Zap,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { WEAPONS } from '../game/data';
import { GameEngine } from '../game/engine';
import { HudSnapshot, NearbyPrompt } from '../game/types';
import { isVirtualLandscapeActive } from '../utils/fullscreen';

interface TouchControlsProps {
  engine: GameEngine;
  hud: HudSnapshot;
  onOpenPrompt: (p: NearbyPrompt) => void;
}

export function TouchControls({ engine, hud, onOpenPrompt }: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const activeTouchId = useRef<number | null>(null);
  const [runOn, setRunOn] = useState(engine.input.sprint);

  useEffect(() => {
    if (hud.inVehicle) {
      engine.input.sprint = false;
      setRunOn(false);
    } else {
      setRunOn(engine.input.sprint);
    }
  }, [hud.inVehicle, engine]);

  const toggleRun = (e: React.TouchEvent | React.MouseEvent) => {
    e.stopPropagation();
    const next = !runOn;
    engine.input.sprint = next;
    setRunOn(next);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    const knob = knobRef.current;
    if (!pad || !knob) return;
    const r = pad.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = (isVirtualLandscapeActive() ? r.height : r.width) * 0.36;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    // Compensate for 90deg CW virtual landscape stage when phone auto-rotate is off
    let dx = isVirtualLandscapeActive() ? rawDy : rawDx;
    let dy = isVirtualLandscapeActive() ? -rawDx : rawDy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    engine.input.moveX = dx / maxR;
    engine.input.moveY = -dy / maxR;
  };

  const resetStick = () => {
    activeTouchId.current = null;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
    engine.input.moveX = 0;
    engine.input.moveY = 0;
  };

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (!t) return;
    activeTouchId.current = t.identifier;
    updateStick(t.clientX, t.clientY);
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === activeTouchId.current) {
        updateStick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    resetStick();
  };

  const currentWeaponDef = WEAPONS[hud.equippedWeapon] ?? WEAPONS.fists;
  const isGunEquipped = !currentWeaponDef.isMelee;
  const canEnterLocation = hud.prompt?.kind === 'location';
  const canEnterVehicle = !hud.inVehicle && hud.nearVehicle;
  const hasPistolInCar = hud.inVehicle && hud.equippedWeapon === 'pistol';

  return (
    <>
      {/* LEFT SIDE */}
      {hud.inVehicle ? (
        /* Dedicated Left / Right Car Steering Buttons */
        <div className="touch-ui-only fixed safe-bottom-left z-20 items-center gap-2.5">
          <button
            type="button"
            onTouchStart={() => (engine.input.steerLeft = true)}
            onTouchEnd={() => (engine.input.steerLeft = false)}
            onTouchCancel={() => (engine.input.steerLeft = false)}
            onMouseDown={() => (engine.input.steerLeft = true)}
            onMouseUp={() => (engine.input.steerLeft = false)}
            onMouseLeave={() => (engine.input.steerLeft = false)}
            className="w-14 h-14 rounded-2xl bg-zinc-950/70 border-2 border-white/25 active:border-amber-400 active:bg-amber-500/30 text-white flex items-center justify-center touch-none cursor-pointer"
            aria-label="Steer Left"
          >
            <ArrowLeft className="w-7 h-7" />
          </button>
          <button
            type="button"
            onTouchStart={() => (engine.input.steerRight = true)}
            onTouchEnd={() => (engine.input.steerRight = false)}
            onTouchCancel={() => (engine.input.steerRight = false)}
            onMouseDown={() => (engine.input.steerRight = true)}
            onMouseUp={() => (engine.input.steerRight = false)}
            onMouseLeave={() => (engine.input.steerRight = false)}
            className="w-14 h-14 rounded-2xl bg-zinc-950/70 border-2 border-white/25 active:border-amber-400 active:bg-amber-500/30 text-white flex items-center justify-center touch-none cursor-pointer"
            aria-label="Steer Right"
          >
            <ArrowRight className="w-7 h-7" />
          </button>
        </div>
      ) : (
        /* On-Foot Virtual Thumbstick + Run Toggle Button */
        <div className="touch-ui-only fixed safe-bottom-left z-20 items-end gap-2">
          <div
            ref={padRef}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={onTouchEnd}
            className="w-24 h-24 rounded-full border-2 border-white/25 bg-zinc-950/45 flex items-center justify-center touch-none"
          >
            <div
              ref={knobRef}
              className="w-10 h-10 rounded-full bg-amber-400/85 border-2 border-zinc-950"
            />
          </div>
          <button
            type="button"
            onClick={toggleRun}
            onTouchStart={(e) => e.stopPropagation()}
            aria-label="Run"
            aria-pressed={runOn}
            className={`w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center touch-none cursor-pointer transition-colors ${
              runOn
                ? 'bg-emerald-500 border-white text-zinc-950 shadow-lg'
                : 'bg-zinc-950/70 border-amber-400/60 text-amber-300'
            }`}
          >
            <Zap className={`w-4 h-4 ${runOn ? 'fill-zinc-950' : ''}`} />
            <span className="text-[8px] font-extrabold leading-none mt-0.5">
              {runOn ? 'Run ON' : 'Run'}
            </span>
          </button>
        </div>
      )}

      {/* RIGHT SIDE */}
      <div className="touch-ui-only fixed safe-bottom-right z-20 flex-col items-end gap-2">
        {/* Contextual Door Enter / Exit / Push Row */}
        <div className="flex items-center gap-2">
          {hud.inVehicle && (
            <>
              <button
                type="button"
                onClick={() => engine.honkHorn()}
                className="w-9 h-9 rounded-full bg-zinc-900/85 border border-white/25 text-zinc-100 flex items-center justify-center cursor-pointer"
                aria-label="Horn"
              >
                <Megaphone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => engine.toggleVehicle()}
                className="h-9 px-3 rounded-full bg-red-600/95 border border-white/30 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Exit
              </button>
            </>
          )}

          {!hud.inVehicle && (hud.nearVehicle || hud.pushingVehicle) && (
            <button
              type="button"
              onClick={() => engine.togglePushVehicle()}
              className={`h-9 px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                hud.pushingVehicle || hud.nearVehicleStalled
                  ? 'bg-orange-500 border-zinc-950 text-zinc-950'
                  : 'bg-zinc-900/85 border-white/25 text-zinc-100'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              {hud.pushingVehicle ? 'Stop' : 'Push'}
            </button>
          )}

          {!hud.inVehicle && !hud.nearVehicle && !hud.pushingVehicle && (
            <button
              type="button"
              onClick={() => engine.summonNearestRide()}
              className="h-9 px-3 rounded-full bg-sky-500/95 border border-zinc-950 text-zinc-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow"
            >
              <Car className="w-3.5 h-3.5" />
              Ride
            </button>
          )}

          {canEnterVehicle && (
            <button
              type="button"
              onClick={() => engine.toggleVehicle()}
              className="h-9 px-3 rounded-full bg-emerald-500 border border-zinc-950 text-zinc-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              Enter
            </button>
          )}

          {canEnterLocation && hud.prompt && (
            <button
              type="button"
              onClick={() => onOpenPrompt(hud.prompt!)}
              className="h-9 px-3 rounded-full bg-amber-500 border border-zinc-950 text-zinc-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              Enter
            </button>
          )}
        </div>

        {/* Mode-Specific Primary Controls */}
        {hud.inVehicle ? (
          /* Inside Car: Speed Up (Forward), Back (Reverse), and bottom-right Pistol Shoot */
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-end gap-2">
              <button
                type="button"
                onTouchStart={() => (engine.input.reverse = true)}
                onTouchEnd={() => (engine.input.reverse = false)}
                onTouchCancel={() => (engine.input.reverse = false)}
                onMouseDown={() => (engine.input.reverse = true)}
                onMouseUp={() => (engine.input.reverse = false)}
                onMouseLeave={() => (engine.input.reverse = false)}
                className="w-13 h-13 rounded-2xl bg-red-600/85 border-2 border-white/25 text-white flex flex-col items-center justify-center touch-none cursor-pointer"
                aria-label="Reverse"
              >
                <ArrowDown className="w-5 h-5" />
                <span className="text-[9px] font-bold leading-none mt-0.5">Back</span>
              </button>

              <button
                type="button"
                onTouchStart={() => (engine.input.moveY = 1)}
                onTouchEnd={() => (engine.input.moveY = 0)}
                onTouchCancel={() => (engine.input.moveY = 0)}
                onMouseDown={() => (engine.input.moveY = 1)}
                onMouseUp={() => (engine.input.moveY = 0)}
                onMouseLeave={() => (engine.input.moveY = 0)}
                className="w-15 h-15 rounded-2xl bg-emerald-500/95 border-2 border-zinc-950 text-zinc-950 flex flex-col items-center justify-center touch-none cursor-pointer"
                aria-label="Speed Up"
              >
                <ArrowUp className="w-6 h-6" />
                <span className="text-[9px] font-extrabold leading-none">Gas</span>
              </button>
            </div>

            {/* Bottom-right Pistol Shoot button inside car */}
            <button
              type="button"
              onTouchStart={() => {
                if (hasPistolInCar) engine.input.fire = true;
                else engine.showToast('Gaari se shoot karne ke liye Pistol lo!', 'warn', 1.8);
              }}
              onTouchEnd={() => (engine.input.fire = false)}
              onTouchCancel={() => (engine.input.fire = false)}
              onMouseDown={() => {
                if (hasPistolInCar) engine.input.fire = true;
                else engine.showToast('Gaari se shoot karne ke liye Pistol lo!', 'warn', 1.8);
              }}
              onMouseUp={() => (engine.input.fire = false)}
              onMouseLeave={() => (engine.input.fire = false)}
              className={`h-10 px-3.5 rounded-full border-2 flex items-center gap-1.5 text-[11px] font-extrabold touch-none cursor-pointer ${
                hasPistolInCar
                  ? 'bg-amber-500 border-zinc-950 text-zinc-950'
                  : 'bg-zinc-900/75 border-white/15 text-zinc-500'
              }`}
              aria-label="Shoot Pistol"
            >
              <Crosshair className="w-4 h-4" />
              Shoot
            </button>
          </div>
        ) : isGunEquipped ? (
          /* On Foot With Gun: Aim + Reload + Shoot */
          <div className="flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engine.toggleAim()}
                className={`w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center cursor-pointer ${
                  hud.isAiming
                    ? 'bg-red-500 border-white text-white'
                    : 'bg-zinc-900/85 border-amber-400/60 text-amber-300'
                }`}
                aria-label="Aim"
              >
                <Crosshair className="w-4 h-4" />
                <span className="text-[8px] font-bold leading-none mt-0.5">Aim</span>
              </button>
              <button
                type="button"
                onClick={() => engine.reloadWeapon()}
                className="w-12 h-12 rounded-full bg-zinc-900/85 border-2 border-sky-400/60 text-sky-300 flex flex-col items-center justify-center cursor-pointer"
                aria-label="Reload"
              >
                <RotateCcw className="w-4 h-4" />
                <span className="text-[8px] font-bold leading-none mt-0.5">
                  {hud.isReloading ? '...' : 'Reload'}
                </span>
              </button>
            </div>
            <button
              type="button"
              onTouchStart={() => (engine.input.fire = true)}
              onTouchEnd={() => (engine.input.fire = false)}
              onTouchCancel={() => (engine.input.fire = false)}
              onMouseDown={() => (engine.input.fire = true)}
              onMouseUp={() => (engine.input.fire = false)}
              onMouseLeave={() => (engine.input.fire = false)}
              className="w-16 h-16 rounded-full bg-amber-500 border-2 border-zinc-950 text-zinc-950 flex flex-col items-center justify-center touch-none cursor-pointer shadow-lg"
              aria-label="Shoot"
            >
              <Crosshair className="w-6 h-6" />
              <span className="text-[9px] font-black leading-none mt-0.5">Shoot</span>
            </button>
          </div>
        ) : (
          /* On Foot Unarmed / Melee: Jump + Sit + Punch (Mukka) */
          <div className="flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engine.triggerJump()}
                className="w-12 h-12 rounded-full bg-zinc-900/85 border-2 border-emerald-400/60 text-emerald-300 flex flex-col items-center justify-center cursor-pointer"
                aria-label="Jump"
              >
                <ArrowUp className="w-4 h-4" />
                <span className="text-[8px] font-bold leading-none mt-0.5">Jump</span>
              </button>
              <button
                type="button"
                onClick={() => engine.toggleCrouch()}
                className={`w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center cursor-pointer ${
                  hud.isCrouching
                    ? 'bg-sky-500 border-zinc-950 text-zinc-950'
                    : 'bg-zinc-900/85 border-sky-400/60 text-sky-300'
                }`}
                aria-label="Sit"
              >
                <ChevronDown className="w-4 h-4" />
                <span className="text-[8px] font-bold leading-none mt-0.5">
                  {hud.isCrouching ? 'Stand' : 'Sit'}
                </span>
              </button>
            </div>
            <button
              type="button"
              onTouchStart={() => (engine.input.fire = true)}
              onTouchEnd={() => (engine.input.fire = false)}
              onTouchCancel={() => (engine.input.fire = false)}
              onMouseDown={() => (engine.input.fire = true)}
              onMouseUp={() => (engine.input.fire = false)}
              onMouseLeave={() => (engine.input.fire = false)}
              className="w-16 h-16 rounded-full bg-amber-500 border-2 border-zinc-950 text-zinc-950 flex flex-col items-center justify-center touch-none cursor-pointer shadow-lg"
              aria-label="Punch"
            >
              <Hand className="w-6 h-6" />
              <span className="text-[9px] font-black leading-none mt-0.5">Punch</span>
            </button>
          </div>
        )}
      </div>
    </>
  );
}
