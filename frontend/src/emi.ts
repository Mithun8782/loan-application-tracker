export function calculateMonthlyEmi(
  principal: number,
  annualRatePercent: number,
  termMonths: number,
): number | null {
  if (
    !Number.isFinite(principal) ||
    !Number.isFinite(annualRatePercent) ||
    !Number.isFinite(termMonths) ||
    principal <= 0 ||
    annualRatePercent < 0 ||
    termMonths <= 0
  ) {
    return null;
  }

  const monthlyRate = annualRatePercent / 1200;
  if (monthlyRate === 0) return principal / termMonths;

  const growth = (1 + monthlyRate) ** termMonths;
  return (principal * monthlyRate * growth) / (growth - 1);
}
