import '@testing-library/jest-dom';

// jsdom does not implement matchMedia, but the theme store (and responsive
// components) call it at import time — provide a minimal stub.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined, // deprecated, kept for older consumers
    removeListener: () => undefined, // deprecated, kept for older consumers
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
});
