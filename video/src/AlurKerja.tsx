import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import React from "react";
import { DURASI, LANGKAH } from "./data";
import { Intro } from "./scenes/Intro";
import { LangkahScene } from "./scenes/LangkahScene";
import { Outro } from "./scenes/Outro";

const T = () => <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: DURASI.transisi })} />;

export const TOTAL = DURASI.intro + LANGKAH.length * DURASI.langkah + DURASI.outro - (LANGKAH.length + 1) * DURASI.transisi;

export const AlurKerja: React.FC = () => (
  <TransitionSeries>
    <TransitionSeries.Sequence name="Pembuka" durationInFrames={90}>
      <Intro />
    </TransitionSeries.Sequence>
    {LANGKAH.map((l, i) => (
      <React.Fragment key={l.file}>
        {T()}
        <TransitionSeries.Sequence name={`${i + 1}. ${l.judul}`} durationInFrames={135}>
          <LangkahScene index={i} />
        </TransitionSeries.Sequence>
      </React.Fragment>
    ))}
    {T()}
    <TransitionSeries.Sequence name="Penutup" durationInFrames={150}>
      <Outro />
    </TransitionSeries.Sequence>
  </TransitionSeries>
);
