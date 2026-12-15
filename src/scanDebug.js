const query = new URLSearchParams(location.search);
export const debug = import.meta.env.DEV && query.has('diagnostics');
export const gate = debug ? query.get('gate') || 'both' : 'both';

export function traceScan(type, detail) {
  if (debug && parent !== window) {
    parent.postMessage({ scanner: 'khamlanna', type, detail }, location.origin);
  }
}
