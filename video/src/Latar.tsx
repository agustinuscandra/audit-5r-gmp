import { AbsoluteFill } from "remotion";
import { WARNA } from "./data";

export const Latar: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 70% at 50% 0%, ${WARNA.navy2} 0%, ${WARNA.navy} 55%, #08263b 100%)` }} />
);
