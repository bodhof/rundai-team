// Bringt Handynummern in ein einheitliches Format (E.164, z. B. +4917012345678).
// Wird von der App und von den Server-Funktionen gemeinsam genutzt.

// Länder, in denen nach der Vorwahl oft eine überflüssige 0 mitgeschrieben wird (+49 0170 …).
const TRUNK_ZERO_COUNTRIES = ['49', '43', '41', '39', '420', '421', '48', '40', '36', '385', '386', '381', '387', '389', '355', '359', '90', '44', '31', '32', '33', '7'];

export function normalizePhone(input: string, defaultCountry = '49'): string | null {
  if (!input) return null;
  let s = input.trim().replace(/[\s\-/().]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  else if (s.startsWith('0')) s = '+' + defaultCountry + s.slice(1);
  else if (!s.startsWith('+')) s = '+' + s;

  if (!/^\+\d+$/.test(s)) return null;

  for (const cc of TRUNK_ZERO_COUNTRIES) {
    if (s.startsWith('+' + cc + '0')) {
      s = '+' + cc + s.slice(cc.length + 2);
      break;
    }
  }

  return /^\+[1-9]\d{6,14}$/.test(s) ? s : null;
}

export function formatPhone(e164: string): string {
  // Nur zur Anzeige: +49 170 1234567
  const m = /^\+(49|43|41)(\d{3})(\d+)$/.exec(e164);
  return m ? `+${m[1]} ${m[2]} ${m[3]}` : e164;
}
