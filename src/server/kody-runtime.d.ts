declare module 'kody:runtime' {
  export const packageContext: import('./document').AppContext | null
  export function packageStorage(): import('./kody-storage').KodySql
  export function credential(key: string): Promise<{
    fetch?: (url: string) => Promise<Response>
  }>
}
