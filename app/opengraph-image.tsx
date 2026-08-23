import { ImageResponse } from 'next/og';

export const alt = 'LaunchPath — implementation evidence, connected';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        background: '#f2efe8',
        color: '#18211d',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        justifyContent: 'space-between',
        padding: '72px 80px',
        width: '100%',
      }}
    >
      <div
        style={{
          alignItems: 'center',
          display: 'flex',
          fontSize: 30,
          fontWeight: 800,
          gap: 18,
        }}
      >
        <div
          style={{
            alignItems: 'center',
            background: '#0d654f',
            color: '#f2efe8',
            display: 'flex',
            height: 58,
            justifyContent: 'center',
            width: 58,
          }}
        >
          LP
        </div>
        LaunchPath
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          maxWidth: 980,
        }}
      >
        <div
          style={{
            color: '#0d654f',
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: 2,
            textTransform: 'uppercase',
          }}
        >
          Implementation evidence, connected
        </div>
        <div
          style={{
            fontSize: 76,
            fontWeight: 850,
            letterSpacing: -4,
            lineHeight: 1.02,
          }}
        >
          A control tower that refuses to guess.
        </div>
        <div style={{ fontSize: 28, lineHeight: 1.35 }}>
          Traceable requirements, fictional demo projects, and deterministic
          go-live readiness.
        </div>
      </div>
      <div
        style={{
          borderTop: '2px solid #18211d',
          display: 'flex',
          fontSize: 22,
          justifyContent: 'space-between',
          paddingTop: 22,
        }}
      >
        <span>Public portfolio beta</span>
        <span>Rules decide. Evidence explains.</span>
      </div>
    </div>,
    size,
  );
}
