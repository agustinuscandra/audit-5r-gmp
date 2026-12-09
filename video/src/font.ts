import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// Inter (SIL Open Font License), disimpan lokal di public/fonts.
export const fontFamily = "Inter";
const BERAT: [string, string][] = [["400", "Regular"], ["600", "SemiBold"], ["800", "ExtraBold"]];
for (const [weight, nama] of BERAT) {
  loadFont({ family: fontFamily, url: staticFile(`fonts/Inter-${nama}.otf`), weight });
}
