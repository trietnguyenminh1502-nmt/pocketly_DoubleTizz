import logo from '@/assets/pocketly-obsidian.png';
import { cn } from '@/utils/cn';

export function PocketlyLogo({ compact = false, onPhoto = false }) {
  return (
    <svg
      role="img"
      aria-label="Pocketly"
      viewBox={compact ? '77 -5 760 760' : '0 0 2176 722'}
      className={cn(
        'block h-auto w-full overflow-hidden',
        !onPhoto && 'brightness-[.48] saturate-[2.1] dark:filter-none'
      )}
    >
      <image href={logo} width="2176" height="722" />
    </svg>
  );
}
