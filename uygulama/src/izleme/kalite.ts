// Su kalitesi uyarı sınırları (saf; testlerde ve uyarı hesabında kullanılır)
/** İnsani Tüketim Amaçlı Sular Hakkında Yönetmelik: serbest klor uç noktada 0,2–0,5 mg/L; pH 6,5–9,5; iletkenlik 2500 µS/cm. Bulanıklık için sayı verilmez, kurum belirler. */
export interface KaliteSinir { klorAlt: number; klorUst: number; phAlt: number; phUst: number; iletkenlikUst: number; bulaniklikUst: number | null }
export const YONETMELIK_SINIR: KaliteSinir = { klorAlt: 0.2, klorUst: 0.5, phAlt: 6.5, phUst: 9.5, iletkenlikUst: 2500, bulaniklikUst: null };
