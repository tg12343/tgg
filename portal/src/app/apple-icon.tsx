import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F5F5F2",
          borderRadius: 40,
        }}
      >
        <div
          style={{
            width: 96,
            height: 108,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#0D7A5F",
            borderRadius: 48,
            color: "#F5F5F2",
            fontSize: 42,
            fontWeight: 700,
            fontFamily: "system-ui, sans-serif",
            letterSpacing: -1,
          }}
        >
          TG
        </div>
      </div>
    ),
    { ...size },
  );
}
