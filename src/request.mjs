/** Thrown when the request body does not have the documented shape. */
export class RequestError extends Error {}

const MAX_PAYLOAD = 512; // EMVCo's limit for a merchant code
const EXPECTED_KEYS = ["merchantName", "nmid", "amountRupiah"];

const isText = (value, max) => typeof value === "string" && value.trim() !== "" && value.length <= max;

export function readRequest(body) {
  if (!isText(body?.payload, MAX_PAYLOAD)) {
    throw new RequestError(`payload is required: the text inside the QRIS code, 1 to ${MAX_PAYLOAD} characters`);
  }
  const expected = body.expected ?? {};
  if (typeof expected !== "object" || Array.isArray(expected)) {
    throw new RequestError("expected must be an object");
  }
  // A misspelled key would silently skip a comparison the buyer relies on.
  const unknown = Object.keys(expected).filter((key) => !EXPECTED_KEYS.includes(key));
  if (unknown.length > 0) throw new RequestError(`expected accepts only ${EXPECTED_KEYS.join(", ")}`);
  if (expected.merchantName !== undefined && !(isText(expected.merchantName, 100) && /[\p{L}\p{N}]/u.test(expected.merchantName))) {
    throw new RequestError("expected.merchantName must be a name of 1 to 100 characters");
  }
  if (expected.nmid !== undefined && !/^[A-Za-z0-9]{1,20}$/.test(expected.nmid)) {
    throw new RequestError("expected.nmid must be 1 to 20 letters and digits");
  }
  if (expected.amountRupiah !== undefined && !(Number.isFinite(expected.amountRupiah) && expected.amountRupiah > 0)) {
    throw new RequestError("expected.amountRupiah must be a number above 0");
  }
  return { payload: body.payload.trim(), expected };
}
