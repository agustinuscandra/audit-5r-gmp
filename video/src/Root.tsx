import { Composition, Folder } from "remotion";
import { AlurKerja, TOTAL } from "./AlurKerja";
import { Intro } from "./scenes/Intro";
import { LangkahScene } from "./scenes/LangkahScene";
import { Outro } from "./scenes/Outro";

const V = { width: 1080, height: 1920, fps: 30 };

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="AlurKerja" component={AlurKerja} durationInFrames={TOTAL} {...V} />
    <Folder name="Adegan">
      <Composition id="Pembuka" component={Intro} durationInFrames={90} {...V} />
      <Composition id="Langkah" component={LangkahScene} durationInFrames={135} defaultProps={{ index: 0 }} {...V} />
      <Composition id="Penutup" component={Outro} durationInFrames={150} {...V} />
    </Folder>
  </>
);
