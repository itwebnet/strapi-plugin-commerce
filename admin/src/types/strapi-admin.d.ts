declare module 'react' {
  const React: { createElement: (...args: any[]) => any };
  export default React;
  export function useEffect(effect: () => void | (() => void), deps?: unknown[]): void;
  export function useRef<T>(initial: T): { current: T };
  export function useState<T>(initial: T): [T, (next: T | ((old: T) => T)) => void];
  export function useMemo<T>(factory: () => T, deps: unknown[]): T;
}
declare module '@strapi/strapi/admin' {
  export function useField(name: string): any;
  export function unstable_useContentManagerContext(): any;
  export function useFetchClient(): any;
}
declare module 'react/jsx-runtime' {
  export const jsx: (...args: any[]) => any;
  export const jsxs: (...args: any[]) => any;
  export const Fragment: any;
}
declare namespace JSX {
  interface IntrinsicElements { [element: string]: any }
}
