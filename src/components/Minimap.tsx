import { useEffect, useRef } from 'react';
import {
  BEACH_Z,
  CITY_LOCATIONS,
  computeRoadRoute,
  GANG_TERRITORIES,
  ROAD_COORDS_X,
  ROAD_COORDS_Z,
  ROAD_WIDTH,
  SEA_Z,
} from '../game/data';
import { HudSnapshot } from '../game/types';

interface MinimapProps {
  hud: HudSnapshot;
  onOpenFullMap: () => void;
}

export function Minimap({ hud, onOpenFullMap }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 148;
    const half = size / 2;
    const scale = 0.34; // world units -> pixels
    const px = hud.playerX;
    const pz = hud.playerZ;

    const toMap = (wx: number, wz: number) => ({
      x: half + (wx - px) * scale,
      y: half + (wz - pz) * scale,
    });

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#1f2922';
    ctx.fillRect(0, 0, size, size);

    // Beach & sea
    const bTop = toMap(0, BEACH_Z).y;
    ctx.fillStyle = '#a89166';
    ctx.fillRect(0, bTop, size, size - bTop);
    const sTop = toMap(0, SEA_Z).y;
    ctx.fillStyle = '#0c5b7c';
    ctx.fillRect(0, sTop, size, size - sTop);

    // Park
    const pTopLeft = toMap(-46, -61);
    ctx.fillStyle = '#2d5c2b';
    ctx.fillRect(pTopLeft.x, pTopLeft.y, 92 * scale, 92 * scale);

    // Gang territories
    GANG_TERRITORIES.forEach((t) => {
      const tp = toMap(t.x, t.z);
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, t.radius * scale, 0, Math.PI * 2);
      const owned = hud.saveSnapshot.ownedTerritories.includes(t.id);
      ctx.fillStyle = owned ? 'rgba(16,185,129,0.22)' : 'rgba(239,68,68,0.2)';
      ctx.fill();
      ctx.strokeStyle = owned ? '#10b981' : t.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    // Roads
    ctx.fillStyle = '#474c54';
    ROAD_COORDS_Z.forEach((rz) => {
      const p = toMap(-400, rz - ROAD_WIDTH / 2);
      ctx.fillRect(p.x, p.y, 800 * scale, ROAD_WIDTH * scale);
    });
    ROAD_COORDS_X.forEach((rx) => {
      const p = toMap(rx - ROAD_WIDTH / 2, -350);
      ctx.fillRect(p.x, p.y, ROAD_WIDTH * scale, 660 * scale);
    });

    // Location pins
    CITY_LOCATIONS.forEach((loc) => {
      const lp = toMap(loc.x, loc.z);
      if (lp.x < -6 || lp.x > size + 6 || lp.y < -6 || lp.y > size + 6) return;
      ctx.fillStyle = loc.color;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // Entities (vehicles, enemies, police, allies)
    hud.minimapEntities.forEach((e) => {
      const ep = toMap(e.x, e.z);
      if (ep.x < -4 || ep.x > size + 4 || ep.y < -4 || ep.y > size + 4) return;
      ctx.fillStyle = e.color ?? '#fff';
      if (e.type === 'vehicle') {
        ctx.fillRect(ep.x - 2, ep.y - 2, 4, 4);
      } else {
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, e.type === 'police' ? 3.2 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Bold road-aligned GPS route line to Waypoint or Active Job
    const target =
      hud.activeTargetX !== null && hud.activeTargetZ !== null
        ? { x: hud.activeTargetX, z: hud.activeTargetZ, color: hud.activeTargetColor || '#fbbf24' }
        : hud.waypoint
          ? { x: hud.waypoint.x, z: hud.waypoint.z, color: '#fbbf24' }
          : hud.activeJob
            ? { x: hud.activeJob.targetX, z: hud.activeJob.targetZ, color: '#f97316' }
            : null;
    if (target) {
      const route = computeRoadRoute(px, pz, target.x, target.z);
      const pts = route.map((p) => toMap(p.x, p.z));

      // Dark outer casing for crisp contrast over streets & buildings
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = 'rgba(9,9,11,0.85)';
      ctx.lineWidth = 4.6;
      ctx.stroke();

      // Bright inner road route line
      ctx.strokeStyle = target.color;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Directional chevron on first visible segment so turn direction is instant
      if (pts.length >= 2) {
        const ax = pts[1].x - pts[0].x;
        const ay = pts[1].y - pts[0].y;
        const alen = Math.hypot(ax, ay);
        if (alen > 10) {
          const step = Math.min(22, alen * 0.55);
          const cx = pts[0].x + (ax / alen) * step;
          const cy = pts[0].y + (ay / alen) * step;
          const ang = Math.atan2(ay, ax);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(4.2, 0);
          ctx.lineTo(-2.5, -3.2);
          ctx.lineTo(-2.5, 3.2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // Clamp target dot to circular radar edge if offscreen
      const tp = toMap(target.x, target.z);
      const dx = tp.x - half;
      const dy = tp.y - half;
      const d = Math.hypot(dx, dy);
      const drawX = d > half - 9 ? half + (dx / d) * (half - 9) : tp.x;
      const drawY = d > half - 9 ? half + (dy / d) * (half - 9) : tp.y;
      ctx.fillStyle = target.color;
      ctx.beginPath();
      ctx.arc(drawX, drawY, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Player arrow
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-hud.playerRotY + Math.PI);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [hud]);

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      title="Open Full City Map (M)"
      className="group relative block rounded-full overflow-hidden border-2 border-amber-400/75 bg-zinc-950/90 hover:border-amber-300 shadow-lg transition-colors cursor-pointer shrink-0"
    >
      <canvas ref={canvasRef} width={148} height={148} className="block minimap-canvas rounded-full" />
      <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 bg-zinc-950/90 border border-white/15 px-2 py-0.2 rounded-full text-[8px] font-bold tracking-wide text-amber-300 uppercase leading-tight tabular-nums whitespace-nowrap">
        {hud.waypointDistance > 0 && (hud.waypoint || hud.activeJob)
          ? `${hud.waypointDistance}m`
          : 'Map'}
      </div>
    </button>
  );
}
