import {
  Car,
  ChevronDown,
  CloudFog,
  CloudRain,
  Download,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Pause,
  Phone,
  Play,
  Save,
  Shield,
  Smartphone,
  Star,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CRIME_TIMER_SECONDS, WEAPONS } from '../game/data';
import { GameEngine } from '../game/engine';
import { HudSnapshot, NearbyPrompt, WeaponId } from '../game/types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  enterGameFullscreen,
  exitGameFullscreen,
  isFullscreenActive,
} from '../utils/fullscreen';
import { DownloadZipModal } from './DownloadZipModal';
import { Minimap } from './Minimap';
import { PWAInstallButton } from './PWAInstallButton';
import { WeaponIcon } from './WeaponIcon';

interface HudOverlayProps {
  hud: HudSnapshot;
  engine: GameEngine;
  hasSave: boolean;
  onOpenMap: () => void;
  onOpenPhone: () => void;
  onOpenPrompt: (p: NearbyPrompt) => void;
}

function PercentStatBar({
  label,
  value,
  max,
  color,
  compact = false,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  compact?: boolean;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div className={`flex items-center gap-1.5 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
      <span className={`${compact ? 'w-7' : 'w-10'} text-zinc-300 font-semibold shrink-0`}>
        {label}
      </span>
      <div className={`flex-1 ${compact ? 'h-1.5' : 'h-2'} rounded-full bg-zinc-900/90 overflow-hidden border border-white/10`}>
        <div
          className="h-full transition-[width] duration-150"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className={`${compact ? 'w-7' : 'w-8'} text-right text-zinc-100 font-semibold tabular-nums shrink-0`}>
        {pct}%
      </span>
    </div>
  );
}

export function HudOverlay({
  hud,
  engine,
  hasSave,
  onOpenMap,
  onOpenPhone,
  onOpenPrompt,
}: HudOverlayProps) {
  const isOnline = useOnlineStatus();
  const [isFs, setIsFs] = useState(false);
  const [weaponMenuOpen, setWeaponMenuOpen] = useState(false);
  const [zipModalOpen, setZipModalOpen] = useState(false);

  useEffect(() => {
    const sync = () => setIsFs(isFullscreenActive());
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  useEffect(() => {
    if (hud.mode !== 'playing') {
      setWeaponMenuOpen(false);
    }
  }, [hud.mode]);

  const toggleFullscreen = () => {
    if (isFullscreenActive()) {
      void exitGameFullscreen();
    } else {
      void enterGameFullscreen();
    }
  };

  const formatTime = (m: number) => {
    const h = Math.floor(m / 60) % 24;
    const min = Math.floor(m % 60);
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  };

  const currentWeaponDef = WEAPONS[hud.equippedWeapon] ?? WEAPONS.fists;
  const isGunEquipped = !currentWeaponDef.isMelee;
  // Inside a vehicle, ONLY Pistol (if owned) and Fists can be selected
  const selectableWeapons: WeaponId[] = hud.inVehicle
    ? hud.weaponsCarried.filter((w) => w === 'pistol' || w === 'fists')
    : hud.weaponsCarried;

  // Title Screen over live 3D city flyover
  if (hud.mode === 'title') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col justify-between p-5 sm:p-10 bg-gradient-to-t from-black/80 via-black/30 to-black/45">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] sm:text-xs font-semibold tracking-widest text-amber-400">
            OFFLINE 3D OPEN WORLD · 16:9 FULLSCREEN
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
          </div>
        </div>

        <div className="max-w-xl">
          <h1 className="font-display text-5xl sm:text-7xl font-black tracking-tight text-white drop-shadow-lg">
            APNA SHEHER
          </h1>
          <p className="mt-2 text-xs sm:text-base text-zinc-200 max-w-md leading-relaxed">
            Apna sheher, apni gariyan, $1,000 car showroom, pizza/parcel/taxi jobs
            aur daily missions. Mukammal fullscreen aur offline gameplay.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                void enterGameFullscreen();
                engine.startGame(false);
              }}
              className="flex items-center gap-2 rounded-xl bg-amber-500 px-7 py-3 text-base font-extrabold text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-zinc-950" />
              {hasSave ? 'Continue Game' : 'Play Game'}
            </button>
            {hasSave && (
              <button
                type="button"
                onClick={() => {
                  void enterGameFullscreen();
                  engine.startGame(true);
                }}
                className="rounded-xl bg-zinc-900/90 border border-white/20 px-5 py-3 text-sm font-bold text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                New Game
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] text-zinc-300">
          <span>WASD Move · F Drive · E Enter · Q/Top-Right Gun · R Reload · C Sit · Space Jump</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setZipModalOpen(true)}
              className="flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download ZIP
            </button>
            {!isOnline && <span className="text-amber-300 font-semibold">Offline Ready</span>}
          </div>
        </div>
        {zipModalOpen && (
          <DownloadZipModal
            onClose={() => setZipModalOpen(false)}
            onSuccess={() => engine.showToast('ZIP download shuru ho gayi!', 'success')}
          />
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Damage hit flash vignette */}
      {hud.hitFlash && hud.mode === 'playing' && (
        <div
          className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-150"
          style={{
            boxShadow: 'inset 0 0 90px 28px rgba(220, 38, 38, 0.55)',
          }}
        />
      )}
      {/* Aim Crosshair Reticle when aiming a gun */}
      {hud.isAiming && !hud.inVehicle && hud.mode === 'playing' && (
        <div className="fixed inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div className="relative w-8 h-8">
            <span className="absolute left-1/2 top-0 -translate-x-1/2 w-0.5 h-2.5 bg-amber-400" />
            <span className="absolute left-1/2 bottom-0 -translate-x-1/2 w-0.5 h-2.5 bg-amber-400" />
            <span className="absolute top-1/2 left-0 -translate-y-1/2 h-0.5 w-2.5 bg-amber-400" />
            <span className="absolute top-1/2 right-0 -translate-y-1/2 h-0.5 w-2.5 bg-amber-400" />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-red-500" />
          </div>
        </div>
      )}

      {/* Top-Left: Circular Minimap + Small Percentage Survival Bars directly below */}
      <div className="fixed safe-top-left flex flex-col items-start gap-1 pointer-events-auto">
        <div className="flex items-end gap-1.5">
          <Minimap hud={hud} onOpenFullMap={onOpenMap} />
          <div className="hud-panel rounded-md px-1.5 py-0.5 text-[9px] text-zinc-200 font-semibold tabular-nums flex items-center gap-1 whitespace-nowrap">
            <span>D{hud.day}</span>
            <span className={hud.isNight ? 'text-sky-300' : 'text-amber-300'}>
              {formatTime(hud.timeMinutes)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => engine.cycleWeather()}
            title="Weather (Tap to change)"
            className="hud-panel rounded-md px-1.5 py-0.5 text-[9px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer hover:border-amber-400/70"
          >
            {hud.weather === 'rain' ? (
              <>
                <CloudRain className="w-3 h-3 text-sky-300" />
                <span className="text-sky-200">Rain</span>
              </>
            ) : hud.weather === 'fog' ? (
              <>
                <CloudFog className="w-3 h-3 text-zinc-300" />
                <span className="text-zinc-200">Fog</span>
              </>
            ) : (
              <>
                <Sun className="w-3 h-3 text-amber-300" />
                <span className="text-amber-200">Sunny</span>
              </>
            )}
          </button>
        </div>

        {/* Small compact bars with live % right beneath circular minimap */}
        <div className="hud-panel rounded-lg px-2 py-1.5 w-[132px] space-y-1">
          {hud.armor > 0 && (
            <PercentStatBar
              label="Arm"
              value={hud.armor}
              max={Math.max(50, hud.maxArmor)}
              color="#38bdf8"
              compact
            />
          )}
          <PercentStatBar label="HP" value={hud.health} max={hud.maxHealth} color="#10b981" compact />
          <PercentStatBar label="Food" value={hud.hunger} max={100} color="#f59e0b" compact />
          <PercentStatBar label="Slp" value={hud.sleep} max={100} color="#a78bfa" compact />
          <PercentStatBar label="Eng" value={hud.energy} max={100} color="#fb923c" compact />
        </div>
      </div>

      {/* Top-Right: Cash/Level, Weapon Selector Icon + Ammo, Wanted Stars & Utility Bar */}
      <div className="fixed safe-top-right flex flex-col items-end gap-1 pointer-events-auto">
        <div className="flex items-center gap-1.5">
          <div className="hud-panel rounded-lg px-2 py-1 flex items-center gap-1.5 text-[10px] sm:text-xs tabular-nums">
            <span className="font-extrabold text-emerald-400">
              ${hud.cash.toLocaleString()}
            </span>
            <span className="text-zinc-500">·</span>
            <span className="font-semibold text-amber-300 whitespace-nowrap">
              Lv {hud.level}
            </span>
          </div>

          {/* Small Top-Right Weapon Selector Icon showing Equipped Weapon Pic & Mag/Total Ammo */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setWeaponMenuOpen((v) => !v)}
              title="Select Weapon (Owned Guns)"
              className={`hud-panel rounded-lg px-2 py-1 flex items-center gap-1.5 cursor-pointer transition-colors ${
                weaponMenuOpen
                  ? 'border-amber-400 text-amber-300'
                  : hud.isEquippedStolen
                    ? 'border-red-400/70 text-red-200'
                    : 'hover:border-amber-400/70 text-zinc-100'
              }`}
            >
              <WeaponIcon weapon={hud.equippedWeapon} className="w-6 h-4 shrink-0" />
              {isGunEquipped ? (
                <span className="text-[10px] font-bold tabular-nums text-amber-300 whitespace-nowrap">
                  {hud.isReloading ? 'RLD' : `${hud.magAmmo}/${hud.ammo}`}
                </span>
              ) : (
                <span className="text-[10px] font-bold text-zinc-200 whitespace-nowrap">
                  {currentWeaponDef.name.split(' ')[0]}
                </span>
              )}
              <ChevronDown className="w-3 h-3 text-zinc-400 shrink-0" />
            </button>

            {weaponMenuOpen && (
              <div className="absolute right-0 mt-1 w-44 hud-panel rounded-xl p-1.5 space-y-1 z-40 shadow-xl">
                {hud.inVehicle && (
                  <div className="px-2 py-0.5 text-[9px] text-amber-300 font-semibold border-b border-white/10">
                    Gaari mein sirf Pistol
                  </div>
                )}
                {selectableWeapons.map((wid) => {
                  const def = WEAPONS[wid] ?? WEAPONS.fists;
                  const active = hud.equippedWeapon === wid;
                  const stolen = hud.saveSnapshot.stolenWeapons.includes(wid);
                  const mag = def.isMelee ? 0 : (hud.saveSnapshot.magAmmo[wid] ?? 0);
                  return (
                    <button
                      key={wid}
                      type="button"
                      onClick={() => {
                        engine.equipWeapon(wid);
                        setWeaponMenuOpen(false);
                      }}
                      className={`w-full px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-zinc-900/90 text-zinc-100 hover:bg-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <WeaponIcon weapon={wid} className="w-6 h-4 shrink-0" />
                        <span className="truncate">{def.name}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 tabular-nums text-[9px]">
                        {stolen && !active && <Shield className="w-3 h-3 text-red-400" />}
                        {!def.isMelee && (
                          <span>
                            {mag}/{hud.ammo}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Wanted Stars & 2-min Crime Heat indicator */}
        {(hud.wantedStars > 0 || hud.crimeHeatSeconds > 0) && (
          <div className="hud-panel rounded-lg px-2 py-0.5 flex items-center gap-1.5">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`w-3 h-3 ${
                    n <= hud.wantedStars
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-zinc-600'
                  }`}
                />
              ))}
            </div>
            {hud.wantedStars === 0 && hud.crimeHeatSeconds > 0 && (
              <span className="text-[9px] text-amber-300 tabular-nums font-semibold">
                Alert {Math.min(100, Math.round((hud.crimeHeatSeconds / CRIME_TIMER_SECONDS) * 100))}%
              </span>
            )}
          </div>
        )}

        {/* Quick Icon Bar */}
        <div className="flex items-center gap-1">
          {!hud.inVehicle && (
            <button
              type="button"
              onClick={() => engine.summonNearestRide()}
              title="Call Ride / Bike"
              className="hud-panel p-1.5 rounded-lg text-sky-300 hover:text-sky-200 cursor-pointer"
            >
              <Car className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenMap}
            title="Full Map (M)"
            className="hud-panel p-1.5 rounded-lg text-zinc-200 hover:text-amber-400 cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenPhone}
            title="Phone"
            className="relative hud-panel p-1.5 rounded-lg text-zinc-200 hover:text-amber-400 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            {hud.unreadMessages > 0 && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 text-[8px] font-bold text-white flex items-center justify-center">
                {hud.unreadMessages}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              engine.persistNow();
              engine.showToast('Game offline save ho gayi!', 'success', 2.0);
            }}
            title="Save"
            className="hud-panel p-1.5 rounded-lg text-zinc-200 hover:text-emerald-400 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => engine.toggleMute()}
            title="Mute / Unmute"
            className="hud-panel p-1.5 rounded-lg text-zinc-200 hover:text-amber-400 cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFs ? 'Exit Fullscreen' : 'Full Screen'}
            className="hud-panel p-1.5 rounded-lg text-zinc-200 hover:text-amber-400 cursor-pointer"
          >
            {isFs ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => engine.setPaused(true)}
            title="Pause"
            className="hud-panel p-1.5 rounded-lg text-zinc-200 hover:text-amber-400 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Active Job / Waypoint tracker */}
        {(hud.activeJob || hud.waypoint) && (
          <div className="hud-panel rounded-lg px-2 py-1 max-w-[190px] text-right text-[10px]">
            {hud.activeJob && (
              <>
                <div className={`font-bold truncate ${hud.activeJob.isRisky ? 'text-red-400' : 'text-amber-400'}`}>
                  {hud.activeJob.title}
                </div>
                <div className="text-zinc-300 truncate tabular-nums">
                  {hud.activeJob.targetName} · ${hud.activeJob.reward.toLocaleString()}
                </div>
                {hud.activeJob.isRisky && (hud.activeJob.policeTimerLeft ?? 0) > 0 && (
                  <div className="text-[9px] font-bold text-red-300 tabular-nums">
                    Police {Math.floor((hud.activeJob.policeTimerLeft ?? 0) / 60)}:
                    {String(Math.floor((hud.activeJob.policeTimerLeft ?? 0) % 60)).padStart(2, '0')} · Fine $1,000
                  </div>
                )}
              </>
            )}
            {hud.waypoint && !hud.activeJob && (
              <div className="text-amber-300 font-semibold truncate tabular-nums">
                GPS: {hud.waypointLabel} · {hud.waypointDistance}m
              </div>
            )}
          </div>
        )}
      </div>

      {/* Center-Top Toast Feedback */}
      {hud.toast && (
        <div
          className={`fixed top-2.5 left-1/2 -translate-x-1/2 z-30 rounded-lg px-3.5 py-1 text-[11px] font-bold border shadow-md max-w-[54vw] truncate ${
            hud.toastTone === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
              : hud.toastTone === 'danger'
                ? 'bg-red-950/90 border-red-500/60 text-red-200'
                : hud.toastTone === 'warn'
                  ? 'bg-amber-950/90 border-amber-500/60 text-amber-200'
                  : 'bg-zinc-950/90 border-white/20 text-zinc-100'
          }`}
        >
          {hud.toast}
        </div>
      )}

      {/* Incoming Phone Call Banner */}
      {hud.incomingCall && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-30 hud-panel rounded-xl px-3.5 py-2 flex items-center gap-2.5 pointer-events-auto border-amber-400/60">
          <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
          <div className="min-w-0 max-w-[200px]">
            <div className="text-[11px] font-bold text-amber-400 truncate">
              {hud.incomingCall.sender} Calling
            </div>
            <div className="text-[10px] text-zinc-200 truncate">
              {hud.incomingCall.line}
            </div>
          </div>
          <button
            type="button"
            onClick={() => engine.answerIncomingCall(true)}
            className="px-2.5 py-1 rounded-lg bg-emerald-500 text-zinc-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => engine.answerIncomingCall(false)}
            className="px-2 py-1 rounded-lg bg-zinc-800 text-zinc-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            Skip
          </button>
        </div>
      )}

      {/* Bottom-Center Low-Profile Context Action Bar (desktop only; mobile uses right-thumb contextual buttons) */}
      {(hud.prompt || hud.inVehicle || hud.pushingVehicle) && (
        <div className="desktop-flex-only fixed bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-auto items-center gap-2">
          {hud.prompt && (
            <button
              type="button"
              onClick={() => onOpenPrompt(hud.prompt!)}
              className="hud-panel rounded-lg px-3.5 py-2 flex items-center gap-2 border-amber-400/75 hover:bg-amber-500/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-zinc-950 text-[10px] font-black">
                {hud.prompt.kind === 'vehicle' ? 'F' : 'E'}
              </span>
              <span className="text-xs font-bold text-white">{hud.prompt.label}</span>
              {hud.prompt.sublabel && (
                <span className="hidden md:inline text-[11px] text-zinc-300">
                  · {hud.prompt.sublabel}
                </span>
              )}
            </button>
          )}

          {!hud.inVehicle && hud.nearVehicle && (
            <button
              type="button"
              onClick={() => engine.togglePushVehicle()}
              className={`hud-panel rounded-lg px-3 py-2 flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                hud.pushingVehicle || hud.nearVehicleStalled
                  ? 'border-orange-400 text-orange-300'
                  : 'border-white/20 text-zinc-200 hover:border-amber-400/60'
              }`}
            >
              <span className="px-1.5 py-0.5 rounded bg-zinc-700 text-white text-[10px] font-black">
                P
              </span>
              {hud.pushingVehicle ? 'Stop Push' : 'Push'}
            </button>
          )}

          {hud.inVehicle && (
            <button
              type="button"
              onClick={() => engine.toggleVehicle()}
              className="hud-panel rounded-lg px-3.5 py-2 flex items-center gap-2 border-red-400/70 text-red-200 hover:bg-red-500/20 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <span className="px-1.5 py-0.5 rounded bg-red-500 text-white text-[10px] font-black">
                F
              </span>
              Exit {hud.vehicleName}
            </button>
          )}
        </div>
      )}

      {/* Bottom-Right: Vehicle Speed / Weapon Controls Readout (Desktop) */}
      <div className="desktop-ui-only fixed bottom-3 right-3 hud-panel rounded-xl px-3 py-2 text-right pointer-events-auto">
        {hud.inVehicle ? (
          <div className="space-y-0.5 tabular-nums">
            <div className="text-sm font-extrabold text-amber-400">
              {hud.vehicleName} · {hud.vehicleSpeedKmh} km/h
            </div>
            <div className="text-[11px] text-zinc-300">
              Fuel {hud.vehicleFuel.toFixed(1)}/{hud.vehicleTankLiters}L · HP {Math.round(hud.vehicleHealth)}/{hud.vehicleMaxHealth}
            </div>
            <div className="text-[10px] text-zinc-400">
              F Exit · WASD Drive · H Horn · Enter Shoot Pistol
            </div>
          </div>
        ) : (
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-white flex items-center justify-end gap-1.5">
              <span>{hud.weaponName}</span>
              {isGunEquipped && (
                <span className="text-amber-300 tabular-nums">
                  {hud.magAmmo}/{hud.ammo}
                </span>
              )}
            </div>
            <div className="text-[10px] text-zinc-400">
              Click/Enter Hit · R Reload · Space Jump · C Sit · P Push
            </div>
          </div>
        )}
      </div>

      {/* Hospital Respawn Modal */}
      {hud.mode === 'hospital' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 pointer-events-auto">
          <div className="hud-panel w-full max-w-sm rounded-2xl p-6 text-center space-y-3">
            <h2 className="font-display text-3xl font-black text-red-400">
              Hospital Admit
            </h2>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Haath se aadhe paise (${hud.cashLostOnDeath.toLocaleString()}) kat gaye.
              Bank aur Home Safe ke paise mehfooz hain.
              <br />
              Hospital bill: ${hud.hospitalBill}{' '}
              {hud.hospitalPaidFromSafe ? '(Ghar safe se kata)' : '(Cash se kata)'}.
            </p>
            <button
              type="button"
              onClick={() => engine.leaveHospital()}
              className="w-full py-3 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm hover:bg-emerald-400 cursor-pointer"
            >
              Wapis Sheher Mein Jao
            </button>
          </div>
        </div>
      )}

      {/* Jail / Bail Modal */}
      {hud.mode === 'jail' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 pointer-events-auto">
          <div className="hud-panel w-full max-w-sm rounded-2xl p-6 text-center space-y-3">
            <h2 className="font-display text-3xl font-black text-sky-400">
              Police Jail
            </h2>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Haath ke hathiyar zabt ho gaye (Almari wale safe hain). Bank balance mehfooz hai.
            </p>
            <div className="text-lg font-extrabold text-amber-400 tabular-nums">
              Release in {hud.jailTimeLeft}s
            </div>
            <button
              type="button"
              onClick={() => engine.payBail()}
              className="w-full py-3 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm hover:bg-amber-400 cursor-pointer"
            >
              Bail Karwao — ${hud.jailBailCost.toLocaleString()}
            </button>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.mode === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 pointer-events-auto">
          <div className="hud-panel w-full max-w-sm rounded-2xl p-5 space-y-2.5 text-center">
            <h2 className="font-display text-3xl font-black text-white">Paused</h2>
            <button
              type="button"
              onClick={() => engine.setPaused(false)}
              className="w-full py-2.5 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm cursor-pointer"
            >
              Resume Game
            </button>
            <button
              type="button"
              onClick={() => {
                engine.persistNow();
                engine.showToast('Game saved offline!', 'success');
              }}
              className="w-full py-2.5 rounded-xl bg-zinc-800 text-white font-bold text-sm cursor-pointer"
            >
              Save Offline
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="w-full py-2.5 rounded-xl bg-zinc-800 text-amber-300 font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
            >
              {isFs ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              {isFs ? 'Exit Fullscreen' : 'Full Screen Mode'}
            </button>
            <button
              type="button"
              onClick={() => setZipModalOpen(true)}
              className="w-full py-2.5 rounded-xl bg-emerald-600/90 text-white font-bold text-sm cursor-pointer flex items-center justify-center gap-2 hover:bg-emerald-500"
            >
              <Download className="w-4 h-4" />
              Download Publish ZIP
            </button>
            <div className="flex justify-center pt-1">
              <PWAInstallButton compact />
            </div>
          </div>
        </div>
      )}

      {zipModalOpen && (
        <DownloadZipModal
          onClose={() => setZipModalOpen(false)}
          onSuccess={() => engine.showToast('ZIP download shuru ho gayi!', 'success')}
        />
      )}
    </div>
  );
}
