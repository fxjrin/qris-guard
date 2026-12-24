import { crc16 } from "../src/qris.mjs";

const field = (tag, value) => `${tag}${String(value.length).padStart(2, "0")}${value}`;

/** Builds a payload for an invented merchant. `extra` is raw text put before the checksum. */
export function sampleQris({ name = "WARUNG CONTOH", city = "BANJARMASIN", nmid = "ID0000000000001", type = "11", amount, currency = "360", country = "ID", gui = "ID.CO.QRIS.WWW", extra = "" } = {}) {
  const national = field("00", gui) + field("02", nmid) + field("03", "UMI");
  const issuer = field("00", "COM.EXAMPLE.WWW") + field("01", "936000000000000001");
  const body =
    field("00", "01") + field("01", type) + field("26", issuer) + field("51", national) + field("52", "5812") +
    field("53", currency) + (amount === undefined ? "" : field("54", amount)) + field("58", country) +
    field("59", name) + field("60", city) + extra + "6304";
  return body + crc16(body);
}
