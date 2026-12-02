from calendar import monthrange
from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from app.models import EmiInstallment, LoanApplication


CENT = Decimal("0.01")


def money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def add_months(value: date, months: int) -> date:
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    day = min(value.day, monthrange(year, month)[1])
    return date(year, month, day)


def build_installments(application: LoanApplication, start_date: date) -> list[EmiInstallment]:
    principal = Decimal(str(application.loan_amount))
    monthly_rate = Decimal(str(application.annual_interest_rate)) / Decimal("1200")
    term = application.term_months

    if monthly_rate == 0:
        regular_payment = money(principal / term)
    else:
        growth = (Decimal("1") + monthly_rate) ** term
        regular_payment = money(principal * monthly_rate * growth / (growth - 1))

    balance = principal
    installments = []
    for number in range(1, term + 1):
        interest = money(balance * monthly_rate)
        principal_paid = balance if number == term else min(balance, regular_payment - interest)
        payment = money(principal_paid + interest)
        balance = money(balance - principal_paid)
        installments.append(
            EmiInstallment(
                installment_number=number,
                due_date=add_months(start_date, number),
                principal_amount=float(principal_paid),
                interest_amount=float(interest),
                emi_amount=float(payment),
                remaining_balance=float(balance),
                status="Upcoming",
            )
        )
    return installments
