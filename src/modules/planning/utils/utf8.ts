/**
 * UTF-8 encoding without `TextEncoder`.
 *
 * Hermes does not ship `TextEncoder` (only `TextDecoderStream`, via Expo), so
 * the XLSX export cannot rely on the global. This encoder follows the WHATWG
 * Encoding Standard exactly:
 *   · a valid surrogate pair becomes one 4-byte sequence (U+10000+);
 *   · a lone surrogate becomes U+FFFD (the replacement character), never the
 *     3-byte encoding of the surrogate itself, which is invalid UTF-8 and
 *     makes Excel reject the file;
 *   · everything else is the usual 1–3 byte encoding.
 *
 * Vietnamese text is NFC-normalised first when the runtime supports it, so
 * decomposed input (base letter + combining marks) is written as the single
 * precomposed code point Excel and LibreOffice render correctly.
 */

const REPLACEMENT = 0xfffd;

/** The code point at `index`, following the same surrogate rules as `codePointAt`. */
function codePointAt(input: string, index: number): number {
  return input.codePointAt(index) ?? 0;
}

/** True for a code unit in the high-surrogate range. */
function isHigh(cu: number): boolean {
  return cu >= 0xd800 && cu <= 0xdbff;
}

/** True for a code unit in the low-surrogate range. */
function isLow(cu: number): boolean {
  return cu >= 0xdc00 && cu <= 0xdfff;
}

export function encodeUtf8(input: string): Uint8Array {
  const text =
    typeof input.normalize === "function" ? input.normalize("NFC") : input;

  // Worst case is 3 bytes per code unit (a 4-byte sequence is 2 units), so this
  // never reallocates.
  const bytes = new Uint8Array(text.length * 3);
  let at = 0;

  for (let i = 0; i < text.length; i++) {
    let cp = codePointAt(text, i);
    if (cp > 0xffff) {
      // A real pair: skip the low surrogate, it is part of this code point.
      i++;
    } else if (isHigh(cp) || isLow(cp)) {
      // Not part of a pair (a valid pair would have given cp > 0xffff).
      cp = REPLACEMENT;
    }

    if (cp < 0x80) {
      bytes[at++] = cp;
    } else if (cp < 0x800) {
      bytes[at++] = 0xc0 | (cp >> 6);
      bytes[at++] = 0x80 | (cp & 0x3f);
    } else if (cp < 0x10000) {
      bytes[at++] = 0xe0 | (cp >> 12);
      bytes[at++] = 0x80 | ((cp >> 6) & 0x3f);
      bytes[at++] = 0x80 | (cp & 0x3f);
    } else {
      bytes[at++] = 0xf0 | (cp >> 18);
      bytes[at++] = 0x80 | ((cp >> 12) & 0x3f);
      bytes[at++] = 0x80 | ((cp >> 6) & 0x3f);
      bytes[at++] = 0x80 | (cp & 0x3f);
    }
  }

  return bytes.slice(0, at);
}
