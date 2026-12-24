/** Thrown when the text is not a readable QRIS payload, so there is no answer to sell. */
export class QrisError extends Error {}

const QRIS_GUI = "ID.CO.QRIS.WWW";
const RUPIAH = "360";
const NAME_LIMIT = 25; // EMVCo caps tag 59 at 25 characters, so issuers cut longer names

/** CRC-16 with polynomial 0x1021 and initial value 0xFFFF, as four uppercase hex digits. */
export function crc16(text) {
  let crc = 0xffff;
  for (const byte of Buffer.from(text, "utf8")) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function readFields(text, where) {
  const fields = [];
  let at = 0;
  while (at < text.length) {
    const header = /^(\d{2})(\d{2})/.exec(text.slice(at, at + 4));
    if (!header) throw new QrisError(`${where}: expected a tag and a length at position ${at}`);
    const [, tag, digits] = header;
    const start = at + 4;
    const end = start + Number(digits);
    if (end === start) throw new QrisError(`${where}: tag ${tag} is empty`);
    if (end > text.length) throw new QrisError(`${where}: tag ${tag} is cut off`);
    fields.push({ tag, value: text.slice(start, end), start: at });
    at = end;
  }
  return fields;
}

const valueOf = (fields, tag) => fields.find((field) => field.tag === tag)?.value ?? null;

function repeatedTags(fields) {
  const tags = fields.map((field) => field.tag);
  return [...new Set(tags.filter((tag, index) => tags.indexOf(tag) !== index))];
}

function readAmount(text, what) {
  if (text === null) return null;
  if (!/^\d{1,13}(\.\d{0,2})?$/.test(text)) throw new QrisError(`${what} is not a number`);
  return Number(text);
}

function readTip(fields) {
  const mode = valueOf(fields, "55");
  if (mode === null) return null;
  if (mode === "01") return { type: "payer-decides" };
  if (mode === "02") return { type: "fixed", rupiah: readAmount(valueOf(fields, "56"), "the fixed tip (tag 56)") };
  if (mode === "03") return { type: "percent", percent: readAmount(valueOf(fields, "57"), "the tip percentage (tag 57)") };
  throw new QrisError(`the tip mode (tag 55) "${mode}" is unknown`);
}

/** Reads a QRIS payload. Throws QrisError when it is damaged beyond reading or is not a QRIS code. */
export function readQris(payload) {
  const fields = readFields(payload, "payload");
  if (fields[0]?.tag !== "00" || fields[0].value !== "01") {
    throw new QrisError("the payload does not start with 000201, so it is not an EMVCo merchant code");
  }
  const last = fields.at(-1);
  if (last.tag !== "63" || last.value.length !== 4) {
    throw new QrisError("the payload does not end with a checksum (tag 63)");
  }

  // The national template is found by its identifier, because issuers do not all use the same tag for it.
  const accounts = fields
    .filter(({ tag }) => Number(tag) >= 26 && Number(tag) <= 51)
    .map(({ tag, value }) => ({ tag, fields: readFields(value, `tag ${tag}`) }));
  const isNational = (account) => valueOf(account.fields, "00")?.toUpperCase() === QRIS_GUI;
  const national = accounts.find(isNational);
  if (!national) throw new QrisError(`no merchant account carries ${QRIS_GUI}, so this is not a QRIS code`);

  for (const [tag, what] of [["53", "currency"], ["58", "country"], ["59", "merchant name"], ["60", "merchant city"]]) {
    if (valueOf(fields, tag) === null) throw new QrisError(`the ${what} (tag ${tag}) is missing`);
  }

  const initiation = valueOf(fields, "01");
  const computed = crc16(payload.slice(0, last.start + 4));
  return {
    merchant: {
      name: valueOf(fields, "59"),
      city: valueOf(fields, "60"),
      postalCode: valueOf(fields, "61"),
      country: valueOf(fields, "58"),
      categoryCode: valueOf(fields, "52"),
      nmid: valueOf(national.fields, "02"),
      criteria: valueOf(national.fields, "03"),
    },
    issuers: accounts.filter((account) => !isNational(account)).map((account) => valueOf(account.fields, "00")),
    type: { 11: "static", 12: "dynamic" }[initiation] ?? "unspecified",
    currency: valueOf(fields, "53"),
    amountRupiah: readAmount(valueOf(fields, "54"), "the amount (tag 54)"),
    tip: readTip(fields),
    checksum: { valid: last.value.toUpperCase() === computed, found: last.value.toUpperCase(), computed },
    repeatedTags: [
      ...repeatedTags(fields),
      ...accounts.flatMap((account) => repeatedTags(account.fields).map((tag) => `${account.tag}.${tag}`)),
    ],
  };
}

const words = (name) => name.normalize("NFKC").toUpperCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** How the name in the code relates to the name the payer expects: "same", "partial" or "different". */
export function compareNames(found, expected) {
  const [a, b] = [words(found), words(expected)];
  const [joinedA, joinedB] = [a.join(""), b.join("")];
  if (joinedA === joinedB) return "same";
  if (found.length >= NAME_LIMIT && joinedA !== "" && joinedB.startsWith(joinedA)) return "same";
  const contains = (big, small) => small.length > 0 && small.every((word) => big.includes(word));
  return contains(a, b) || contains(b, a) ? "partial" : "different";
}

/**
 * Judges a QRIS payload against what the payer expects.
 * "ok" needs at least one expected identity (name or NMID) that matches; it never means the merchant is honest.
 *
 * @param expected - optional merchantName, nmid and amountRupiah, from a source other than the code itself
 */
export function checkQris(payload, expected = {}) {
  const qris = readQris(payload);
  const findings = [];
  const add = (level, code, message) => findings.push({ level, code, message });

  if (!qris.checksum.valid) {
    add("stop", "checksum-mismatch", `The checksum is ${qris.checksum.found} but the content gives ${qris.checksum.computed}: the code was edited or misread.`);
  }
  if (qris.repeatedTags.length > 0) {
    add("stop", "repeated-tag", `Tag ${qris.repeatedTags.join(", ")} appears more than once, so two apps can read two different merchants or amounts.`);
  }
  if (qris.currency !== RUPIAH || qris.merchant.country !== "ID") {
    add("stop", "not-rupiah", `The code asks for currency ${qris.currency} in country ${qris.merchant.country}, not rupiah in Indonesia.`);
  }
  if (/[^\x20-\x7e]/.test(qris.merchant.name)) {
    add("caution", "unusual-characters", "The merchant name has characters outside plain ASCII, which can imitate another name.");
  }

  const nmidMatches = expected.nmid !== undefined && qris.merchant.nmid?.toUpperCase() === expected.nmid.toUpperCase();
  if (expected.nmid !== undefined && !nmidMatches) {
    add("stop", "nmid-mismatch", `The NMID is ${qris.merchant.nmid ?? "missing"}, not ${expected.nmid}.`);
  }
  if (expected.merchantName !== undefined) {
    const relation = compareNames(qris.merchant.name, expected.merchantName);
    if (relation === "different") {
      // A registered NMID outranks the printed name, which a merchant can change.
      add(nmidMatches ? "caution" : "stop", "name-mismatch", `The code pays "${qris.merchant.name}", not "${expected.merchantName}".`);
    } else if (relation === "partial" && !nmidMatches) {
      add("caution", "name-partial", `"${qris.merchant.name}" only partly matches "${expected.merchantName}".`);
    }
  }
  if (expected.merchantName === undefined && expected.nmid === undefined) {
    add("caution", "identity-not-compared", "No expected merchant name or NMID was given, so a swapped code would look fine.");
  }

  if (expected.amountRupiah !== undefined && qris.amountRupiah !== null && qris.amountRupiah !== expected.amountRupiah) {
    add("stop", "amount-mismatch", `The code asks for Rp ${qris.amountRupiah}, not Rp ${expected.amountRupiah}.`);
  }
  if (qris.type === "dynamic" && qris.amountRupiah === null) {
    add("caution", "dynamic-without-amount", "The code says it is made for one payment but carries no amount.");
  }
  if (qris.type === "static" && qris.amountRupiah !== null) {
    add("caution", "static-with-amount", "The code says it is reusable but carries a fixed amount.");
  }
  if (qris.tip !== null) {
    add("caution", "tip-added", "The code adds a tip on top of the amount.");
  }

  const levels = findings.map((finding) => finding.level);
  const verdict = levels.includes("stop") ? "do_not_pay" : levels.includes("caution") ? "caution" : "ok";
  const { repeatedTags: _repeated, ...details } = qris;
  return { verdict, findings, qris: details };
}
