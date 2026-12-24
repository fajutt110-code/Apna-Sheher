import { WeaponId } from '../game/types';

export function WeaponIcon({
  weapon,
  className = 'w-6 h-4',
}: {
  weapon: WeaponId;
  className?: string;
}) {
  switch (weapon) {
    case 'pistol':
      return (
        <svg viewBox="0 0 36 22" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4 5h26v5H16l-2 2-3 8H5l2.5-8H4V5zm26 1h2v3h-2V6z" />
          <path d="M13 10h6v3h-2v-1.5h-4V10z" opacity="0.65" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg viewBox="0 0 44 18" fill="currentColor" className={className} aria-hidden="true">
          <path d="M2 12l7-5h33v3H27v2h-6v-2h-5l-4 5H2v-3zm14-3h8v1h-8V9z" />
        </svg>
      );
    case 'rifle':
      return (
        <svg viewBox="0 0 46 20" fill="currentColor" className={className} aria-hidden="true">
          <path d="M2 13l8-5h11V6h3v2h10V6h2v2h8v2H32l-1 2h-4l-1 6h-3l.8-5.5H19l-2 4.5h-3l1.6-4.5H11L6 16H2v-3z" />
        </svg>
      );
    case 'bat':
      return (
        <svg viewBox="0 0 36 20" fill="currentColor" className={className} aria-hidden="true">
          <path d="M5 14.5l18-11a3.2 3.2 0 113.5 5.3l-18 11-2-1.2-2.2 1.2L3 18l1.2-2.2L5 14.5z" />
        </svg>
      );
    case 'danda':
      return (
        <svg viewBox="0 0 36 20" fill="currentColor" className={className} aria-hidden="true">
          <rect x="4" y="8" width="28" height="4" rx="2" transform="rotate(-18 18 10)" />
        </svg>
      );
    case 'fists':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M6 10V7.5a1.5 1.5 0 013 0V10h1V6.5a1.5 1.5 0 013 0V10h1V7a1.5 1.5 0 013 0v3h.5a1.5 1.5 0 011.5 1.5V15a5 5 0 01-5 5H10a5 5 0 01-5-5v-3.5A1.5 1.5 0 016.5 10H6z" />
        </svg>
      );
  }
}
