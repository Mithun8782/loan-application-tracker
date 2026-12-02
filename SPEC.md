# Loan Application Tracker (P77)

## Purpose and roles

P77 tracks loan applications from submission through a lending decision and,
for approved loans, repayment. The initial scaffold demonstrates two roles:

- **Applicant** — views their own applications, document checklist, decision
  progress, and (when approved) EMI schedule.
- **Loan Officer** — reviews the application queue, checks documents, records
  stage changes, and views repayment schedules.

The role selector in this scaffold is for demonstration only. Authentication
and authorization are not implemented. Applicants can create demo applications;
Loan Officers can advance or reject them with remarks. The API does not enforce
the selected UI role as an access-control boundary.

## Entities

### `LoanApplication`

The loan request and its current status.

| Field | Meaning |
| --- | --- |
| `id` | Stable application identifier |
| `applicant_id`, `applicant_name`, `applicant_email` | Applicant identity for the initial demo |
| `assigned_officer` | Loan officer responsible for the application, if assigned |
| `purpose` | Applicant's stated reason for borrowing |
| `annual_income` | Applicant's annual income in the application's currency |
| `loan_amount` | Principal requested or approved |
| `annual_interest_rate` | Annual nominal interest rate, as a percentage |
| `term_months` | Repayment term |
| `status` | Current approval stage |
| `created_at`, `submitted_at` | Creation and submission timestamps |

### `DocumentItem`

One requested or supplied document associated with a loan application.

| Field | Meaning |
| --- | --- |
| `id`, `application_id` | Document identifier and owning application |
| `name`, `category` | Human-readable document name and category |
| `status` | `Required`, `Uploaded`, `Verified`, or `Rejected` |
| `required` | Whether the applicant must provide the document |
| `uploaded_at`, `reviewed_by` | Upload time and reviewing officer, when applicable |

### `ApprovalStageLog`

An append-only history entry recording a transition in an application's
approval progress.

| Field | Meaning |
| --- | --- |
| `id`, `application_id` | Log identifier and owning application |
| `from_stage`, `to_stage` | Previous stage (empty for the initial stage) and new stage |
| `changed_by_role`, `changed_by_name` | Applicant, Loan Officer, or System actor |
| `note` | Reason or review note |
| `changed_at` | Transition timestamp |

### `EmiInstallment`

One scheduled payment for an approved loan, calculated on a reducing balance.

| Field | Meaning |
| --- | --- |
| `id`, `application_id` | Installment identifier and owning application |
| `installment_number`, `due_date` | Position in the schedule and payment due date |
| `principal_amount`, `interest_amount`, `emi_amount` | Payment breakdown |
| `remaining_balance` | Principal remaining after this payment |
| `status` | `Upcoming`, `Paid`, or `Overdue` |

## Approval stages

The initial workflow is:

1. **Draft** — applicant is preparing the request.
2. **Submitted** — the applicant has sent it for processing.
3. **Document Verification** — required documents are being checked.
4. **Under Review** — an officer is assessing eligibility and loan terms.
5. **Approved** — the application is accepted; an EMI schedule can be issued.
6. **Rejected** — the application is declined; the decision should have a note.

Every transition should be recorded in `ApprovalStageLog`. Rejected and
Approved are terminal for this initial workflow; reopening or resubmission
requires a separately defined policy.

## Reducing-balance EMI

Let `P` be the principal, `R` the annual nominal interest rate expressed as a
percentage, and `N` the term in months. The monthly rate is
`r = R / 100 / 12`. For `r > 0`, the fixed monthly installment is:

```text
EMI = P * r * (1 + r)^N / ((1 + r)^N - 1)
```

For a zero-interest loan, `EMI = P / N`.

For each payment, calculate interest on the outstanding principal:
`interest = outstanding_balance * r`; then
`principal_paid = EMI - interest`, and
`new_balance = outstanding_balance - principal_paid`. Monetary amounts are
rounded to two decimal places. Adjust the final installment to clear any
rounding remainder. The sample seed schedule follows this method.

## Initial implementation boundary

The scaffold provides seeded data, a database health check, application
creation, and stage transitions with remarks. New submissions enter `Submitted`
and record both the initial `Draft` and `Submitted` events. Officers can
advance a request one stage at a time; rejection is allowed from Submitted,
Document Verification, or Under Review. Approved and Rejected are terminal.
Approval creates a reducing-balance EMI schedule.

The demo does not provide production authentication or authorization, PII
protection, document uploads/storage, notifications, or payment processing.
Add those only after their requirements and security controls are defined.
