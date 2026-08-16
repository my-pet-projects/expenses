// Order matters: windows-1252 must follow 1251 so ties prefer Western European exports.
const ENCODINGS = ["utf-8", "windows-1251", "windows-1252"] as const;

function decodeWithEncoding(buffer: ArrayBuffer, encoding: string): string {
  return new TextDecoder(encoding, { fatal: false }).decode(buffer);
}

function scoreDecodedText(text: string): number {
  let replacementCount = 0;
  let cyrillicCount = 0;
  let germanCount = 0;
  for (const [ch] of text.matchAll(/[�Ѐ-ӿäöüßÄÖÜ]/g)) {
    const cp = ch!.codePointAt(0)!;
    if (cp === 0xfffd) replacementCount++;
    else if (cp >= 0x0400) cyrillicCount++;
    else germanCount++;
  }

  let markerBonus = 0;
  if (text.includes("Buchungstag")) markerBonus += 3;
  if (text.includes("Girokonto")) markerBonus += 3;
  if (text.includes("Umsatz in EUR")) markerBonus += 3;

  return cyrillicCount + germanCount + markerBonus - replacementCount * 10;
}

export function decodeCsvBuffer(buffer: ArrayBuffer): string {
  let bestText = "";
  let bestScore = -Infinity;

  for (const encoding of ENCODINGS) {
    try {
      const text = decodeWithEncoding(buffer, encoding);
      const score = scoreDecodedText(text);
      if (score >= bestScore) {
        bestScore = score;
        bestText = text;
      }
    } catch {
      continue;
    }
  }

  return bestText || decodeWithEncoding(buffer, "utf-8");
}
