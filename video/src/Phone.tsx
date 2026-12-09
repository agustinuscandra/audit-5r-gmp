import React from "react";
import { WARNA } from "./data";

// Bingkai HP. Layar 390 × 844 px CSS ditampilkan dengan skala SKALA.
export const LAYAR_W = 600;
export const SKALA = LAYAR_W / 390;
export const LAYAR_H = Math.round(844 * SKALA);
const BEZEL = 22;

export const Phone: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      position: "absolute",
      left: (1080 - LAYAR_W) / 2 - BEZEL,
      top: 470,
      width: LAYAR_W + BEZEL * 2,
      height: LAYAR_H + BEZEL * 2,
      borderRadius: 86,
      background: "#0b1420",
      padding: BEZEL,
      boxShadow: "0 40px 90px rgba(0,0,0,.45), inset 0 0 0 3px #2b3a4c",
      ...style,
    }}
  >
    <div style={{ position: "relative", width: LAYAR_W, height: LAYAR_H, borderRadius: 64, overflow: "hidden", background: WARNA.bg }}>
      {children}
    </div>
  </div>
);
