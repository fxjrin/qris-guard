// Draws the sample prints in public/samples: the layout of a printed QRIS code around each invented example.
// The QRIS and GPN logos are the public domain files from Wikimedia Commons; the marks belong to their owners.
// Text is written as outlines, because an SVG inside <img> cannot load a font.
// Usage: npm install --no-save qrcode opentype.js @fontsource/montserrat @fontsource/montserrat-alternates && node scripts/prints.mjs
import fs from "node:fs";
import opentype from "opentype.js";
import QRCode from "qrcode";

const RED = "#ef3340";
const MERCHANTS = {
  matching: ["WARUNG CONTOH", "ID0000000000001"],
  "edited-amount": ["WARUNG CONTOH", "ID0000000000001"],
  "cut-off": ["WARUNG CONTOH", "ID0000000000001"],
  swapped: ["TOKO LAIN", "ID0000000000002"],
};
const TORN = "M0 0H1432V1150L1340 1196 1250 1120 1140 1210 1020 1136 900 1214 770 1130 640 1212 520 1128 390 1206 270 1130 140 1200 0 1140Z";

const load = (family, weight) => {
  const { buffer, byteOffset, byteLength } = fs.readFileSync(`node_modules/@fontsource/${family}/files/${family}-latin-${weight}-normal.woff`);
  return opentype.parse(buffer.slice(byteOffset, byteOffset + byteLength));
};
// Printed codes pair plain capitals with a round lowercase a
const face = (weight) => ({ capitals: load("montserrat", weight), lowercase: load("montserrat-alternates", weight) });
const medium = face(500);
const bold = face(800);

function text(value, x, y, size, { face: { capitals, lowercase } = medium, fill = "#111", center = true } = {}) {
  const runs = value.match(/[a-z]+|[^a-z]+/g).map((run) => ({ run, font: /[a-z]/.test(run) ? lowercase : capitals }));
  const widths = runs.map(({ run, font }) => font.getAdvanceWidth(run, size));
  let left = center ? x - widths.reduce((sum, width) => sum + width, 0) / 2 : x;
  let path = "";
  runs.forEach(({ run, font }, index) => {
    path += font.getPath(run, left, y, size).toPathData(1);
    left += widths[index];
  });
  return `<path fill="${fill}" d="${path}"/>`;
}

const logo = (name, box) => fs.readFileSync(`scripts/logos/${name}.svg`, "utf8").trim()
  .replace(/^<svg[^>]*viewBox="([^"]+)"[^>]*>/, `<svg ${box} viewBox="$1">`);

function qr(payload) {
  const { modules } = QRCode.create(payload, { errorCorrectionLevel: "M" });
  let path = "";
  for (let y = 0; y < modules.size; y += 1) {
    for (let x = 0; x < modules.size; x += 1) if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
  }
  return `<svg x="400" y="755" width="670" height="670" viewBox="0 0 ${modules.size} ${modules.size}" shape-rendering="crispEdges"><path d="${path}"/></svg>`;
}

const eye = (x, y) => `<path d="M${x - 24} ${y - 22}h48v44h-48z" stroke-width="9"/><path d="M${x - 5} ${y}h10" stroke-width="9"/>`;
const pattern = `<pattern id="weave" width="228" height="214" patternUnits="userSpaceOnUse" patternTransform="translate(1113 664)"><g fill="none" stroke="#e6e7ea">
<path d="M0 107h228M114 0v214" stroke-width="5"/><path d="M0 22h84V0M228 22h-84V0M0 192h84v22M228 192h-84v22" stroke-width="9"/>${eye(55, 50)}${eye(173, 50)}${eye(55, 164)}${eye(173, 164)}</g></pattern>`;

const phone = (x, inside) => `<circle cx="${x}" cy="1826" r="36" fill="#fff"/><rect x="${x - 14}" y="1802" width="28" height="48" rx="5" fill="none" stroke="#222" stroke-width="3"/>${inside}`;
const howTo = text("Cara bayar dengan QRIS:", 1258, 1768, 23, { face: bold, fill: "#fff" }) +
  phone(1108, `<path d="M1101 1838h14" stroke="#222" stroke-width="3"/>`) + phone(1237, `<path d="M1230 1819h14v14h-14z" fill="#222"/>`) + phone(1354, `<circle cx="1354" cy="1826" r="6" fill="#222"/>`) +
  [["Buka Aplikasi", 1104, 1884], ["Berlogo QRIS", 1104, 1906], ["Scan dan Cek", 1241, 1884], ["Bayar", 1354, 1884]].map(([line, x, y]) => text(line, x, y, 17, { face: bold, fill: "#fff" })).join("");

for (const [name, [merchant, nmid]] of Object.entries(MERCHANTS)) {
  const { payload } = JSON.parse(fs.readFileSync(`examples/${name}.json`, "utf8"));
  const edge = name === "cut-off" ? TORN : "M0 0h1432v1920H0z";
  fs.writeFileSync(`public/samples/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1432 1920"><defs>${pattern}<clipPath id="edge"><path d="${edge}"/></clipPath></defs><g clip-path="url(#edge)">
<path fill="#fff" d="M0 0h1432v1920H0z"/>
<path fill="url(#weave)" d="M1432 400 1110 700v560l322 230zM0 1138l100-60 254 250v110h120l480 482H0z"/>
<path fill="${RED}" d="M0 398 354 730v108L0 1138zM1432 1492v428H905z"/>
${logo("qris", 'x="130" y="146" width="204" height="78"')}
${text("QR Code Standar", 346, 180, 27, { face: bold, center: false })}${text("Pembayaran Nasional", 346, 212, 27, { face: bold, center: false })}
${logo("gpn", 'x="1158" y="64" width="136" height="160"')}
${text(merchant, 732, 408, 62, { face: bold })}${text(`NMID: ${nmid}`, 732, 502, 48)}${text("A01", 732, 602, 48)}
<path fill="#fff" d="M370 725h730v730H370z"/>${qr(payload)}
${text("SATU QRIS UNTUK SEMUA", 726, 1500, 45)}${text("Cek aplikasi penyelenggara", 726, 1572, 39)}${text("di: www.aspi-qris.id", 726, 1612, 39)}
${text("Dicetak oleh: Contoh", 100, 1798, 39, { center: false })}${text("Versi cetak: Contoh", 100, 1838, 39, { center: false })}
${howTo}</g></svg>
`);
}
