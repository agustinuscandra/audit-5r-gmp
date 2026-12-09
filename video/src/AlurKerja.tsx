import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import React from "react";
import { interpolate, staticFile } from "remotion";
import { DURASI_ADEGAN, FPS, LANGKAH, TOTAL, TRANSISI, VO_SELESAI } from "./data";
import { Intro } from "./scenes/Intro";
import { LangkahScene } from "./scenes/LangkahScene";
import { Outro } from "./scenes/Outro";

const T = () => <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: TRANSISI })} />;
const akhirVO = Math.round(VO_SELESAI * FPS);

export const AlurKerja: React.FC = () => (
  <>
    <TransitionSeries>
      <TransitionSeries.Sequence name="Pembuka" durationInFrames={DURASI_ADEGAN[0]}>
        <Intro />
      </TransitionSeries.Sequence>
      {LANGKAH.map((l, i) => (
        <React.Fragment key={l.file}>
          {T()}
          <TransitionSeries.Sequence name={`${i + 1}. ${l.judul}`} durationInFrames={DURASI_ADEGAN[i + 1]}>
            <LangkahScene index={i} />
          </TransitionSeries.Sequence>
        </React.Fragment>
      ))}
      {T()}
      <TransitionSeries.Sequence name="Penutup" durationInFrames={DURASI_ADEGAN[11]}>
        <Outro />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    {/* Suara narator (ElevenLabs) */}
    <Audio name="Narasi" src={staticFile("audio/vo.mp3")} volume={1} />

    {/* Musik latar: pelan di bawah narasi, naik sebentar setelah narasi selesai, lalu memudar */}
    <Audio
      name="Musik latar"
      src={staticFile("audio/musik.wav")}
      volume={(f) =>
        interpolate(f, [0, 20, akhirVO, akhirVO + 12, TOTAL - 20, TOTAL], [0, 0.24, 0.24, 0.45, 0.45, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      }
    />
  </>
);
export { TOTAL };
