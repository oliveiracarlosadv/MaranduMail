import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());

if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

// O fake-indexeddb clona valores com o structuredClone do Node, que só preserva o Blob do Node
// (o Blob do jsdom vira objeto comum). Navegadores reais não têm essa limitação.
globalThis.Blob = NodeBlob as unknown as typeof Blob;

// jsdom não implementa rolagem.
Element.prototype.scrollTo ??= function scrollTo() {};
Element.prototype.scrollIntoView ??= function scrollIntoView() {};
