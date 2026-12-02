import unittest
from datetime import date

from app.finance import build_installments
from app.models import LoanApplication


class EmiScheduleTests(unittest.TestCase):
    def test_zero_interest_schedule_divides_principal_and_clears_final_balance(self):
        application = LoanApplication(
            loan_amount=1000,
            annual_interest_rate=0,
            term_months=3,
        )

        installments = build_installments(application, date(2026, 1, 1))

        self.assertEqual(
            [installment.emi_amount for installment in installments],
            [333.33, 333.33, 333.34],
        )
        self.assertEqual(
            [installment.interest_amount for installment in installments],
            [0, 0, 0],
        )
        self.assertEqual(
            [installment.remaining_balance for installment in installments],
            [666.67, 333.34, 0],
        )


if __name__ == "__main__":
    unittest.main()
