import { ImageResponse } from 'next/og';
import { WEIGHT } from '@/components/mark';
import { APP_NAME } from '@/lib/brand';

export const alt = `${APP_NAME}, the software engineer that proves its work`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 80px',
        background: '#2337c6',
        color: '#ffffff',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 680 }}>
        <div style={{ display: 'flex', fontSize: 36 }}>{APP_NAME}</div>
        <div
          style={{
            display: 'flex',
            marginTop: 32,
            fontSize: 76,
            lineHeight: 1.05,
            letterSpacing: '-0.04em',
          }}
        >
          The software engineer that proves its work
        </div>
      </div>
      <svg width={320} height={320} viewBox="0 0 24 24" fill="#ffffff">
        <path fillRule="evenodd" d={WEIGHT} />
      </svg>
    </div>,
    size,
  );
}
