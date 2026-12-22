export function parseAmount(value: string | number): { amount: number } | { error: string } {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return { error: 'El monto no es un número válido.' };
    }
    if (value < 0) {
      return { error: 'El monto no puede ser negativo.' };
    }
    return { amount: value };
  }

  const trimmed = value.trim();
  if (trimmed === '') {
    return { error: 'El monto no puede estar vacío.' };
  }

  if (/[€£]/.test(trimmed)) {
    return { error: 'No incluyas € ni £ en el monto; indica la moneda aparte.' };
  }

  const cleaned = value.replace(/[\s\u00a0$]/g, '');
  if (cleaned === '') {
    return { error: 'El monto no es un número válido.' };
  }

  if (cleaned.startsWith('-')) {
    return { error: 'El monto no puede ser negativo.' };
  }

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  let normalized = cleaned;
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      if (!/^\d{1,3}(\.\d{3})*(,\d+)?$/.test(cleaned)) {
        return { error: 'El monto no tiene un formato válido.' };
      }
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      if (!/^\d{1,3}(,\d{3})*(\.\d+)?$/.test(cleaned)) {
        return { error: 'El monto no tiene un formato válido.' };
      }
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma || hasDot) {
    const sep = hasComma ? ',' : '.';
    const parts = cleaned.split(sep);
    if (parts.length > 2) {
      return { error: 'El monto no tiene un formato válido.' };
    }
    const [intPart, fracPart] = parts;
    if (!/^\d+$/.test(intPart) || !/^\d+$/.test(fracPart)) {
      return { error: 'El monto no es un número válido.' };
    }
    // Single separator with exactly 3 trailing digits is ambiguous between thousands and decimals.
    if (fracPart.length === 3) {
      return {
        error:
          'El monto es ambiguo: usa dos decimales o quita el separador de miles (ej. 1500 o 1500,00).',
      };
    }
    normalized = `${intPart}.${fracPart}`;
  } else if (!/^\d+$/.test(cleaned)) {
    return { error: 'El monto no es un número válido.' };
  }

  const numeric = Number(normalized);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return { error: 'El monto no es un número válido.' };
  }

  return { amount: numeric };
}
