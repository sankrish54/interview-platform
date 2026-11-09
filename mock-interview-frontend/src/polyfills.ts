import 'zone.js';

// Polyfill `global` for third-party libraries (e.g. sockjs-client) in the browser
if (typeof window !== 'undefined') {
  (window as any).global = window;
}

