export type FieldErrors = Record<string, string>;

export function extractFieldErrors(e: unknown): FieldErrors {
  const data = (e as any)?.response?.data;
  if (data?.errors && typeof data.errors === 'object') return data.errors;
  return {};
}

export function extractMessage(e: unknown, fallback = 'Ocorreu um erro'): string {
  const data = (e as any)?.response?.data;
  if (typeof data?.message === 'string') return data.message;
  return fallback;
}
