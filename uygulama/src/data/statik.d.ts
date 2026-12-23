declare module '@kok/kuyular.js' { export const KUYULAR: { no: number; lat: number; lon: number; district: string; distKm: number }[]; }
declare module '@kok/koyler.js' { export const YERLESIM: [string, number, number, string, string?][]; }
declare module '@kok/kirsehir-data.js' {
  export const PROVINCE: { name: string; population2025: number; villages: number; districts: number; areaKm2: number };
  export const DISTRICTS: { id: string; name: string; lat: number; lon: number; pop: number | null; areaKm2: number | null; villageCount: number }[];
  export const VILLAGES: Record<string, string[]>;
}
