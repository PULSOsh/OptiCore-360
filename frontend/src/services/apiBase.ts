const configuredOrigin = import.meta.env.VITE_API_URL?.trim();

export const apiOrigin = configuredOrigin
  ? configuredOrigin.replace(/\/$/, '')
  : '';

export function apiPath(path: string) {
  return `${apiOrigin}${path}`;
}
