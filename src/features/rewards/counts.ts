/** "3 roses · 1 candle". Leaves out what is zero. */
export function countText(lang: 'en' | 'ml', roses: number, candles: number): string {
  const parts =
    lang === 'ml'
      ? [
          roses > 0 && `${roses} ${roses === 1 ? 'റോസാപ്പൂ' : 'റോസാപ്പൂക്കൾ'}`,
          candles > 0 && `${candles} ${candles === 1 ? 'തിരി' : 'തിരികൾ'}`,
        ]
      : [
          roses > 0 && `${roses} ${roses === 1 ? 'rose' : 'roses'}`,
          candles > 0 && `${candles} ${candles === 1 ? 'candle' : 'candles'}`,
        ]
  return parts.filter(Boolean).join(' · ')
}
