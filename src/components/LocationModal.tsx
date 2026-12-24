import { X } from 'lucide-react';
import { useState } from 'react';
import {
  AMMO_BOX_PRICE,
  AMMO_BOX_ROUNDS,
  ARMORS,
  FOOD_ITEMS,
  GARAGE_MECHANIC_HOURLY_RATE,
  GARAGE_UPGRADES,
  HAIRS,
  HOMES,
  HOSPITAL_HEAL_COST,
  NEW_CAR_LISTINGS,
  OUTFITS,
  PETROL_PRICE_PER_LITER,
  SHOWROOM_DECOR_ITEMS,
  SHOWROOM_MANAGER_HOURLY_RATE,
  SHOWROOM_UNLOCK_PRICE,
  SHOWROOM_UPGRADES,
  USED_CAR_LISTINGS,
  VEHICLES,
  WEAPONS,
} from '../game/data';
import { GameEngine } from '../game/engine';
import {
  CityLocation,
  HudSnapshot,
  WeaponId,
} from '../game/types';

interface LocationModalProps {
  location: CityLocation;
  hud: HudSnapshot;
  engine: GameEngine;
  onClose: () => void;
}

export function LocationModal({
  location,
  hud,
  engine,
  onClose,
}: LocationModalProps) {
  const [bankAmount, setBankAmount] = useState(1000);
  const sub = location.subType;
  const save = hud.saveSnapshot;

  const formatShiftTime = (totalSec: number) => {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
  };

  const renderFoodMenu = (shopKey: string) => {
    const items = FOOD_ITEMS.filter((f) => f.shops.includes(shopKey));
    return (
      <div className="space-y-2">
        {items.map((f) => (
          <div
            key={f.id}
            className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10"
          >
            <div className="min-w-0 pr-2">
              <div className="text-sm font-semibold text-white">{f.name}</div>
              <div className="text-[11px] text-zinc-400">
                +{f.hunger} Bhook · +{f.energy} Energy · +{f.health} HP
              </div>
            </div>
            <button
              type="button"
              onClick={() => engine.buyFood(f.id)}
              className="px-3.5 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
            >
              ${f.price}
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderHome = () => {
    const homeDef = HOMES.find((h) => h.id === location.id) ?? HOMES[0];
    const owned = save.ownedHomes.includes(homeDef.id);
    if (!owned) {
      return (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-zinc-900/90 border border-white/10">
            <div className="text-lg font-bold text-white">{homeDef.name}</div>
            <p className="text-xs text-zinc-300 mt-1">{homeDef.description}</p>
            <div className="mt-3 text-sm font-bold text-amber-400 tabular-nums">
              Price: ${homeDef.price.toLocaleString()}
            </div>
            <div className="text-[11px] text-zinc-400 mt-1">
              Cash + Bank dono mila kar khareed sakte ho.
            </div>
          </div>
          <button
            type="button"
            onClick={() => engine.buyHome(homeDef.id)}
            className="w-full py-3 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm hover:bg-emerald-400 cursor-pointer"
          >
            Buy {homeDef.name} — ${homeDef.price.toLocaleString()}
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Bed & TV */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              engine.sleepAtHome();
              onClose();
            }}
            className="p-3 rounded-xl bg-emerald-600/90 text-white text-sm font-bold hover:bg-emerald-500 cursor-pointer"
          >
            Bed — So Jao
            <div className="text-[11px] font-normal text-emerald-100 mt-0.5">
              Full Neend & Health
            </div>
          </button>
          <button
            type="button"
            onClick={() => engine.watchTvAtHome()}
            className="p-3 rounded-xl bg-sky-600/90 text-white text-sm font-bold hover:bg-sky-500 cursor-pointer"
          >
            TV — Relax
            <div className="text-[11px] font-normal text-sky-100 mt-0.5">
              +35 Energy
            </div>
          </button>
        </div>

        {/* Home Safe */}
        <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-amber-400">Paiso Wala Safe</span>
            <span className="text-white tabular-nums">
              Safe: ${hud.safeCash.toLocaleString()}
            </span>
          </div>
          <div className="flex gap-1.5">
            {[500, 1000, 5000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setBankAmount(v)}
                className={`px-2.5 py-1 rounded text-xs font-semibold tabular-nums cursor-pointer ${
                  bankAmount === v
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => engine.bankTransfer('safe_in', bankAmount)}
              className="py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 cursor-pointer"
            >
              Safe Mein Rakho
            </button>
            <button
              type="button"
              onClick={() => engine.bankTransfer('safe_out', bankAmount)}
              className="py-2 rounded-lg bg-zinc-800 text-white text-xs font-bold hover:bg-zinc-700 cursor-pointer"
            >
              Safe Se Nikalo
            </button>
          </div>
        </div>

        {/* Almari: Hide Weapons & Change Clothes */}
        <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-white/10 space-y-2.5">
          <div className="text-xs font-bold text-sky-400">
            Almari — Hathiyar Chhupao (Police Safe)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {save.weaponsCarried
              .filter((w) => w !== 'fists')
              .map((w) => (
                <button
                  key={`c_${w}`}
                  type="button"
                  onClick={() => engine.storeWeaponInAlmari(w)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-100 text-xs hover:bg-zinc-700 cursor-pointer"
                >
                  Hide {WEAPONS[w].name}
                </button>
              ))}
            {save.weaponsHidden.map((w) => (
              <button
                key={`h_${w}`}
                type="button"
                onClick={() => engine.takeWeaponFromAlmari(w)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-700/80 text-white text-xs hover:bg-emerald-600 cursor-pointer"
              >
                Take {WEAPONS[w].name}
              </button>
            ))}
            {save.weaponsCarried.length <= 1 && save.weaponsHidden.length === 0 && (
              <span className="text-xs text-zinc-500">Koi hathiyar nahi hai abhi.</span>
            )}
          </div>
          <div className="pt-2 border-t border-white/10">
            <div className="text-xs font-bold text-rose-400 mb-1.5">
              Almari — Kapre Badlo
            </div>
            <div className="flex flex-wrap gap-1.5">
              {save.ownedOutfits.map((oid) => {
                const o = OUTFITS.find((x) => x.id === oid);
                if (!o) return null;
                return (
                  <button
                    key={oid}
                    type="button"
                    onClick={() => engine.buyOrEquipOutfit(oid)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                      save.equippedOutfit === oid
                        ? 'bg-amber-500 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                    }`}
                  >
                    {o.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Garage */}
        <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-white/10 space-y-2">
          <div className="text-xs font-bold text-emerald-400">
            Garage — Apni Gaariyan Bulao
          </div>
          <div className="flex flex-wrap gap-1.5">
            {save.vehicles
              .filter((v) => v.owned)
              .map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => engine.summonGarageVehicle(v.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-100 text-xs hover:bg-zinc-700 cursor-pointer"
                >
                  Call {VEHICLES[v.type].name} ({v.fuel.toFixed(1)}L)
                </button>
              ))}
          </div>
        </div>
      </div>
    );
  };

  const renderGunShop = () => {
    const list: WeaponId[] = ['danda', 'bat', 'pistol', 'shotgun', 'rifle'];
    return (
      <div className="space-y-2.5">
        <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
          Legal Gun House — Yahan se khareedne par police peeche nahi paregi.
        </div>
        <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-amber-400/30">
          <div>
            <div className="text-sm font-semibold text-white">
              Goli ka Dabba ({AMMO_BOX_ROUNDS} goliyan)
            </div>
            <div className="text-[11px] text-zinc-400 tabular-nums">
              Reserve: {hud.ammo} {hud.magSize > 0 ? `· Mag: ${hud.magAmmo}/${hud.magSize}` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={() => engine.buyAmmoBox()}
            className="px-3.5 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 tabular-nums cursor-pointer"
          >
            ${AMMO_BOX_PRICE.toLocaleString()}
          </button>
        </div>
        {list.map((wid) => {
          const w = WEAPONS[wid];
          const owned =
            save.weaponsCarried.includes(wid) || save.weaponsHidden.includes(wid);
          return (
            <div
              key={wid}
              className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10"
            >
              <div className="pr-2">
                <div className="text-sm font-semibold text-white">{w.name}</div>
                <div className="text-[11px] text-zinc-400">{w.description}</div>
              </div>
              <button
                type="button"
                onClick={() => engine.buyWeapon(wid)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                  owned
                    ? 'bg-zinc-800 text-emerald-400'
                    : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                }`}
              >
                {owned ? 'Owned / Equip' : `$${w.price.toLocaleString()}`}
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  const renderArmorShop = () => (
    <div className="space-y-2.5">
      <div className="text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 rounded-lg px-3 py-2">
        Armor pehne hone par goli se aadhi chot lagegi. Toot jaye to nayi jacket lo.
      </div>
      {ARMORS.filter((a) => a.id !== 'none').map((a) => (
        <div
          key={a.id}
          className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10"
        >
          <div className="pr-2">
            <div className="text-sm font-semibold text-white">{a.name}</div>
            <div className="text-[11px] text-zinc-400">{a.description}</div>
          </div>
          <button
            type="button"
            onClick={() => engine.buyArmor(a.id)}
            className="px-3.5 py-2 rounded-lg bg-cyan-500 text-zinc-950 text-xs font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
          >
            ${a.price.toLocaleString()}
          </button>
        </div>
      ))}
    </div>
  );

  const renderShowroom = () => {
    const owned = save.showroomOwned;
    const curUp =
      SHOWROOM_UPGRADES.find((u) => u.level === save.showroomLevel) ??
      SHOWROOM_UPGRADES[0];
    const nextUp = SHOWROOM_UPGRADES.find(
      (u) => u.level === save.showroomLevel + 1
    );

    if (!owned) {
      return (
        <div className="space-y-3">
          <div className="p-4 rounded-xl bg-purple-500/15 border border-purple-400/40 space-y-1.5">
            <div className="text-base font-bold text-white">
              Apna Car Showroom Business
            </div>
            <p className="text-xs text-zinc-200 leading-relaxed">
              $1,000 mein apna Showroom unlock karo! Sath wala Repair Garage bhi
              khul jayega. New ya Used Car Market se gariyan khareedo, used cars
              ko Garage mein repair karo, aur showroom par 2× price par becho!
            </p>
          </div>
          <button
            type="button"
            onClick={() => engine.unlockShowroom()}
            className="w-full py-3.5 rounded-xl bg-purple-500 text-white font-bold text-sm hover:bg-purple-400 cursor-pointer tabular-nums"
          >
            Unlock Showroom — ${SHOWROOM_UNLOCK_PRICE.toLocaleString()}
          </button>
        </div>
      );
    }

    const bonusPct = engine.getShowroomBonusPct();
    const mgrHours = hud.showroomManagerHoursLeft;
    const isOpen = hud.showroomOpen;

    return (
      <div className="space-y-3">
        {/* Top Row: Level + Upgrade + ON/OFF Toggle */}
        <div className="p-3 rounded-xl bg-zinc-900/90 border border-purple-400/35 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-bold text-purple-300 truncate">
                Showroom Lv {save.showroomLevel} · {curUp.label}
              </div>
              <div className="text-zinc-400 mt-0.5 tabular-nums">
                Stock: {save.showroomCars.length}/{curUp.maxSlots} · Sold:{' '}
                {save.totalCarsSold} · Sale Bonus: +{bonusPct}%
              </div>
            </div>
            <button
              type="button"
              onClick={() => engine.toggleShowroomOpen()}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black tracking-wide whitespace-nowrap shrink-0 cursor-pointer ${
                isOpen
                  ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                  : 'bg-red-600 text-white hover:bg-red-500'
              }`}
            >
              {isOpen ? 'OPEN · ON' : 'CLOSED · OFF'}
            </button>
          </div>
          {nextUp && (
            <button
              type="button"
              onClick={() => engine.upgradeShowroom()}
              className="w-full py-2 rounded-lg bg-purple-500 text-white text-xs font-bold hover:bg-purple-400 cursor-pointer tabular-nums"
            >
              Upgrade to Lv {nextUp.level} ({nextUp.label}) — ${nextUp.cost.toLocaleString()}
            </button>
          )}
        </div>

        {/* Manager Desk ($50 / real-life hour) */}
        <div className="p-3 rounded-xl bg-zinc-900/90 border border-sky-400/35 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-bold text-sky-300">
                Showroom Manager (${SHOWROOM_MANAGER_HOURLY_RATE}/real hr)
              </div>
              <div className="text-[11px] text-zinc-400 tabular-nums">
                {mgrHours > 0
                  ? isOpen
                    ? `Active · ${formatShiftTime(hud.showroomManagerSecondsLeft)} baaqi (auto buy & sell)`
                    : `Showroom OFF hai · ${formatShiftTime(hud.showroomManagerSecondsLeft)} baaqi`
                  : 'Idle khara hai — 1 real hour shift ke liye pay karo'}
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                mgrHours > 0 && isOpen
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {mgrHours > 0 && isOpen ? 'ACTIVE' : 'IDLE'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[1, 3, 5].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => engine.hireShowroomManager(h)}
                className="py-1.5 rounded-lg bg-sky-500 text-zinc-950 font-bold text-[11px] hover:bg-sky-400 cursor-pointer tabular-nums"
              >
                {h} hr · ${h * SHOWROOM_MANAGER_HOURLY_RATE}
              </button>
            ))}
          </div>
        </div>

        {/* Live Customer Buy & Sell Offers */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
            Customer Offers — Buy & Sell ({hud.showroomOffers.length})
          </div>
          {hud.showroomOffers.length === 0 ? (
            <div className="p-2.5 rounded-xl bg-zinc-900/75 border border-white/10 text-[11px] text-zinc-400 text-center">
              {isOpen
                ? 'Customers aa rahe hain... thori der mein buy ya sell offers ayengi.'
                : 'Showroom CLOSED hai. ON karo taake customers aa sakein!'}
            </div>
          ) : (
            hud.showroomOffers.map((off) => (
              <div
                key={off.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                  off.kind === 'buy'
                    ? 'bg-emerald-950/50 border-emerald-500/40'
                    : 'bg-amber-950/50 border-amber-500/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">
                    {off.customerName}{' '}
                    <span
                      className={`text-[10px] ml-1 ${
                        off.kind === 'buy' ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {off.kind === 'buy' ? 'WANTS TO BUY' : 'WANTS TO SELL USED'}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-300 tabular-nums">
                    {VEHICLES[off.vehicleType].name} · ${off.price.toLocaleString()}
                    {off.kind === 'sell' && off.salePrice
                      ? ` → repair & sell ~$${Math.round(off.salePrice * (1 + bonusPct / 100))}`
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => engine.acceptShowroomOffer(off.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      off.kind === 'buy'
                        ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                        : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                    }`}
                  >
                    {off.kind === 'buy' ? 'Sell' : 'Buy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.declineShowroomOffer(off.id)}
                    className="px-2 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-[11px] font-bold hover:bg-zinc-700 cursor-pointer"
                  >
                    X
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Parked Showroom Stock */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
            Parked Cars ({save.showroomCars.length}/{curUp.maxSlots})
          </div>
          {save.showroomCars.length === 0 ? (
            <div className="p-3 rounded-xl bg-zinc-900/80 border border-white/10 text-xs text-zinc-400 text-center">
              Showroom khali hai. Customers ki <strong className="text-amber-300">Sell</strong> offer accept karo ya Markets se car lao!
            </div>
          ) : (
            save.showroomCars.map((car) => {
              const def = VEHICLES[car.type];
              return (
                <div
                  key={car.id}
                  className="p-2.5 rounded-xl bg-zinc-900/90 border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {def.name}{' '}
                      <span
                        className={`text-[10px] font-bold ml-1 ${
                          car.condition === 'used' ? 'text-amber-400' : 'text-sky-400'
                        }`}
                      >
                        ({car.condition === 'used' ? 'USED' : 'NEW'})
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 tabular-nums">
                      Bought ${car.buyPrice.toLocaleString()} · Sale ${car.salePrice.toLocaleString()}
                      {car.needsRepair && (
                        <span className="text-orange-400 font-semibold">
                          {' '}· Garage mein repair!
                        </span>
                      )}
                    </div>
                  </div>
                  {car.needsRepair ? (
                    <span className="px-2.5 py-1.5 rounded-lg bg-orange-500/20 border border-orange-400/50 text-orange-300 text-[11px] font-bold whitespace-nowrap shrink-0">
                      Needs Repair
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => engine.sellShowroomCar(car.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-bold hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                    >
                      Sell ${car.salePrice.toLocaleString()}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* 3D Showroom Decorations Shop */}
        <div className="space-y-1.5 pt-1 border-t border-white/10">
          <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
            Showroom Decorations (3D Display + Bonus %)
          </div>
          {SHOWROOM_DECOR_ITEMS.map((d) => {
            const ownedDecor = save.showroomDecorOwned.includes(d.id);
            return (
              <div
                key={d.id}
                className="p-2.5 rounded-xl bg-zinc-900/90 border border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{d.name}</div>
                  <div className="text-[11px] text-zinc-400 truncate">{d.desc}</div>
                </div>
                {ownedDecor ? (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold shrink-0">
                    Installed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => engine.buyShowroomDecor(d.id)}
                    className="px-3 py-1.5 rounded-lg bg-purple-500 text-white text-[11px] font-bold hover:bg-purple-400 shrink-0 cursor-pointer tabular-nums"
                  >
                    Buy ${d.price}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderShowroomGarage = () => {
    const curG =
      GARAGE_UPGRADES.find((g) => g.level === save.showroomGarageLevel) ??
      GARAGE_UPGRADES[0];
    const nextG = GARAGE_UPGRADES.find(
      (g) => g.level === save.showroomGarageLevel + 1
    );
    const brokenCars = save.showroomCars.filter((c) => c.needsRepair);

    return (
      <div className="space-y-3">
        <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-orange-400/35 flex items-center justify-between gap-2 text-xs">
          <div>
            <div className="font-bold text-orange-300">
              Garage Lv {save.showroomGarageLevel} · {curG.label}
            </div>
            <div className="text-zinc-400 mt-0.5">
              Used cars yahan repair kar ke showroom mein 2× price par becho.
            </div>
          </div>
          {nextG && (
            <button
              type="button"
              onClick={() => engine.upgradeShowroomGarage()}
              className="px-3 py-2 rounded-lg bg-orange-500 text-zinc-950 text-[11px] font-bold hover:bg-orange-400 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              Upgrade ${nextG.cost.toLocaleString()}
            </button>
          )}
        </div>

        {/* Garage Auto-Mechanic NPC ($40 / real-life hour) */}
        <div className="p-3 rounded-xl bg-zinc-900/90 border border-emerald-400/35 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-bold text-emerald-300">
                Garage Auto-Mechanic (${GARAGE_MECHANIC_HOURLY_RATE}/real hr)
              </div>
              <div className="text-[11px] text-zinc-400 tabular-nums">
                {hud.garageMechanicSecondsLeft > 0
                  ? `Active · ${formatShiftTime(hud.garageMechanicSecondsLeft)} baaqi (auto repairs & cuts fee)`
                  : 'Idle khara hai — hire karo taake used cars & nearby gaariyan auto repair hon'}
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                hud.garageMechanicSecondsLeft > 0
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {hud.garageMechanicSecondsLeft > 0 ? 'ACTIVE' : 'IDLE'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[1, 3, 5].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => engine.hireGarageMechanic(h)}
                className="py-1.5 rounded-lg bg-emerald-500 text-zinc-950 font-bold text-[11px] hover:bg-emerald-400 cursor-pointer tabular-nums"
              >
                {h} hr · ${h * GARAGE_MECHANIC_HOURLY_RATE}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => engine.repairNearestVehicle()}
          className="w-full py-2.5 rounded-xl bg-zinc-800 border border-white/15 text-white font-bold text-xs hover:bg-zinc-700 cursor-pointer"
        >
          Repair Nearest Driven Vehicle
        </button>

        <div className="space-y-2">
          <div className="text-xs font-bold text-amber-300">
            Used Showroom Cars Waiting for Repair ({brokenCars.length})
          </div>
          {brokenCars.length === 0 ? (
            <div className="p-3 rounded-xl bg-zinc-900/80 border border-white/10 text-xs text-zinc-400 text-center">
              Abhi koi used car repair ke liye pending nahi hai.
            </div>
          ) : (
            brokenCars.map((car) => (
              <div
                key={car.id}
                className="p-3 rounded-xl bg-zinc-900/90 border border-white/10 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-semibold text-white">
                    {VEHICLES[car.type].name}
                  </div>
                  <div className="text-[11px] text-emerald-400 tabular-nums">
                    Repair ke baad sale: ${car.salePrice.toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => engine.repairShowroomCar(car.id)}
                  className="px-3 py-2 rounded-lg bg-orange-500 text-zinc-950 text-xs font-bold hover:bg-orange-400 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  Repair ${car.repairCost}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  const renderNewCarMarket = () => (
    <div className="space-y-2.5">
      <div className="text-xs text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg px-3 py-2">
        Brand-new cars! Showroom stock ke liye khareedo ya apni personal ride banao.
      </div>
      {NEW_CAR_LISTINGS.map((item) => {
        const v = VEHICLES[item.type];
        return (
          <div
            key={item.type}
            className="p-3 rounded-xl bg-zinc-900/90 border border-white/10 space-y-2"
          >
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-white">{v.name}</div>
              <div className="text-xs font-bold text-emerald-400 tabular-nums">
                Resale ~${item.baseSalePrice.toLocaleString()}
              </div>
            </div>
            <div className="text-[11px] text-zinc-400">{v.description}</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => engine.buyMarketCar(item.type, 'new')}
                className="py-2 rounded-lg bg-purple-500 text-white text-xs font-bold hover:bg-purple-400 cursor-pointer tabular-nums"
              >
                For Showroom · ${item.price.toLocaleString()}
              </button>
              <button
                type="button"
                onClick={() => engine.buyVehicle(item.type)}
                className="py-2 rounded-lg bg-sky-500 text-zinc-950 text-xs font-bold hover:bg-sky-400 cursor-pointer tabular-nums"
              >
                Drive Myself · ${item.price.toLocaleString()}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderUsedCarMarket = () => (
    <div className="space-y-2.5">
      <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
        Sasti used cars! Pehle apne Showroom Garage mein repair karo, phir 2× price par becho!
      </div>
      {USED_CAR_LISTINGS.map((item) => {
        const v = VEHICLES[item.type];
        return (
          <div
            key={item.type}
            className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10 gap-2"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">{v.name} (Used)</div>
              <div className="text-[11px] text-zinc-400 tabular-nums">
                Repair ~${item.repairCost} · 2× Sale ${item.baseSalePrice.toLocaleString()}+
              </div>
            </div>
            <button
              type="button"
              onClick={() => engine.buyMarketCar(item.type, 'used')}
              className="px-3.5 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              Buy ${item.price.toLocaleString()}
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-5">
      <div className="hud-panel w-full max-w-lg max-h-[88vh] rounded-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="font-display text-xl font-bold text-white truncate">
              {location.name}
            </h2>
            <p className="text-xs text-zinc-400 truncate">
              Cash: ${hud.cash.toLocaleString()} · Bank: ${hud.bank.toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-lg bg-red-600/85 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            Exit
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 hud-scroll p-4 space-y-3">
          {sub === 'home' && renderHome()}
          {(sub === 'dhaba' ||
            sub === 'hotel' ||
            sub === 'burger' ||
            sub === 'chai' ||
            sub === 'juice' ||
            sub === 'bakery') &&
            renderFoodMenu(sub)}
          {sub === 'mall' && (
            <div className="space-y-4">
              <div className="text-xs font-bold text-amber-400">Food Court</div>
              {renderFoodMenu('mall')}
              <div className="text-xs font-bold text-rose-400 pt-2">Fashion Store</div>
              {OUTFITS.slice(1).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10"
                >
                  <div>
                    <div className="text-sm font-semibold text-white">{o.name}</div>
                    <div className="text-[11px] text-zinc-400">{o.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => engine.buyOrEquipOutfit(o.id)}
                    className="px-3 py-2 rounded-lg bg-rose-500 text-white text-xs font-bold cursor-pointer tabular-nums"
                  >
                    {save.ownedOutfits.includes(o.id)
                      ? 'Equip'
                      : `$${o.price.toLocaleString()}`}
                  </button>
                </div>
              ))}
            </div>
          )}
          {sub === 'gunshop' && renderGunShop()}
          {sub === 'armorshop' && renderArmorShop()}
          {sub === 'showroom' && renderShowroom()}
          {sub === 'showroom_garage' && renderShowroomGarage()}
          {sub === 'new_cars' && renderNewCarMarket()}
          {sub === 'used_cars' && renderUsedCarMarket()}
          {sub === 'pizza_job' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-zinc-900/90 border border-amber-400/35 text-xs text-zinc-200 leading-relaxed">
                Burger & Pizza Shop ke saath Pizza Delivery Desk! Accept karte hi
                laal Pizza Bike paas aa jayegi aur map par delivery ka GPS lag jayega.
              </div>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('pizza_delivery');
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-red-500 text-white font-bold text-sm hover:bg-red-400 cursor-pointer"
              >
                Accept Pizza Delivery — $180
              </button>
            </div>
          )}
          {sub === 'house_heist' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-zinc-900/90 border border-red-400/35 text-xs text-zinc-200 leading-relaxed">
                Optional Stealth Burglary! Chor ki tarah chori karo — kabhi safal
                bhaag niklo ($350–$650), kabhi guard dekh le.{' '}
                <strong className="text-amber-300">Tip:</strong> Pehle C/Sit dabaa
                kar Crouch karo to 85% chance hota hai!
              </div>
              <button
                type="button"
                onClick={() => {
                  engine.attemptHouseHeist();
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-500 cursor-pointer"
              >
                Attempt Stealth Burglary
              </button>
            </div>
          )}
          {sub === 'car_heist' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-zinc-900/90 border border-red-400/35 text-xs text-zinc-200 leading-relaxed">
                Optional Car Theft Contract! Secret buyer ko chori ki black 4x4
                deliver karo — 75% clean escape ($700), 25% camera alert ($450).
              </div>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('car_heist');
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-500 cursor-pointer"
              >
                Start Car Theft Delivery — $700
              </button>
            </div>
          )}
          {sub === 'risky_hub' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/45 text-xs text-zinc-200 leading-relaxed">
                <div className="font-bold text-red-300 mb-1">
                  Optional High-Risk Missions (Koi zabardasti nahi)
                </div>
                Darwaze par khare bnde ke paas 3 risky missions hain. Har baar
                <strong className="text-amber-300"> alag jagah</strong> aur{' '}
                <strong className="text-amber-300">alag item/target</strong> (chhote
                se bare tak) milega. Sirf in missions par{' '}
                <strong className="text-red-300">3 minute police chase</strong> hogi —
                pakre jane par <strong className="text-red-300">$1,000 jurmana</strong>.
              </div>
              {hud.activeJob?.isRisky && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-amber-300 truncate">
                      Active: {hud.activeJob.title}
                    </div>
                    <div className="text-zinc-300 truncate">
                      {hud.activeJob.targetName} · ${hud.activeJob.reward.toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      engine.cancelJob();
                      onClose();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-red-300 font-bold hover:bg-zinc-700 cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  engine.startJob('risky_chori');
                  onClose();
                }}
                className="w-full p-3.5 rounded-xl bg-red-600/90 hover:bg-red-500 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">1. Chori Mission</span>
                  <span className="text-xs font-extrabold text-amber-300 tabular-nums">
                    $450 – $2,800
                  </span>
                </div>
                <div className="text-[11px] text-red-100 mt-0.5">
                  Har baar alag jagah se chhote se bara item chura kar Door wapis lao.
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('risky_kill');
                  onClose();
                }}
                className="w-full p-3.5 rounded-xl bg-rose-700/90 hover:bg-rose-600 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">2. Killing Contract</span>
                  <span className="text-xs font-extrabold text-amber-300 tabular-nums">
                    $600 – $2,600
                  </span>
                </div>
                <div className="text-[11px] text-rose-100 mt-0.5">
                  Har baar alag ilake mein alag target NPC ko khatam karo.
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('risky_smuggle');
                  onClose();
                }}
                className="w-full p-3.5 rounded-xl bg-orange-600/90 hover:bg-orange-500 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">3. Smuggling Run</span>
                  <span className="text-xs font-extrabold text-amber-200 tabular-nums">
                    $500 – $2,500
                  </span>
                </div>
                <div className="text-[11px] text-orange-100 mt-0.5">
                  Chhote se bara package pickup kar ke alag location deliver karo.
                </div>
              </button>
            </div>
          )}
          {sub === 'clothes' && (
            <div className="space-y-2.5">
              {OUTFITS.map((o) => {
                const owned = save.ownedOutfits.includes(o.id);
                const equipped = save.equippedOutfit === o.id;
                return (
                  <div
                    key={o.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10"
                  >
                    <div className="pr-2">
                      <div className="text-sm font-semibold text-white">{o.name}</div>
                      <div className="text-[11px] text-zinc-400">{o.description}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => engine.buyOrEquipOutfit(o.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer tabular-nums ${
                        equipped
                          ? 'bg-emerald-500 text-zinc-950'
                          : owned
                            ? 'bg-zinc-800 text-white'
                            : 'bg-amber-500 text-zinc-950'
                      }`}
                    >
                      {equipped
                        ? 'Wearing'
                        : owned
                          ? 'Wear'
                          : `$${o.price.toLocaleString()}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {sub === 'barber' && (
            <div className="space-y-2.5">
              {HAIRS.map((h) => {
                const owned = save.ownedHairs.includes(h.id);
                const equipped = save.equippedHair === h.id;
                return (
                  <div
                    key={h.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10"
                  >
                    <div className="pr-2">
                      <div className="text-sm font-semibold text-white">{h.name}</div>
                      <div className="text-[11px] text-zinc-400">{h.description}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => engine.buyOrEquipHair(h.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer tabular-nums ${
                        equipped
                          ? 'bg-sky-500 text-zinc-950'
                          : owned
                            ? 'bg-zinc-800 text-white'
                            : 'bg-amber-500 text-zinc-950'
                      }`}
                    >
                      {equipped
                        ? 'Active'
                        : owned
                          ? 'Style'
                          : `$${h.price.toLocaleString()}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {sub === 'hospital' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-zinc-200">
                Current Health:{' '}
                <span className="font-bold text-emerald-400 tabular-nums">
                  {hud.health} / {hud.maxHealth} HP
                </span>
                <p className="text-xs text-zinc-400 mt-1">
                  Hospital mein ${HOSPITAL_HEAL_COST} mein health 100% full ho jati hai.
                </p>
              </div>
              <button
                type="button"
                onClick={() => engine.healAtHospital()}
                className="w-full py-3 rounded-xl bg-red-500 text-white font-bold text-sm hover:bg-red-400 cursor-pointer"
              >
                Full Treatment — ${HOSPITAL_HEAL_COST}
              </button>
            </div>
          )}
          {(sub === 'bank' || sub === 'atm') && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-white/10 text-xs text-zinc-300">
                Bank mein rakha hua paisa police aur hospital death se 100% mehfooz rehta hai.
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[500, 1000, 2500, 5000, 10000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setBankAmount(v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                      bankAmount === v
                        ? 'bg-amber-500 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    ${v.toLocaleString()}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => engine.bankTransfer('deposit', bankAmount)}
                  className="py-3 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm hover:bg-amber-400 cursor-pointer"
                >
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => engine.bankTransfer('withdraw', bankAmount)}
                  className="py-3 rounded-xl bg-zinc-800 text-white font-bold text-sm hover:bg-zinc-700 cursor-pointer"
                >
                  Withdraw
                </button>
              </div>
            </div>
          )}
          {sub === 'petrol' && (
            <div className="space-y-3">
              {(hud.inVehicle || hud.nearVehicle) && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-amber-300">
                    {hud.inVehicle ? hud.vehicleName : hud.nearVehicleName}
                  </span>
                  <span className="text-zinc-100">
                    {(hud.inVehicle ? hud.vehicleFuel : hud.nearVehicleFuel).toFixed(1)} /{' '}
                    {hud.inVehicle ? hud.vehicleTankLiters : hud.nearVehicleTank} L
                  </span>
                </div>
              )}
              <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-white/10 text-xs text-zinc-300">
                Rate: ${PETROL_PRICE_PER_LITER}/liter · Bike tank 5L ($25) · Car tank 40L ($200).
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => engine.refuelNearestVehicle(2)}
                  className="py-3 rounded-xl bg-amber-500 text-zinc-950 font-bold text-xs cursor-pointer"
                >
                  +2L · $10
                </button>
                <button
                  type="button"
                  onClick={() => engine.refuelNearestVehicle(5)}
                  className="py-3 rounded-xl bg-amber-500 text-zinc-950 font-bold text-xs cursor-pointer"
                >
                  +5L · $25
                </button>
                <button
                  type="button"
                  onClick={() => engine.refuelNearestVehicle(40)}
                  className="py-3 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs cursor-pointer"
                >
                  Full Tank
                </button>
              </div>
            </div>
          )}
          {sub === 'mechanic' && (
            <div className="space-y-2.5">
              {(hud.inVehicle || hud.nearVehicle) && (
                <div className="p-3 rounded-xl bg-orange-500/15 border border-orange-400/35 flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-orange-300">
                    {hud.inVehicle ? hud.vehicleName : hud.nearVehicleName}
                  </span>
                  <span className="text-zinc-100">
                    HP {Math.round(hud.inVehicle ? hud.vehicleHealth : hud.nearVehicleHealth)} /{' '}
                    {hud.inVehicle ? hud.vehicleMaxHealth : hud.nearVehicleMaxHealth}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => engine.repairNearestVehicle()}
                className="w-full py-3 rounded-xl bg-orange-500 text-zinc-950 font-bold text-sm hover:bg-orange-400 cursor-pointer"
              >
                Repair Nearest Vehicle
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('mechanic');
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-zinc-800 text-white font-bold text-sm hover:bg-zinc-700 cursor-pointer"
              >
                Start Mechanic Job ($200)
              </button>
            </div>
          )}
          {sub === 'gym' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-zinc-200">
                Max Health:{' '}
                <span className="font-bold text-teal-400 tabular-nums">
                  {hud.maxHealth} / 400 HP
                </span>
                <p className="text-xs text-zinc-400 mt-1">
                  Workout karne se permanent Max HP barh kar 400 HP tak ja sakti hai aur XP milta hai.
                </p>
              </div>
              <button
                type="button"
                onClick={() => engine.trainAtGym()}
                className="w-full py-3 rounded-xl bg-teal-500 text-zinc-950 font-bold text-sm hover:bg-teal-400 cursor-pointer"
              >
                Train Workout (-22 Energy · +10 Max HP)
              </button>
            </div>
          )}
          {sub === 'police' && (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  engine.startJob('police');
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-500 cursor-pointer"
              >
                Start Patrol Duty — Chor Pakro ($320)
              </button>
              {hud.wantedStars > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    engine.handlePhoneContact('clear_heat', 150);
                    onClose();
                  }}
                  className="w-full py-3 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  Pay Settlement to Clear Stars ($150)
                </button>
              )}
            </div>
          )}
          {(sub === 'bazaar' || sub === 'job_hub') && (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  engine.startJob('pizza_delivery');
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-red-500 text-white font-bold text-sm cursor-pointer"
              >
                Pizza Delivery — $180
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('parcel_delivery');
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                Parcel Delivery (2-Stage) — $240
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('taxi');
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-yellow-400 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                Taxi Duty (3 Passengers) — $500
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('city_run');
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-sky-500 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                City Express Run — $220
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.startJob('mechanic');
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-orange-500 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                Mechanic Rescue — $200
              </button>
            </div>
          )}
          {(sub === 'park' || sub === 'beach') && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-zinc-900/90 border border-white/10 text-xs text-zinc-300">
                {sub === 'beach'
                  ? 'Samandar Beach — Raat ko lights on hoti hain! Fresh juice ya sharbat lo aur relax karo.'
                  : 'Central Park — Shanti se ghoomo aur energy wapis pao.'}
              </div>
              {sub === 'beach' && renderFoodMenu('beach')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
