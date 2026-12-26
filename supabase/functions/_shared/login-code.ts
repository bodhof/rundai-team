// Fester Anmeldecode: 8 zufällige Ziffern. Wird immer erzeugt, nie frei gewählt,
// damit niemand ein Geburtsdatum oder 12345678 nimmt.
export const LOGIN_CODE_LENGTH = 8;

export function generateLoginCode(): string {
  const max = 10 ** LOGIN_CODE_LENGTH;
  // Werte über dem letzten vollen Vielfachen verwerfen, sonst kämen manche Codes öfter vor
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return String(buf[0] % max).padStart(LOGIN_CODE_LENGTH, '0');
}

export const formatLoginCode = (code: string) => code.replace(/^(\d{4})(?=\d)/, '$1 ');
