import { brain } from './brain';
self.onmessage = (e: MessageEvent) => (self as any).postMessage({ k: e.data.k, r: brain(e.data) });
