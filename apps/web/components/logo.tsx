import { MascotHead } from './mascot';

/** Only the landing page uses the cloud and Switzer now. The app uses mark.tsx. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return <MascotHead pose="idle" size={size} className="rounded-[8px]" />;
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <link
        rel="stylesheet"
        href="https://api.fontshare.com/v2/css?f[]=switzer@400,500,600&display=swap"
        precedence="default"
      />
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-tight">vouch</span>
    </span>
  );
}
