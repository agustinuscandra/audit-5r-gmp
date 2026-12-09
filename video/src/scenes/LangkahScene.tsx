import React from "react";
import { AbsoluteFill, Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { LANGKAH, WARNA } from "../data";
import { fontFamily } from "../font";
import { Latar } from "../Latar";
import { Phone, SKALA } from "../Phone";

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export type LangkahProps = { index: number };

export const LangkahScene: React.FC<LangkahProps> = ({ index }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const l = LANGKAH[index];
  const tekan = Math.round(durationInFrames * 0.6); // frame saat jari menekan tombol
  const sorot = tekan - 38; // tombol mulai disorot

  // Geser layar (khusus dashboard)
  const gulirMaks = l.gulir ? (l.gulir - 844) * SKALA : 0;

  return (
    <AbsoluteFill style={{ fontFamily }}>
      <Latar />

      {/* Nomor langkah + progres */}
      <Interactive.Div
        name="Nomor langkah"
        style={{
          position: "absolute", left: 90, top: 110, display: "flex", alignItems: "center", gap: 22,
          opacity: interpolate(frame, [0, 12], [0, 1], { ...clamp, easing: ease }),
        }}
      >
        <div style={{ width: 84, height: 84, borderRadius: 42, background: WARNA.aksen, color: "#1b2430", fontSize: 46, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {index + 1}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {LANGKAH.map((_, i) => (
            <div key={i} style={{ width: i === index ? 46 : 16, height: 16, borderRadius: 8, background: i <= index ? WARNA.aksen : "rgba(255,255,255,.25)" }} />
          ))}
        </div>
      </Interactive.Div>

      {/* Judul & keterangan */}
      <Interactive.Div
        name="Judul"
        style={{
          position: "absolute", left: 90, right: 90, top: 222, color: "#fff", fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1,
          opacity: interpolate(frame, [4, 18], [0, 1], { ...clamp, easing: ease }),
          translate: interpolate(frame, [4, 18], ["0px 30px", "0px 0px"], { ...clamp, easing: ease }),
        }}
      >
        {l.judul}
      </Interactive.Div>
      <Interactive.Div
        name="Keterangan"
        style={{
          position: "absolute", left: 90, right: 90, top: 330, color: "rgba(255,255,255,.85)", fontSize: 44, fontWeight: 400, lineHeight: 1.25,
          opacity: interpolate(frame, [10, 24], [0, 1], { ...clamp, easing: ease }),
          translate: interpolate(frame, [10, 24], ["0px 24px", "0px 0px"], { ...clamp, easing: ease }),
        }}
      >
        {l.ket}
      </Interactive.Div>

      {/* HP */}
      <Phone style={{ translate: interpolate(frame, [0, 16], ["0px 40px", "0px 0px"], { ...clamp, easing: ease }) }}>
        <Img
          src={staticFile(`screens/${l.file}.png`)}
          style={{
            position: "absolute", left: 0, top: 0, width: "100%",
            translate: l.gulir
              ? interpolate(frame, [24, durationInFrames - 20], ["0px 0px", `0px ${-gulirMaks}px`], { ...clamp, easing: Easing.inOut(Easing.cubic) })
              : "0px 0px",
          }}
        />

        {l.tap ? (
          <>
            {/* Sorot tombol */}
            <div
              style={{
                position: "absolute",
                left: (l.tap.x - l.tap.w / 2) * SKALA - 8, top: (l.tap.y - l.tap.h / 2) * SKALA - 8,
                width: l.tap.w * SKALA + 16, height: l.tap.h * SKALA + 16,
                borderRadius: 24, border: `6px solid ${WARNA.aksen}`,
                opacity: interpolate(frame, [sorot, sorot + 12, durationInFrames - 10, durationInFrames], [0, 1, 1, 0], clamp),
                scale: interpolate(frame, [sorot, sorot + 12], [1.08, 1], { ...clamp, easing: ease }),
              }}
            />
            {/* Riak tekan */}
            <div
              style={{
                position: "absolute", left: l.tap.x * SKALA - 60, top: l.tap.y * SKALA - 60, width: 120, height: 120, borderRadius: 60,
                border: "5px solid rgba(255,255,255,.95)",
                opacity: interpolate(frame, [tekan, tekan + 22], [0.9, 0], clamp),
                scale: interpolate(frame, [tekan, tekan + 22], [0.4, 1.8], { ...clamp, easing: ease }),
              }}
            />
            {/* Jari */}
            <div
              style={{
                position: "absolute", left: l.tap.x * SKALA - 40, top: l.tap.y * SKALA - 40, width: 80, height: 80, borderRadius: 40,
                background: "rgba(255,255,255,.55)", border: "4px solid #fff", boxShadow: "0 8px 24px rgba(0,0,0,.35)",
                opacity: interpolate(frame, [tekan - 22, tekan - 14, tekan + 20, tekan + 28], [0, 1, 1, 0], clamp),
                translate: interpolate(frame, [tekan - 22, tekan - 8], ["60px 160px", "0px 0px"], { ...clamp, easing: ease }),
                scale: interpolate(frame, [tekan - 6, tekan, tekan + 8], [1, 0.8, 1], clamp),
              }}
            />
          </>
        ) : null}
      </Phone>
    </AbsoluteFill>
  );
};
