/**
 * Implements: TC-20, LON-F28, BRL-42, BRL-61, API-45
 * Instalment simulation with the current ANNUAL_RATE. Nothing is stored.
 */
import { Errors } from '../../common/errors';
import { annuity } from '../credit/credit.calc';
import type { ParametersService } from '../parameters/parameters.service';

export interface SimulationResult {
  amount: number;
  tenorMonths: number;
  annualRate: number;
  instalment: number;
  totalPayment: number;
  totalInterest: number;
}

export class SimulationService {
  constructor(private readonly parameters: ParametersService) {}

  simulate(amount: number, tenor: number): SimulationResult {
    const p = this.parameters.creditParams();
    const details = [];
    if (amount < p.PRODUCT_MIN_AMOUNT || amount > p.PRODUCT_MAX_AMOUNT) {
      details.push({ field: 'amount', issue: `Must be between ${p.PRODUCT_MIN_AMOUNT} and ${p.PRODUCT_MAX_AMOUNT}` });
    }
    if (tenor < p.TENOR_MIN || tenor > p.TENOR_MAX) {
      details.push({ field: 'tenor', issue: `Must be between ${p.TENOR_MIN} and ${p.TENOR_MAX} months` });
    }
    if (details.length > 0) throw Errors.validation('Simulation input is outside the product range', details);
    const instalment = annuity(amount, p.ANNUAL_RATE, tenor);
    const totalPayment = instalment * tenor;
    return { amount, tenorMonths: tenor, annualRate: p.ANNUAL_RATE, instalment, totalPayment, totalInterest: totalPayment - amount };
  }
}
