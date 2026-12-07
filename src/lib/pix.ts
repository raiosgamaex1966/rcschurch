import QRCode from "qrcode";

function emvField(id: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

function sanitizeAscii(input: string, maxLen: number): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 @._-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .toUpperCase();
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildPixBrCode(params: {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  amountCents?: number;
  txid: string;
  description?: string;
}): string {
  const gui = emvField("00", "br.gov.bcb.pix");
  const key = emvField("01", params.pixKey.trim());
  const desc = params.description
    ? emvField("02", sanitizeAscii(params.description, 40))
    : "";
  const merchantAccountInfo = emvField("26", `${gui}${key}${desc}`);

  const merchantCategoryCode = emvField("52", "8398"); // Religious / charitable organizations
  const currency = emvField("53", "986"); // BRL
  const amount =
    params.amountCents && params.amountCents > 0
      ? emvField("54", (params.amountCents / 100).toFixed(2))
      : "";
  const country = emvField("58", "BR");
  const name = emvField("59", sanitizeAscii(params.merchantName || "RCS CHURCH", 25));
  const city = emvField("60", sanitizeAscii(params.merchantCity || "SAO PAULO", 15));
  const cleanTxid = params.txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "RCSCHURCH01";
  const additionalData = emvField("62", emvField("05", cleanTxid));

  const withoutCrc = `${emvField("00", "01")}${emvField("01", "11")}${merchantAccountInfo}${merchantCategoryCode}${currency}${amount}${country}${name}${city}${additionalData}6304`;
  return `${withoutCrc}${crc16Ccitt(withoutCrc)}`;
}

export async function generatePixQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 280,
    margin: 2,
    color: {
      dark: "#0d2621",
      light: "#f6faf8",
    },
    errorCorrectionLevel: "M",
  });
}
