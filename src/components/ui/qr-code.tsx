import { useMemo } from "react";
import Svg, { Path, Rect } from "react-native-svg";
import qrcode from "qrcode-generator";

/** QR code en SVG natif (aucune requête externe). */
export function QrCode({ value, size = 200 }: { value: string; size?: number }) {
  const { d, dim } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const margin = 2;
    let path = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + margin} ${r + margin}h1v1h-1z`;
    return { d: path, dim: n + margin * 2 };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${dim} ${dim}`}>
      <Rect width={dim} height={dim} fill="#fff" />
      <Path d={d} fill="#000" />
    </Svg>
  );
}
