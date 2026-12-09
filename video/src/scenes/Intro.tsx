import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion";
import { WARNA } from "../data";
import { fontFamily } from "../font";
import { Latar } from "../Latar";

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily, justifyContent: "center", alignItems: "center", textAlign: "center", color: "#fff" }}>
      <Latar />
      <Interactive.Div
        name="Lencana"
        style={{
          width: 220, height: 220, borderRadius: 56, background: WARNA.aksen, color: "#1b2430", fontSize: 92, fontWeight: 800,
          display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 70,
          scale: interpolate(frame, [0, 22], [0.6, 1], { ...clamp, easing: Easing.spring({ damping: 14 }), output: "perceptual-scale" }),
          opacity: interpolate(frame, [0, 10], [0, 1], clamp),
        }}
      >
        5R
      </Interactive.Div>
      <Interactive.Div
        name="Judul"
        style={{
          fontSize: 110, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, position: "relative",
          opacity: interpolate(frame, [8, 24], [0, 1], { ...clamp, easing: ease }),
          translate: interpolate(frame, [8, 24], ["0px 40px", "0px 0px"], { ...clamp, easing: ease }),
        }}
      >
        Audit 5R & GMP
      </Interactive.Div>
      <Interactive.Div
        name="Subjudul"
        style={{
          fontSize: 54, fontWeight: 400, marginTop: 30, opacity: interpolate(frame, [18, 34], [0, 0.85], { ...clamp, easing: ease }), position: "relative",
        }}
      >
        Alur kerja aplikasi di HP
      </Interactive.Div>
    </AbsoluteFill>
  );
};
