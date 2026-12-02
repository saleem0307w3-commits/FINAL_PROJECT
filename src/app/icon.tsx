import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #25D366 0%, #0B8A6A 100%)",
          borderRadius: 9,
        }}
      >
        <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
          <path
            d="M11 15.5h26a4.5 4.5 0 0 1 4.5 4.5v9a4.5 4.5 0 0 1-4.5 4.5H23.5L16 37v-3.5h-5a4.5 4.5 0 0 1-4.5-4.5V20a4.5 4.5 0 0 1 4.5-4.5Z"
            fill="rgba(255,255,255,0.16)"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="m16.5 20.5 3.1 8 4.4-8 4.4 8 3.1-8"
            stroke="#ffffff"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    { ...size },
  );
}
