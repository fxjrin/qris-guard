import { language, setLanguage, t } from "/i18n.js";

const $ = (id) => document.getElementById(id);
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const ICONS = { ok: "ok", caution: "warn", do_not_pay: "off" };
const COMPARED = ["name-mismatch", "name-partial", "nmid-mismatch", "amount-mismatch"];
const MAX_SIDE = 1600; // large phone photos make the reader slow without making it better

let drawAnswer = showEmpty;
let photoNote = "privacy";
let paying = false;
let canBuy = true;

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}

// Kept as a function, so a change of language can draw the same answer again
function show(draw) {
  drawAnswer = draw;
  draw();
}

function answer(state, ...children) {
  $("result").dataset.state = state;
  $("answer").replaceChildren(...children);
}

function showEmpty() {
  answer("empty",
    element("p", { textContent: t("empty") }),
    element("ul", { className: "compare" }, ...["pays", "nmid", "amount"].map((key) => element("li", {}, icon("none"), element("span", { textContent: t(key) })))));
}

function showProblem(key) {
  answer("empty", element("p", { textContent: t(key) }));
}

function showPaying() {
  answer("paying", element("p", { textContent: t("paying") }), element("div", { className: "track" }));
}

function verdictLine(name, title, note) {
  return element("div", { className: "verdict" }, icon(name), element("div", {}, element("strong", { textContent: title }), element("p", { textContent: note })));
}

function compareRow(label, found, expected, off) {
  const state = off ? "off" : expected ? "same" : "";
  const note = off ? `${t("expected")} ${expected}` : expected ? null : t("skipped");
  return element("li", { className: state },
    icon({ off: "off", same: "ok" }[state] ?? "none"),
    element("span", { textContent: label }),
    element("b", { textContent: found }),
    ...(note ? [element("span", { textContent: note })] : []));
}

function showVerdict({ verdict, findings, qris, transaction }, expected) {
  const has = (code) => findings.some((finding) => finding.code === code);
  const others = findings.filter((finding) => !COMPARED.includes(finding.code));
  const amount = qris.amountRupiah === null ? t("noAmount") : rupiah.format(qris.amountRupiah);
  const link = element("a", { href: `https://stellar.expert/explorer/testnet/tx/${transaction}`, target: "_blank", rel: "noreferrer", textContent: t("explorer") });
  answer(verdict,
    verdictLine(ICONS[verdict], t(verdict), t(`${verdict}Note`)),
    ...(others.length ? [element("ul", { className: "reasons" }, ...others.map(({ code, message }) => element("li", { textContent: t("findings")[code] ?? message })))] : []),
    element("ul", { className: "compare" },
      compareRow(t("pays"), `${qris.merchant.name}, ${qris.merchant.city}`, expected.merchantName, has("name-mismatch") || has("name-partial")),
      compareRow(t("nmid"), qris.merchant.nmid ?? t("missing"), expected.nmid, has("nmid-mismatch")),
      compareRow(t("amount"), amount, expected.amountRupiah && rupiah.format(expected.amountRupiah), has("amount-mismatch"))),
    element("p", { className: "receipt" }, `${t("receipt")} `, link));
}

function showRefused(status, error) {
  answer("refused",
    verdictLine("warn", t("refused"), t(status === 422 ? "unreadable" : "invalid")),
    element("p", { className: "note", lang: "en", textContent: error }));
}

function drawControls() {
  $("buy").disabled = paying || !canBuy;
  $("buy").textContent = t(paying ? "buying" : "buy");
  $("note").textContent = t(canBuy ? "testMoney" : "off");
  $("photo-note").textContent = t(photoNote);
}

function markSample(name) {
  for (const button of document.querySelectorAll("[data-sample]")) {
    button.setAttribute("aria-pressed", String(button.dataset.sample === name));
  }
}

async function loadSample(name) {
  const { payload, expected } = await (await fetch(`/examples/${name}.json`)).json();
  $("picture").src = `/samples/${name}.svg`;
  $("payload").value = payload;
  $("merchantName").value = expected.merchantName;
  $("nmid").value = expected.nmid;
  $("amountRupiah").value = expected.amountRupiah;
  photoNote = "privacy";
  markSample(name);
  drawControls();
  show(showEmpty);
}

async function readPicture(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = element("canvas", { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  return window.jsQR(data, width, height)?.data ?? null;
}

async function usePicture(file) {
  markSample(null);
  const text = await readPicture(file).catch(() => null);
  URL.revokeObjectURL($("picture").src);
  $("picture").src = URL.createObjectURL(file);
  $("payload").value = text ?? "";
  for (const id of ["merchantName", "nmid", "amountRupiah"]) $(id).value = "";
  photoNote = text ? "read" : "unread";
  drawControls();
  show(showEmpty);
}

function readForm() {
  const expected = {};
  if ($("merchantName").value.trim()) expected.merchantName = $("merchantName").value.trim();
  if ($("nmid").value.trim()) expected.nmid = $("nmid").value.trim();
  const amount = $("amountRupiah").value.replace(/[.\s]/g, "");
  if (amount) expected.amountRupiah = Number(amount);
  return { payload: $("payload").value.trim(), expected };
}

async function buy(event) {
  event.preventDefault();
  const request = readForm();
  if (!request.payload) return show(() => showProblem("needCode"));
  paying = true;
  drawControls();
  show(showPaying);
  // On narrow screens the answer is below the button, out of view
  if (matchMedia("(max-width: 980px)").matches) $("result").scrollIntoView({ block: "center" });
  try {
    const response = await fetch("/demo/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request) });
    const result = await response.json();
    if (response.ok) show(() => showVerdict(result, request.expected));
    else if (result.charged === false) show(() => showRefused(response.status, result.error));
    else show(() => showProblem(response.status === 429 ? "busy" : "failed"));
  } catch {
    show(() => showProblem("offline"));
  } finally {
    paying = false;
    drawControls();
  }
}

function changeLanguage(code) {
  setLanguage(code);
  drawControls();
  drawAnswer();
}

$("checker").addEventListener("submit", buy);
for (const id of ["file", "camera"]) {
  $(id).addEventListener("change", (event) => {
    const [file] = event.target.files;
    if (file) usePicture(file);
    event.target.value = "";
  });
}
for (const type of ["dragover", "dragleave", "drop"]) {
  $("drop").addEventListener(type, (event) => {
    event.preventDefault();
    $("drop").classList.toggle("over", type === "dragover");
    if (type === "drop" && event.dataTransfer.files[0]) usePicture(event.dataTransfer.files[0]);
  });
}
for (const button of document.querySelectorAll("[data-sample]")) {
  button.addEventListener("click", () => loadSample(button.dataset.sample));
}
for (const button of document.querySelectorAll("[data-lang]")) {
  button.addEventListener("click", () => changeLanguage(button.dataset.lang));
}
$("payload").addEventListener("input", () => markSample(null));
$("copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText($("request").textContent);
  $("copy").textContent = t("copied");
  setTimeout(() => ($("copy").textContent = t("copy")), 1500);
});

changeLanguage(language);
canBuy = (await (await fetch("/demo")).json()).buying;
await loadSample("swapped");
