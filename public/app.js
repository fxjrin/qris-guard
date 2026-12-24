const $ = (id) => document.getElementById(id);
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const VERDICTS = { ok: "Ok to pay", caution: "Be careful", do_not_pay: "Do not pay" };
const MAX_SIDE = 1600; // large phone photos make the reader slow without making it better

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function showAnswer(state, ...children) {
  $("result").dataset.state = state;
  $("answer").replaceChildren(...children);
}

function reset(message = "Press the button to buy a check.") {
  showAnswer("empty", element("p", { className: "quiet", textContent: message }));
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
  $("drop-text").textContent = "Upload a photo of a QRIS code";
  markSample(name);
  reset();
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
  reset();
  const text = await readPicture(file).catch(() => null);
  URL.revokeObjectURL($("picture").src);
  $("picture").src = URL.createObjectURL(file);
  $("payload").value = text ?? "";
  for (const id of ["merchantName", "nmid", "amountRupiah"]) $(id).value = "";
  $("drop-text").textContent = text ? "Code read. The photo stays in your browser." : "No QR code found. Try a closer, sharper photo.";
}

function readForm() {
  const expected = {};
  if ($("merchantName").value.trim()) expected.merchantName = $("merchantName").value.trim();
  if ($("nmid").value.trim()) expected.nmid = $("nmid").value.trim();
  const amount = $("amountRupiah").value.replace(/[.\s]/g, "");
  if (amount) expected.amountRupiah = Number(amount);
  return { payload: $("payload").value.trim(), expected };
}

function compareRow(label, found, expected, off) {
  const cell = element("td", {}, found);
  if (off) cell.append(element("small", { textContent: `You expected ${expected}` }));
  return element("tr", { className: off ? "off" : "" }, element("th", { scope: "row", textContent: label }), cell);
}

function showVerdict({ verdict, findings, qris, transaction }, expected) {
  const has = (code) => findings.some((finding) => finding.code === code);
  const amount = qris.amountRupiah === null ? "Not in the code" : rupiah.format(qris.amountRupiah);
  const table = element("table", { className: "compare" }, element("tbody", {},
    compareRow("Pays", `${qris.merchant.name}, ${qris.merchant.city}`, expected.merchantName, has("name-mismatch") || has("name-partial")),
    compareRow("NMID", qris.merchant.nmid ?? "Missing", expected.nmid, has("nmid-mismatch")),
    compareRow("Amount", amount, rupiah.format(expected.amountRupiah ?? 0), has("amount-mismatch")),
  ));
  const compared = ["name-mismatch", "name-partial", "nmid-mismatch", "amount-mismatch"];
  const others = findings.filter((finding) => !compared.includes(finding.code));
  const link = element("a", { href: `https://stellar.expert/explorer/testnet/tx/${transaction}`, target: "_blank", rel: "noreferrer", textContent: "See the payment on Stellar" });
  showAnswer(
    verdict,
    element("p", { className: "verdict", textContent: VERDICTS[verdict] }),
    table,
    ...(others.length ? [element("ul", { className: "reasons" }, ...others.map((finding) => element("li", { textContent: finding.message })))] : []),
    element("p", { className: "receipt" }, "Paid $0.01 in test USDC. ", link),
  );
}

async function buy(event) {
  event.preventDefault();
  const request = readForm();
  if (!request.payload) {
    reset("Add a code first: pick a sample, upload a photo or paste the text.");
    return;
  }
  $("buy").disabled = true;
  $("buy").textContent = "Paying and checking";
  reset("Paying on Stellar. This takes a few seconds.");
  try {
    const response = await fetch("/demo/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request) });
    const result = await response.json();
    if (response.ok) showVerdict(result, request.expected);
    else if (result.charged === false) {
      showAnswer("refused",
        element("p", { className: "verdict", textContent: "No answer, no charge" }),
        element("p", { textContent: response.status === 422 ? "This text is not a complete QRIS code, so there was nothing to check." : "Something in the form is not valid." }),
        element("p", { className: "quiet", textContent: `Details: ${result.error}` }));
    } else reset(result.error);
  } catch {
    reset("The server did not answer. Try again.");
  } finally {
    $("buy").disabled = !buying;
    $("buy").textContent = "Check for $0.01";
  }
}

$("checker").addEventListener("submit", buy);
$("file").addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (file) usePicture(file);
  event.target.value = "";
});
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
$("payload").addEventListener("input", () => markSample(null));

const { buying } = await (await fetch("/demo")).json();
if (!buying) {
  $("buy").disabled = true;
  $("note").textContent = "Buying from this page is off on this server. Use the agent in the repository.";
}
await loadSample("swapped");
