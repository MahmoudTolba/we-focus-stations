import Image from 'next/image';
import { appName } from '@/config/app';

type LogoProps = {
  locale: string;
  /** Mark size in CSS px (source is low-resolution; keep at or under 192). */
  size?: number;
  variant?: 'mark' | 'horizontal';
  /** Above-the-fold usage only (headers). */
  priority?: boolean;
  /** Place the mark on a light rounded tile (for dark backgrounds). */
  tile?: boolean;
  /** Render the mark as decorative when the app name is already adjacent text. */
  decorative?: boolean;
  className?: string;
};

export function Logo({
  locale,
  size = 40,
  variant = 'mark',
  priority = false,
  tile = false,
  decorative = false,
  className = '',
}: LogoProps) {
  const name = appName(locale);
  const mark = (
    <Image
      src="/brand/logo.png"
      alt={decorative ? '' : name}
      width={size}
      height={size}
      priority={priority}
      className="shrink-0"
    />
  );
  const framed = tile
    ? <span className="grid shrink-0 place-items-center rounded-xl bg-paper p-1 shadow-card">{mark}</span>
    : mark;
  if (variant === 'mark') return framed;
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {framed}
      <span className="whitespace-nowrap font-bold text-brand-900 dark:text-brand-100">{name}</span>
    </span>
  );
}
