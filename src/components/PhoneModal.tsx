import {
  Briefcase,
  MessageSquare,
  Phone,
  Save,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { CONTACTS } from '../game/data';
import { HudSnapshot, JobId } from '../game/types';

interface PhoneModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onContactAction: (action: string, cost: number) => void;
  onStartJob: (jobId: JobId) => void;
  onCancelJob: () => void;
  onClaimMission: (missionId: string) => void;
  onMarkMessagesRead: () => void;
  onSaveGame: () => void;
}

const JOB_LIST: Array<{ id: JobId; name: string; pay: string; desc: string }> = [
  { id: 'pizza_delivery', name: 'Pizza Delivery', pay: '$180', desc: 'Red Pizza Bike paas aa jayegi.' },
  { id: 'parcel_delivery', name: 'Parcel Delivery', pay: '$240', desc: 'Pickup lo, auto GPS drop milega.' },
  { id: 'taxi', name: 'Taxi Duty (3 Drops)', pay: '$500 total', desc: 'Yellow Taxi + 3 sawariyan.' },
  { id: 'mechanic', name: 'Mechanic Rescue', pay: '$200', desc: 'Kharab gaari theek karne jao.' },
  { id: 'city_run', name: 'City Express Run', pay: '$220', desc: 'Tezi se documents pohchao.' },
  { id: 'police', name: 'Patrol (Catch Thief)', pay: '$320', desc: 'Chor ko pakar kar inaam pao.' },
  { id: 'house_heist', name: 'Villa Stealth Heist', pay: '$350–$650', desc: 'Optional stealth loot (Crouch!).' },
  { id: 'car_heist', name: 'Steal Car Delivery', pay: '$450–$700', desc: 'Optional stolen 4x4 delivery.' },
];

export function PhoneModal({
  hud,
  onClose,
  onContactAction,
  onStartJob,
  onCancelJob,
  onClaimMission,
  onMarkMessagesRead,
  onSaveGame,
}: PhoneModalProps) {
  const [tab, setTab] = useState<'contacts' | 'messages' | 'missions' | 'bank'>('contacts');

  const formatTime = (m: number) => {
    const h = Math.floor(m / 60) % 24;
    const min = Math.floor(m % 60);
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="hud-panel w-full max-w-md h-[84vh] rounded-3xl overflow-hidden flex flex-col border-2 border-zinc-700/80">
        {/* Phone Status Bar */}
        <div className="px-5 py-2.5 bg-zinc-950 border-b border-white/10 flex items-center justify-between text-xs text-zinc-300 shrink-0">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-amber-400" />
            <span className="font-semibold text-white">ApnaPhone</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="tabular-nums">Day {hud.day} · {formatTime(hud.timeMinutes)}</span>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded-lg bg-red-600/85 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 border-b border-white/10 bg-zinc-900/70 shrink-0">
          <button
            type="button"
            onClick={() => setTab('contacts')}
            className={`py-2.5 text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer ${
              tab === 'contacts' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400'
            }`}
          >
            <Phone className="w-4 h-4" /> Calls
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('messages');
              onMarkMessagesRead();
            }}
            className={`py-2.5 text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer ${
              tab === 'messages' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> SMS{hud.unreadMessages > 0 ? ` (${hud.unreadMessages})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setTab('missions')}
            className={`py-2.5 text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer ${
              tab === 'missions' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400'
            }`}
          >
            <Briefcase className="w-4 h-4" /> Jobs
          </button>
          <button
            type="button"
            onClick={() => setTab('bank')}
            className={`py-2.5 text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer ${
              tab === 'bank' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400'
            }`}
          >
            <Wallet className="w-4 h-4" /> Wallet
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 hud-scroll p-3.5 space-y-2.5">
          {tab === 'contacts' &&
            CONTACTS.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10"
              >
                <div className="min-w-0 pr-2">
                  <div className="text-sm font-semibold text-white">{c.name}</div>
                  <div className="text-[11px] text-amber-400">{c.role}</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">{c.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onContactAction(c.action, c.cost);
                    onClose();
                  }}
                  className="px-3 py-2 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-bold hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {c.cost > 0 ? `Call · $${c.cost}` : 'Call'}
                </button>
              </div>
            ))}

          {tab === 'messages' &&
            hud.saveSnapshot.messages.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-xl bg-zinc-900/90 border border-white/10"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-400">{m.sender}</span>
                  <span className="text-zinc-500 tabular-nums">{m.time}</span>
                </div>
                <p className="text-xs text-zinc-200 mt-1.5 leading-relaxed">
                  {m.text}
                </p>
              </div>
            ))}

          {tab === 'missions' && (
            <>
              {hud.activeJob && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 mb-2">
                  <div className="text-xs font-bold text-amber-300">
                    Active: {hud.activeJob.title}
                  </div>
                  <div className="text-[11px] text-zinc-200 mt-1">
                    {hud.activeJob.description}
                  </div>
                  <button
                    type="button"
                    onClick={onCancelJob}
                    className="mt-2 px-3 py-1 rounded bg-red-600/80 text-white text-xs font-semibold hover:bg-red-500 cursor-pointer"
                  >
                    Cancel Job
                  </button>
                </div>
              )}
              {hud.saveSnapshot.dailyMissions.length > 0 && (
                <div className="space-y-1.5 mb-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Daily Missions
                  </div>
                  {hud.saveSnapshot.dailyMissions.map((m) => {
                    const done = m.progress >= m.target;
                    const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                    return (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl bg-zinc-900/90 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-white truncate">
                            {m.title}
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                              <div
                                className="h-full bg-emerald-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                              {Math.min(m.progress, m.target)}/{m.target}
                            </span>
                          </div>
                        </div>
                        {m.claimed ? (
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-400 text-[10px] font-bold shrink-0">
                            Claimed
                          </span>
                        ) : done ? (
                          <button
                            type="button"
                            onClick={() => onClaimMission(m.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-[10px] font-bold hover:bg-emerald-400 shrink-0 cursor-pointer tabular-nums"
                          >
                            Claim ${m.reward}
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-emerald-400 tabular-nums shrink-0">
                            ${m.reward}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Jobs & Contracts
              </div>
              {JOB_LIST.map((j) => (
                <div
                  key={j.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/90 border border-white/10"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-sm font-semibold text-white">{j.name}</div>
                    <div className="text-[11px] text-emerald-400 tabular-nums">{j.pay}</div>
                    <div className="text-[11px] text-zinc-400">{j.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onStartJob(j.id);
                      onClose();
                    }}
                    className="px-3 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Start
                  </button>
                </div>
              ))}
            </>
          )}

          {tab === 'bank' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-white/10 space-y-2 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Cash on Hand</span>
                  <span className="text-emerald-400 font-bold">
                    ${hud.cash.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Bank Account (Police Safe)</span>
                  <span className="text-amber-400 font-bold">
                    ${hud.bank.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Home Safe</span>
                  <span className="text-sky-400 font-bold">
                    ${hud.safeCash.toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-white/10 space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between text-zinc-300">
                  <span>Jobs Completed</span>
                  <span>{hud.saveSnapshot.stats.jobsDone}</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Car Showroom</span>
                  <span className={hud.saveSnapshot.showroomOwned ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}>
                    {hud.saveSnapshot.showroomOwned
                      ? `Unlocked (Lv ${hud.saveSnapshot.showroomLevel})`
                      : 'Locked ($1,000)'}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Cars Sold</span>
                  <span>{hud.saveSnapshot.totalCarsSold}</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Homes Owned</span>
                  <span>{hud.saveSnapshot.ownedHomes.length} / 4</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Total Earned</span>
                  <span>${hud.saveSnapshot.stats.totalEarned.toLocaleString()}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onSaveGame}
                className="w-full py-2.5 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Save Game Offline
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
