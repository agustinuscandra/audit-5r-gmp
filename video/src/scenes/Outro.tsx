import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion";
import { WARNA } from "../data";
import { fontFamily } from "../font";
import { Latar } from "../Latar";

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ALUR = [
  ["Audit", "foto & temuan di area"],
  ["Laporan", "Excel bulanan untuk manajemen"],
  ["Penilaian kedua", "Done / Not Done ±1 bulan"],
  ["Dashboard", "peringkat & tren 6 bulan"],
];

export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily, color: "#fff", padding: "0 90px", justifyContent: "center" }}>
      <Latar />
      <Interactive.Div
        name="Judul"
        style={{ position: "relative", fontSize: 92, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1, opacity: interpolate(frame, [0, 14], [0, 1], { ...clamp, easing: ease }) }}
      >
        Satu siklus audit
      </Interactive.Div>
      <div style={{ position: "relative", marginTop: 80, display: "flex", flexDirection: "column", gap: 34 }}>
        {ALUR.map(([j, k], i) => (
          <div
            key={j}
            style={{
              display: "flex", alignItems: "center", gap: 36, background: "rgba(255,255,255,.08)", borderRadius: 32, padding: "34px 40px",
              opacity: interpolate(frame, [12 + i * 10, 26 + i * 10], [0, 1], { ...clamp, easing: ease }),
              translate: interpolate(frame, [12 + i * 10, 26 + i * 10], ["60px 0px", "0px 0px"], { ...clamp, easing: ease }),
            }}
          >
            <div style={{ flex: "0 0 96px", height: 96, borderRadius: 48, background: WARNA.aksen, color: "#1b2430", fontSize: 50, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {i + 1}
            </div>
            <div>
              <div style={{ fontSize: 60, fontWeight: 800 }}>{j}</div>
              <div style={{ fontSize: 44, opacity: 0.8 }}>{k}</div>
            </div>
          </div>
        ))}
      </div>
      <Interactive.Div
        name="Penutup"
        style={{ position: "relative", marginTop: 90, fontSize: 46, lineHeight: 1.35, opacity: interpolate(frame, [60, 76], [0, 0.85], { ...clamp, easing: ease }) }}
      >
        Data tersimpan di HP dulu, terupload otomatis saat ada sinyal.
      </Interactive.Div>
    </AbsoluteFill>
  );
};
