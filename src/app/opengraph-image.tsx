import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function DefaultOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 1200,
          height: 630,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FAF9F6",
          color: "#18181B",
          padding: "52px 64px",
          border: "8px solid #18181B",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              backgroundColor: "#2563EB",
              color: "#FFFFFF",
              fontSize: 28,
              fontWeight: 700,
              padding: "10px 22px",
              borderRadius: 14,
              border: "2.5px solid #18181B",
              boxShadow: "4px 4px 0 #18181B",
            }}
          >
            Back or Fade
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: "#DBEAFE",
              color: "#2563EB",
              fontSize: 22,
              fontWeight: 700,
              padding: "8px 18px",
              borderRadius: 999,
              border: "2px solid #18181B",
            }}
          >
            SOLANA · JUPITER PREDICTIONS
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 700, lineHeight: "72px" }}>
            Watch live Solana prediction bets.
          </div>
          <div style={{ display: "flex", fontSize: 40, color: "#52525B", marginTop: 18 }}>
            Back them or fade them in one tap.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px dashed #18181B",
            paddingTop: 18,
          }}
        >
          <div style={{ display: "flex", gap: 18 }}>
            <div
              style={{
                display: "flex",
                backgroundColor: "#10B981",
                color: "#18181B",
                fontSize: 24,
                fontWeight: 700,
                padding: "8px 20px",
                borderRadius: 12,
                border: "2px solid #18181B",
              }}
            >
              Back $5
            </div>
            <div
              style={{
                display: "flex",
                backgroundColor: "#F43F5E",
                color: "#FFFFFF",
                fontSize: 24,
                fontWeight: 700,
                padding: "8px 20px",
                borderRadius: 12,
                border: "2px solid #18181B",
              }}
            >
              Fade $5
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: "#2563EB" }}>
            backorfade
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
