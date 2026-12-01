// Format telephone RDC : +243 ou 0, suivi de 9 chiffres commencant par 8 ou 9
const DRC_PHONE_REGEX = /^(?:\+243|0)(8[0-9]|9[0-9])\d{7}$/;

export function isValidDrcPhone(phone: string): boolean {
  return DRC_PHONE_REGEX.test(phone.replace(/\s+/g, ""));
}
