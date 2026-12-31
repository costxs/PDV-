/**
 * CNPJ numérico e alfanumérico (desde julho de 2026 as 12 primeiras posições podem ter letras).
 * O valor de cada caractere no cálculo é o código ASCII menos 48; para números dá o próprio número.
 */
export const cleanCnpj = (value: string) => value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 14);

export const formatCnpj = (value: string) => {
  const c = cleanCnpj(value);
  let out = c.slice(0, 2);
  if (c.length > 2) out += `.${c.slice(2, 5)}`;
  if (c.length > 5) out += `.${c.slice(5, 8)}`;
  if (c.length > 8) out += `/${c.slice(8, 12)}`;
  if (c.length > 12) out += `-${c.slice(12)}`;
  return out;
};

const checkDigit = (chars: string) => {
  let weight = 2;
  let sum = 0;
  for (let i = chars.length - 1; i >= 0; i--) {
    sum += (chars.charCodeAt(i) - 48) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
};

export const isValidCnpj = (value: string) => {
  const c = cleanCnpj(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1{13}$/.test(c)) return false;
  const first = checkDigit(c.slice(0, 12));
  return c.slice(12) === `${first}${checkDigit(c.slice(0, 12) + first)}`;
};
