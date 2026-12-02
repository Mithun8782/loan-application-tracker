export type Role = "Applicant" | "Loan Officer";

export const APPROVAL_STAGES = [
  "Draft",
  "Submitted",
  "Document Verification",
  "Under Review",
  "Approved",
  "Rejected",
] as const;

export type ApprovalStage = (typeof APPROVAL_STAGES)[number];

export type DocumentItem = {
  id: number;
  name: string;
  category: string;
  status: string;
  required: boolean;
  uploaded_at: string | null;
  reviewed_by: string | null;
  file_title: string | null;
  file_reference: string | null;
  applicant_notes: string | null;
  review_remarks: string | null;
};

export type StageLog = {
  id: number;
  from_stage: string | null;
  to_stage: string;
  changed_by_role: string;
  changed_by_name: string;
  note: string;
  changed_at: string;
};

export type InstallmentStatus = "Upcoming" | "Paid" | "Overdue";

export type Installment = {
  id: number;
  installment_number: number;
  due_date: string;
  principal_amount: number;
  interest_amount: number;
  emi_amount: number;
  remaining_balance: number;
  status: InstallmentStatus;
};

export type LoanApplication = {
  id: number;
  applicant_id: string;
  applicant_name: string;
  applicant_email: string;
  assigned_officer: string | null;
  purpose: string;
  annual_income: number;
  loan_amount: number;
  annual_interest_rate: number;
  term_months: number;
  status: ApprovalStage;
  created_at: string;
  submitted_at: string | null;
  documents: DocumentItem[];
  stage_logs: StageLog[];
  installments: Installment[];
};

export type NewApplication = {
  applicant_name: string;
  applicant_email: string;
  purpose: string;
  annual_income: number;
  loan_amount: number;
  annual_interest_rate: number;
  term_months: number;
};
