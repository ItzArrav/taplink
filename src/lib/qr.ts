import QRCode from "qrcode";
import sharp from "sharp";

const DARK = "#18241c";
const LIGHT = "#ffffff";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function generateQrPng(
  value: string,
  width = 1024,
): Promise<Buffer> {
  return QRCode.toBuffer(value, {
    type: "png",
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: DARK, light: LIGHT },
  });
}

export async function generateQrSvg(
  value: string,
  width = 512,
): Promise<string> {
  return QRCode.toString(value, {
    type: "svg",
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: DARK, light: LIGHT },
  });
}

export async function generateQrDataUrl(value: string): Promise<string> {
  return QRCode.toDataURL(value, {
    margin: 2,
    width: 512,
    errorCorrectionLevel: "M",
    color: { dark: DARK, light: LIGHT },
  });
}

/**
 * Card QR artwork: QR matrix plus a large, centered card number underneath.
 * The number is part of both the SVG and PNG so printed assets always match.
 */
async function buildCardQrSvg(
  value: string,
  label: string,
  width: number,
): Promise<string> {
  const qrSvg = await QRCode.toString(value, {
    type: "svg",
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: DARK, light: LIGHT },
  });

  const viewBox = qrSvg.match(/viewBox="([^"]+)"/)?.[1] ?? `0 0 ${width} ${width}`;
  const inner = qrSvg
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");

  const hasLabel = label.trim().length > 0;
  const labelHeight = hasLabel ? Math.round(width * 0.18) : 0;
  const totalHeight = width + labelHeight;
  const fontSize = Math.round(width * 0.095);
  const textY = width + Math.round(labelHeight * 0.64);
  const text = hasLabel
    ? `<text x="${width / 2}" y="${textY}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="${Math.round(fontSize * 0.06)}" fill="${DARK}">${escapeXml(label)}</text>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}">
  <rect width="${width}" height="${totalHeight}" fill="${LIGHT}"/>
  <svg x="0" y="0" width="${width}" height="${width}" viewBox="${viewBox}" shape-rendering="crispEdges">
    ${inner}
  </svg>
  ${text}
</svg>`;
}

export async function generateCardQrSvg(
  value: string,
  label: string,
  width = 1024,
): Promise<string> {
  return buildCardQrSvg(value, label, width);
}

export async function generateCardQrPng(
  value: string,
  label: string,
  width = 1024,
): Promise<Buffer> {
  const svg = await buildCardQrSvg(value, label, width);
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
