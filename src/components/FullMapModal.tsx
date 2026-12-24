import { Check, MapPin, Navigation, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  BEACH_Z,
  CITY_LOCATIONS,
  computeRoadRoute,
  GANG_TERRITORIES,
  ROAD_COORDS_X,
  ROAD_COORDS_Z,
  ROAD_WIDTH,
  SEA_Z,
  WORLD_HALF,
  WORLD_SIZE,
} from '../game/data';
import { HudSnapshot, LocationCategory } from '../game/types';

interface FullMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onMarkWaypoint: (x: number, z: number, label: string) => void;
  onClearWaypoint: () => void;
}

const CATEGORIES: Array<{ id: 'all' | LocationCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'home', label: 'Homes' },
  { id: 'food', label: 'Food' },
  { id: 'shop', label: 'Shops' },
  { id: 'service', label: 'Services' },
  { id: 'job', label: 'Jobs' },
  { id: 'business', label: 'Business' },
  { id: 'landmark', label: 'City' },
];

export function FullMapModal({
  hud,
  onClose,
  onMarkWaypoint,
  onClearWaypoint,
}: FullMapModalProps) {
  const [filter, setFilter] = useState<'all' | LocationCategory>('all');
  const [selectedLocId, setSelectedLocId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return CITY_LOCATIONS;
    return CITY_LOCATIONS.filter((l) => l.category === filter);
  }, [filter]);

  const toPct = (wx: number, wz: number) => ({
    left: ((wx + WORLD_HALF) / WORLD_SIZE) * 100,
    top: ((wz + WORLD_HALF) / WORLD_SIZE) * 100,
  });

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const wx = Math.round(nx * WORLD_SIZE - WORLD_HALF);
    const wz = Math.round(ny * WORLD_SIZE - WORLD_HALF);
    setSelectedLocId(null);
    onMarkWaypoint(wx, wz, `Custom Pin (${wx}, ${wz})`);
  };

  const playerPct = toPct(hud.playerX, hud.playerZ);
  const routeTarget =
    hud.activeTargetX !== null && hud.activeTargetZ !== null
      ? {
          x: hud.activeTargetX,
          z: hud.activeTargetZ,
          label: hud.activeTargetLabel ?? hud.waypointLabel ?? 'Destination',
          color: hud.activeTargetColor || '#fbbf24',
        }
      : hud.waypoint
        ? {
            x: hud.waypoint.x,
            z: hud.waypoint.z,
            label: hud.waypointLabel ?? 'Waypoint',
            color: '#fbbf24',
          }
        : hud.activeJob
          ? {
              x: hud.activeJob.targetX,
              z: hud.activeJob.targetZ,
              label: hud.activeJob.targetName,
              color: '#f97316',
            }
          : null;
  const wpPct = routeTarget ? toPct(routeTarget.x, routeTarget.z) : null;
  const routePts = useMemo(() => {
    if (!routeTarget) return [];
    return computeRoadRoute(hud.playerX, hud.playerZ, routeTarget.x, routeTarget.z).map((p) =>
      toPct(p.x, p.z)
    );
  }, [hud.playerX, hud.playerZ, routeTarget?.x, routeTarget?.z]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="hud-panel w-full max-w-5xl h-[92vh] rounded-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <MapPin className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-display text-xl font-bold tracking-wide text-white truncate">
              Apna Sheher Map — Click any place to mark GPS
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hud.waypoint && (
              <button
                type="button"
                onClick={onClearWaypoint}
                className="flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Pin
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded-lg bg-red-600/85 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              Exit
            </button>
          </div>
        </div>

        {/* Body split: interactive map + clickable location list */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0">
          {/* Interactive Map Canvas */}
          <div className="relative flex-1 bg-[#1e2821] overflow-hidden p-2 flex items-center justify-center">
            <div
              onClick={handleMapClick}
              className="relative w-full h-full max-w-[680px] aspect-square bg-[#243225] border border-white/15 rounded-xl overflow-hidden cursor-crosshair"
            >
              {/* Beach & Sea */}
              <div
                className="absolute inset-x-0 bottom-0 bg-[#b89f6d]"
                style={{ top: `${((BEACH_Z + WORLD_HALF) / WORLD_SIZE) * 100}%` }}
              />
              <div
                className="absolute inset-x-0 bottom-0 bg-[#0d5f82]"
                style={{ top: `${((SEA_Z + WORLD_HALF) / WORLD_SIZE) * 100}%` }}
              />
              <span
                className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold tracking-widest text-sky-200/80 pointer-events-none"
                style={{ top: `${((SEA_Z + 55 + WORLD_HALF) / WORLD_SIZE) * 100}%` }}
              >
                SAMANDAR
              </span>

              {/* Central Park */}
              <div
                className="absolute bg-[#2f632e] border border-emerald-400/30 rounded"
                style={{
                  left: `${((-46 + WORLD_HALF) / WORLD_SIZE) * 100}%`,
                  top: `${((-61 + WORLD_HALF) / WORLD_SIZE) * 100}%`,
                  width: `${(92 / WORLD_SIZE) * 100}%`,
                  height: `${(92 / WORLD_SIZE) * 100}%`,
                }}
              />

              {/* Gang Territory Circles */}
              {GANG_TERRITORIES.map((t) => {
                const owned = hud.saveSnapshot.ownedTerritories.includes(t.id);
                const c = toPct(t.x, t.z);
                const rPct = ((t.radius * 2) / WORLD_SIZE) * 100;
                return (
                  <div
                    key={t.id}
                    className="absolute rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${c.left}%`,
                      top: `${c.top}%`,
                      width: `${rPct}%`,
                      height: `${rPct}%`,
                      border: `2px dashed ${owned ? '#10b981' : t.color}`,
                      backgroundColor: owned
                        ? 'rgba(16,185,129,0.16)'
                        : 'rgba(239,68,68,0.14)',
                    }}
                  />
                );
              })}

              {/* Roads */}
              {ROAD_COORDS_Z.map((rz) => (
                <div
                  key={`rz_${rz}`}
                  className="absolute bg-[#484e57] pointer-events-none"
                  style={{
                    left: `${((-400 + WORLD_HALF) / WORLD_SIZE) * 100}%`,
                    width: `${(800 / WORLD_SIZE) * 100}%`,
                    top: `${((rz - ROAD_WIDTH / 2 + WORLD_HALF) / WORLD_SIZE) * 100}%`,
                    height: `${(ROAD_WIDTH / WORLD_SIZE) * 100}%`,
                  }}
                />
              ))}
              {ROAD_COORDS_X.map((rx) => (
                <div
                  key={`rx_${rx}`}
                  className="absolute bg-[#484e57] pointer-events-none"
                  style={{
                    top: `${((-350 + WORLD_HALF) / WORLD_SIZE) * 100}%`,
                    height: `${(660 / WORLD_SIZE) * 100}%`,
                    left: `${((rx - ROAD_WIDTH / 2 + WORLD_HALF) / WORLD_SIZE) * 100}%`,
                    width: `${(ROAD_WIDTH / WORLD_SIZE) * 100}%`,
                  }}
                />
              ))}

              {/* Road-Aligned GPS Route Line with dark casing & directional arrow */}
              {routeTarget && routePts.length >= 2 && (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none z-10"
                >
                  <defs>
                    <marker
                      id="gps-arrow-head"
                      markerWidth="4.5"
                      markerHeight="4.5"
                      refX="2.5"
                      refY="2.25"
                      orient="auto"
                    >
                      <polygon points="0 0, 4.5 2.25, 0 4.5" fill="#ffffff" />
                    </marker>
                  </defs>
                  <polyline
                    fill="none"
                    points={routePts.map((p) => `${p.left},${p.top}`).join(' ')}
                    stroke="rgba(9,9,11,0.9)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    fill="none"
                    points={routePts.map((p) => `${p.left},${p.top}`).join(' ')}
                    stroke={routeTarget.color}
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    markerMid="url(#gps-arrow-head)"
                    markerEnd="url(#gps-arrow-head)"
                  />
                </svg>
              )}

              {/* Location Pins */}
              {filtered.map((loc) => {
                const pos = toPct(loc.x, loc.z);
                const isMarked =
                  hud.waypointLabel === loc.name || selectedLocId === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLocId(loc.id);
                      onMarkWaypoint(loc.x, loc.z, loc.name);
                    }}
                    title={loc.name}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full border transition-transform cursor-pointer ${
                      isMarked
                        ? 'w-5 h-5 border-amber-300 scale-125 z-20'
                        : 'w-3.5 h-3.5 border-zinc-950 hover:scale-125 z-10'
                    }`}
                    style={{
                      left: `${pos.left}%`,
                      top: `${pos.top}%`,
                      backgroundColor: loc.color,
                    }}
                  >
                    {isMarked && <Check className="w-3 h-3 text-zinc-950 stroke-[3]" />}
                  </button>
                );
              })}

              {/* Waypoint Marker */}
              {wpPct && routeTarget && (
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center"
                  style={{ left: `${wpPct.left}%`, top: `${wpPct.top}%` }}
                >
                  <div
                    className="w-7 h-7 rounded-full border-2 bg-zinc-950/60 flex items-center justify-center shadow-lg"
                    style={{ borderColor: routeTarget.color }}
                  >
                    <Navigation className="w-3.5 h-3.5" style={{ color: routeTarget.color }} />
                  </div>
                  <span className="mt-0.5 px-1.5 py-0.5 rounded bg-zinc-950/90 text-[9px] font-bold text-amber-200 whitespace-nowrap border border-white/15">
                    {routeTarget.label}
                  </span>
                </div>
              )}

              {/* Player Marker */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center"
                style={{ left: `${playerPct.left}%`, top: `${playerPct.top}%` }}
              >
                <div className="w-4 h-4 rounded-full bg-white border-2 border-sky-500 shadow" />
                <span className="mt-0.5 px-1 rounded bg-sky-500 text-zinc-950 text-[8px] font-black leading-tight">
                  YOU
                </span>
              </div>
            </div>
          </div>

          {/* Right Location Directory */}
          <div className="w-full sm:w-80 border-t sm:border-t-0 sm:border-l border-white/10 flex flex-col min-h-0 bg-zinc-950/70">
            <div className="p-2.5 flex flex-wrap gap-1 border-b border-white/10 shrink-0">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFilter(c.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === c.id
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {hud.waypoint && (
              <div className="px-3 py-2 bg-amber-500/15 border-b border-amber-400/30 flex items-center justify-between text-xs shrink-0">
                <span className="text-amber-300 font-semibold truncate">
                  Marked: {hud.waypointLabel}
                </span>
                <span className="text-zinc-200 tabular-nums shrink-0 ml-2">
                  {hud.waypointDistance}m
                </span>
              </div>
            )}

            <div className="flex-1 hud-scroll divide-y divide-white/5">
              {filtered.map((loc) => {
                const dist = Math.round(
                  Math.hypot(loc.x - hud.playerX, loc.z - hud.playerZ)
                );
                const marked = hud.waypointLabel === loc.name;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setSelectedLocId(loc.id);
                      onMarkWaypoint(loc.x, loc.z, loc.name);
                    }}
                    className={`w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors cursor-pointer ${
                      marked ? 'bg-amber-500/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: loc.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-100 truncate">
                          {loc.name}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {loc.category} · {dist}m
                        </div>
                      </div>
                    </div>
                    <span
                      className={`ml-2 shrink-0 text-[11px] font-semibold flex items-center gap-1 ${
                        marked ? 'text-amber-400' : 'text-zinc-400'
                      }`}
                    >
                      {marked ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Marked
                        </>
                      ) : (
                        'Mark'
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
