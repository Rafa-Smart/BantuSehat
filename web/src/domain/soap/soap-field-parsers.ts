// Parser nilai mentah SOAP yang dipakai bersama oleh parser respons.

export function stringifyFindings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (item && typeof item === 'object') {
        return Object.values(item as Record<string, unknown>)
          .filter((v) => v != null && String(v).trim().length > 0)
          .join(': ');
      }
      return String(item ?? '');
    })
    .filter((s) => s.trim().length > 0);
}

export function parseDiagnosisNames(value: unknown): string[] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const name = obj.name != null ? String(obj.name).trim() : '';
    return name.length > 0 ? [name] : [];
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item && typeof item === 'object') {
          return String((item as Record<string, unknown>).name ?? '').trim();
        }
        return String(item ?? '').trim();
      })
      .filter((n) => n.length > 0);
  }
  return [];
}

export function parseDiagnosisCodes(value: unknown): string[] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const code = obj.icd10 != null ? String(obj.icd10).trim() : '';
    return code.length > 0 ? [code] : [];
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item && typeof item === 'object') {
          return String((item as Record<string, unknown>).icd10 ?? '').trim();
        }
        return '';
      })
      .filter((c) => c.length > 0);
  }
  return [];
}

export function parseFacilityName(value: unknown): string | null {
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const name = obj.facility_name ?? obj.name;
    return name != null ? String(name).trim() : null;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return null;
}
