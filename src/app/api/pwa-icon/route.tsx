import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

export function GET(req: NextRequest) {
  const raw = Number(req.nextUrl.searchParams.get('size') || '192');
  const size = raw === 512 ? 512 : raw === 180 ? 180 : 192;
  const radius = Math.round(size * 0.24);
  const dot = Math.round(size * 0.26);

  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#F7F5F0',
        }}
      >
        <div
          style={{
            width: Math.round(size * 0.72),
            height: Math.round(size * 0.72),
            borderRadius: radius,
            backgroundColor: '#2563EB',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: dot,
              height: dot,
              borderRadius: dot,
              backgroundColor: '#FFFFFF',
            }}
          />
        </div>
      </div>
    ),
    { width: size, height: size }
  );
}