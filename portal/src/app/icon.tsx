import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

/** Light, minimal tab icon — cream tile + emerald mark */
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
          background: "#F5F5F2",
          borderRadius: 8,
        }}
      >
        <div
          style={{
            width: 18,
            height: 20,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#0D7A5F",
            borderRadius: 9,
            color: "#F5F5F2",
            fontSize: 11,
            fontWeight: 700,
            fontFamily: "system-ui, sans-serif",
          }}
        >
          TG
        </div>
      </div>
    ),
    { ...size },
  );
}
