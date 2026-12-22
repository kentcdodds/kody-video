declare module 'kody:runtime' {
  export const packageContext: { assetBasePath?: string; appBasePath?: string | null } | null
  export function packageStorage(): import('./kody-storage').KodySql
  export function credential(key: string): Promise<{
    fetch?: (url: string) => Promise<Response>
  }>
}
