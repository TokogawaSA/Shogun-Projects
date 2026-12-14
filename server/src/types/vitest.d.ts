declare module 'vitest' {
  export const describe: (name: string, fn: () => void) => void;
  export const it: (name: string, fn: () => void | Promise<void>, timeout?: number) => void;
  export const test: (name: string, fn: () => void | Promise<void>, timeout?: number) => void;
  export const expect: any;
  export const vi: any;
  export const beforeEach: (fn: () => void | Promise<void>, timeout?: number) => void;
  export const afterEach: (fn: () => void | Promise<void>, timeout?: number) => void;
  export const beforeAll: (fn: () => void | Promise<void>, timeout?: number) => void;
  export const afterAll: (fn: () => void | Promise<void>, timeout?: number) => void;
}
