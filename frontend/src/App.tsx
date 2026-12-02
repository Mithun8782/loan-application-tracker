import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { ReactNode } from "react";

import {
  createApplication,
  getApplications,
  reviewDocument,
  updateStage,
  updateInstallmentPayment,
  uploadDocument,
} from "./api";
import { calculateMonthlyEmi } from "./emi";
import {
  APPROVAL_STAGES,
  type ApprovalStage,
  type DocumentItem,
  type LoanApplication,
  type NewApplication,
  type Role,
} from "./types";

type Page = "dashboard" | "new-application" | "detail";
type StageFilter = "All" | ApprovalStage;

const REVIEW_STAGES = APPROVAL_STAGES.slice(0, 4);
const NEXT_STAGE: Partial<Record<ApprovalStage, ApprovalStage>> = {
  Draft: "Submitted",
  Submitted: "Document Verification",
  "Document Verification": "Under Review",
  "Under Review": "Approved",
};
const STAGE_FILTERS: StageFilter[] = ["All", ...APPROVAL_STAGES];

const currency = (amount: number, maximumFractionDigits = 0) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits,
  }).format(amount);

function formatDate(value: string | null): string {
  if (!value) return "Not submitted";
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function App() {
  const [role, setRole] = useState<Role>("Applicant");
  const [page, setPage] = useState<Page>("dashboard");
  const [applications, setApplications] = useState<LoanApplication[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getApplications()
      .then(setApplications)
      .catch((cause: unknown) => setError(errorMessage(cause)))
      .finally(() => setLoading(false));
  }, []);

  const visibleApplications = useMemo(
    () =>
      role === "Applicant"
        ? applications.filter((application) => application.applicant_id === "applicant-001")
        : applications,
    [applications, role],
  );
  const selectedApplication = visibleApplications.find(
    (application) => application.id === selectedId,
  );

  function changeRole(nextRole: Role) {
    setRole(nextRole);
    setPage("dashboard");
    setSelectedId(null);
    setError("");
  }

  function showApplication(application: LoanApplication) {
    setSelectedId(application.id);
    setPage("detail");
    setError("");
  }

  async function submitApplication(payload: NewApplication) {
    setError("");
    try {
      const created = await createApplication(payload);
      setApplications((current) => [...current, created]);
      setSelectedId(created.id);
      setPage("detail");
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  async function handleStageAction(
    applicationId: number,
    action: "advance" | "reject",
    remark: string,
  ) {
    setError("");
    try {
      const updated = await updateStage(applicationId, action, remark);
      setApplications((current) =>
        current.map((application) => (application.id === updated.id ? updated : application)),
      );
    } catch (cause) {
      setError(errorMessage(cause));
      throw cause;
    }
  }

  async function handleDocumentUpload(
    applicationId: number,
    documentId: number,
    payload: { file_title: string; file_reference: string; notes: string },
  ) {
    setError("");
    try {
      const updated = await uploadDocument(applicationId, documentId, payload);
      setApplications((current) =>
        current.map((application) => (application.id === updated.id ? updated : application)),
      );
    } catch (cause) {
      setError(errorMessage(cause));
      throw cause;
    }
  }

  async function handleDocumentReview(
    applicationId: number,
    documentId: number,
    payload: { status: "Pending" | "Verified" | "Rejected"; remarks: string },
  ) {
    setError("");
    try {
      const updated = await reviewDocument(applicationId, documentId, payload);
      setApplications((current) =>
        current.map((application) => (application.id === updated.id ? updated : application)),
      );
    } catch (cause) {
      setError(errorMessage(cause));
      throw cause;
    }
  }

  async function handleInstallmentPayment(
    applicationId: number,
    installmentId: number,
    paid: boolean,
  ) {
    setError("");
    try {
      const updated = await updateInstallmentPayment(applicationId, installmentId, paid);
      setApplications((current) =>
        current.map((application) => (application.id === updated.id ? updated : application)),
      );
    } catch (cause) {
      setError(errorMessage(cause));
      throw cause;
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a
          className="brand"
          href="/"
          aria-label="P77 dashboard"
          onClick={(event) => {
            event.preventDefault();
            setPage("dashboard");
            setSelectedId(null);
          }}
        >
          <span className="brand-mark">P</span>
          <span>
            p77 <span className="brand-subtitle">LOAN TRACKER</span>
          </span>
        </a>
        <div className="role-picker">
          <span>Viewing as</span>
          <select
            aria-label="Demo role"
            value={role}
            onChange={(event) =>
              changeRole(event.target.value === "Loan Officer" ? "Loan Officer" : "Applicant")
            }
          >
            <option>Applicant</option>
            <option>Loan Officer</option>
          </select>
        </div>
      </header>

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      {page === "dashboard" && (
        <Dashboard
          role={role}
          applications={visibleApplications}
          loading={loading}
          onCreate={() => {
            setError("");
            setPage("new-application");
          }}
          onSelect={showApplication}
        />
      )}
      {page === "new-application" && role === "Applicant" && (
        <NewApplicationForm
          onCancel={() => {
            setError("");
            setPage("dashboard");
          }}
          onSubmit={submitApplication}
        />
      )}
      {page === "detail" && selectedApplication && (
        <LoanDetail
          application={selectedApplication}
          role={role}
          onBack={() => {
            setError("");
            setPage("dashboard");
          }}
          onStageAction={handleStageAction}
          onDocumentUpload={handleDocumentUpload}
          onDocumentReview={handleDocumentReview}
          onInstallmentPayment={handleInstallmentPayment}
        />
      )}
      {page === "detail" && !selectedApplication && !loading && (
        <section className="empty-state panel">
          <h1>Application not found</h1>
          <p className="muted">It may not be available in this demo role.</p>
          <button className="button button-secondary" onClick={() => setPage("dashboard")}>
            Back to dashboard
          </button>
        </section>
      )}
      <footer>Loan Application Tracker <span>·</span> Demo workspace</footer>
    </main>
  );
}

function Dashboard({
  role,
  applications,
  loading,
  onCreate,
  onSelect,
}: {
  role: Role;
  applications: LoanApplication[];
  loading: boolean;
  onCreate: () => void;
  onSelect: (application: LoanApplication) => void;
}) {
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<StageFilter>("All");

  const inReview = applications.filter((application) =>
    ["Submitted", "Document Verification", "Under Review"].includes(application.status),
  ).length;
  const approved = applications.filter((application) => application.status === "Approved").length;
  const totalRequested = applications.reduce(
    (total, application) => total + application.loan_amount,
    0,
  );
  const filteredApplications = applications.filter((application) => {
    const matchesStage = stageFilter === "All" || application.status === stageFilter;
    const searchable = [
      application.applicant_name,
      application.purpose,
      application.applicant_email,
      `P77-${String(application.id).padStart(4, "0")}`,
    ]
      .join(" ")
      .toLowerCase();
    return matchesStage && searchable.includes(query.trim().toLowerCase());
  });

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">{role === "Applicant" ? "YOUR FINANCING" : "OPERATIONS"}</p>
          <h1>{role === "Applicant" ? "Loans dashboard" : "Application dashboard"}</h1>
          <p className="muted">
            {role === "Applicant"
              ? "Track your loan requests and next steps."
              : "Search, review, and manage loan applications."}
          </p>
        </div>
        {role === "Applicant" && (
          <button className="button button-primary" onClick={onCreate}>
            <span aria-hidden="true">+</span> New application
          </button>
        )}
      </section>

      <section className="summary-grid" aria-label="Application summary">
        <SummaryCard label="Total applications" value={String(applications.length)} tone="teal" />
        <SummaryCard label="In review" value={String(inReview)} tone="amber" />
        <SummaryCard label="Approved" value={String(approved)} tone="green" />
        <SummaryCard label="Total requested amount" value={currency(totalRequested)} tone="blue" />
      </section>

      <section className="panel dashboard-panel">
        <div className="dashboard-tools">
          <div>
            <h2>{role === "Applicant" ? "My applications" : "All applications"}</h2>
            <p className="muted">{filteredApplications.length} matching records</p>
          </div>
          <label className="search-field">
            <span aria-hidden="true">⌕</span>
            <input
              aria-label="Search applications"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search applicant, purpose, ID..."
            />
          </label>
        </div>

        <div className="stage-tabs" role="tablist" aria-label="Filter by approval stage">
          {STAGE_FILTERS.map((stage) => (
            <button
              key={stage}
              role="tab"
              aria-selected={stageFilter === stage}
              className={stageFilter === stage ? "active" : ""}
              onClick={() => setStageFilter(stage)}
            >
              {stage}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="table-empty">Loading applications...</p>
        ) : filteredApplications.length === 0 ? (
          <div className="table-empty">
            <strong>No applications found</strong>
            <span>Try another search or stage filter.</span>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="applications-table">
              <thead>
                <tr>
                  <th>Application</th>
                  {role === "Loan Officer" && <th>Applicant</th>}
                  <th>Requested amount</th>
                  <th>Stage</th>
                  <th>Submitted</th>
                  <th aria-label="Open application" />
                </tr>
              </thead>
              <tbody>
                {filteredApplications.map((application) => (
                  <tr key={application.id}>
                    <td>
                      <button className="table-link" onClick={() => onSelect(application)}>
                        <strong>{application.purpose}</strong>
                        <small>P77-{String(application.id).padStart(4, "0")}</small>
                      </button>
                    </td>
                    {role === "Loan Officer" && (
                      <td>
                        <span className="applicant-cell">{application.applicant_name}</span>
                        <small>{application.applicant_email}</small>
                      </td>
                    )}
                    <td>{currency(application.loan_amount)}</td>
                    <td><StatusBadge status={application.status} /></td>
                    <td>{formatDate(application.submitted_at)}</td>
                    <td>
                      <button
                        className="icon-button"
                        aria-label={`View ${application.purpose}`}
                        onClick={() => onSelect(application)}
                      >
                        →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <article className={`summary-card ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

type FormValues = {
  applicant_name: string;
  applicant_email: string;
  purpose: string;
  annual_income: string;
  loan_amount: string;
  annual_interest_rate: string;
  term_months: string;
};

const INITIAL_FORM: FormValues = {
  applicant_name: "Maya Patel",
  applicant_email: "maya.patel@example.com",
  purpose: "",
  annual_income: "",
  loan_amount: "",
  annual_interest_rate: "8.5",
  term_months: "36",
};

function NewApplicationForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (payload: NewApplication) => Promise<void>;
}) {
  const [values, setValues] = useState<FormValues>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const principal = values.loan_amount.trim() ? Number(values.loan_amount) : Number.NaN;
  const rate = values.annual_interest_rate.trim()
    ? Number(values.annual_interest_rate)
    : Number.NaN;
  const term = values.term_months.trim() ? Number(values.term_months) : Number.NaN;
  const previewEmi = calculateMonthlyEmi(principal, rate, term);
  const [validationError, setValidationError] = useState("");

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setValidationError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;

    const payload: NewApplication = {
      applicant_name: values.applicant_name.trim(),
      applicant_email: values.applicant_email.trim(),
      purpose: values.purpose.trim(),
      annual_income: Number(values.annual_income),
      loan_amount: principal,
      annual_interest_rate: rate,
      term_months: term,
    };
    if (
      !payload.applicant_name ||
      !payload.applicant_email ||
      !payload.purpose ||
      !Number.isFinite(payload.annual_income) ||
      !Number.isFinite(payload.loan_amount) ||
      !Number.isFinite(payload.annual_interest_rate) ||
      !Number.isInteger(payload.term_months)
    ) {
      setValidationError("Complete each field with a valid value before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="page-heading form-heading">
        <div>
          <button className="back-link" onClick={onCancel}>← Back to dashboard</button>
          <p className="eyebrow">APPLICANT PORTAL</p>
          <h1>New loan application</h1>
          <p className="muted">Tell us a little about your request and see your estimated payment.</p>
        </div>
      </section>

      <form className="application-form" onSubmit={submit}>
        {validationError && <div className="error-banner" role="alert">{validationError}</div>}
        <section className="panel form-panel">
          <div className="panel-title">
            <span className="form-step">01</span>
            <div><h2>Applicant details</h2><p className="muted">Who is applying for this loan?</p></div>
          </div>
          <div className="form-fields two-columns">
            <FormField label="Full name" required>
              <input
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                value={values.applicant_name}
                onChange={(event) => update("applicant_name", event.target.value)}
              />
            </FormField>
            <FormField label="Email address" required>
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={160}
                value={values.applicant_email}
                onChange={(event) => update("applicant_email", event.target.value)}
              />
            </FormField>
          </div>
        </section>

        <section className="panel form-panel">
          <div className="panel-title">
            <span className="form-step">02</span>
            <div><h2>Loan details</h2><p className="muted">Enter the amount and preferred repayment term.</p></div>
          </div>
          <div className="form-fields two-columns">
            <FormField label="Loan purpose" required>
              <input
                placeholder="e.g. Home renovation"
                required
                minLength={3}
                maxLength={200}
                value={values.purpose}
                onChange={(event) => update("purpose", event.target.value)}
              />
            </FormField>
            <FormField label="Annual income (USD)" required>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                required
                value={values.annual_income}
                onChange={(event) => update("annual_income", event.target.value)}
              />
            </FormField>
            <FormField label="Requested amount (USD)" required>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                required
                value={values.loan_amount}
                onChange={(event) => update("loan_amount", event.target.value)}
              />
            </FormField>
            <FormField label="Annual interest rate (APR)" required>
              <div className="input-suffix">
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  value={values.annual_interest_rate}
                  onChange={(event) => update("annual_interest_rate", event.target.value)}
                />
                <span>%</span>
              </div>
            </FormField>
            <FormField label="Repayment term" required>
              <select
                value={values.term_months}
                onChange={(event) => update("term_months", event.target.value)}
              >
                {[12, 24, 36, 48, 60, 120, 180, 240, 300, 360].map((months) => (
                  <option key={months} value={months}>{months} months</option>
                ))}
              </select>
            </FormField>
          </div>
        </section>

        <aside className="emi-preview panel">
          <div className="preview-icon">≈</div>
          <div>
            <span>ESTIMATED MONTHLY EMI</span>
            <strong>{previewEmi === null ? "Enter a loan amount" : currency(previewEmi, 2)}</strong>
            <p>Reducing-balance estimate · {values.term_months || "—"} monthly payments</p>
          </div>
          <small>Estimate only. Final terms are subject to review.</small>
        </aside>

        <div className="form-actions">
          <button type="button" className="button button-secondary" onClick={onCancel}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit application"}
          </button>
        </div>
      </form>
    </>
  );
}

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="form-field">
      <span>{label}{required && <b aria-hidden="true"> *</b>}</span>
      {children}
    </label>
  );
}

function LoanDetail({
  application,
  role,
  onBack,
  onStageAction,
  onDocumentUpload,
  onDocumentReview,
  onInstallmentPayment,
}: {
  application: LoanApplication;
  role: Role;
  onBack: () => void;
  onStageAction: (
    applicationId: number,
    action: "advance" | "reject",
    remark: string,
  ) => Promise<void>;
  onDocumentUpload: (
    applicationId: number,
    documentId: number,
    payload: { file_title: string; file_reference: string; notes: string },
  ) => Promise<void>;
  onDocumentReview: (
    applicationId: number,
    documentId: number,
    payload: { status: "Pending" | "Verified" | "Rejected"; remarks: string },
  ) => Promise<void>;
  onInstallmentPayment: (
    applicationId: number,
    installmentId: number,
    paid: boolean,
  ) => Promise<void>;
}) {
  const [remark, setRemark] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savingInstallmentId, setSavingInstallmentId] = useState<number | null>(null);
  const nextStage = NEXT_STAGE[application.status];
  const canReject = ["Submitted", "Document Verification", "Under Review"].includes(
    application.status,
  );
  const terminal = application.status === "Approved" || application.status === "Rejected";
  const requiredDocuments = application.documents.filter((document) => document.required);
  const missingDocuments = requiredDocuments.filter(
    (document) => document.status === "Required",
  );
  const rejectedDocuments = requiredDocuments.filter(
    (document) => document.status === "Rejected",
  );
  const unverifiedDocuments = requiredDocuments.filter(
    (document) => document.status !== "Verified",
  );
  const approvalBlockMessage =
    nextStage === "Approved"
      ? missingDocuments.length > 0
        ? `Cannot approve: missing required documents — ${missingDocuments.map((document) => document.name).join(", ")}.`
        : rejectedDocuments.length > 0
          ? `Cannot approve: rejected required documents — ${rejectedDocuments.map((document) => document.name).join(", ")}.`
          : unverifiedDocuments.length > 0
            ? `Cannot approve: required documents must be verified — ${unverifiedDocuments.map((document) => document.name).join(", ")}.`
            : ""
      : "";

  async function update(action: "advance" | "reject") {
    if (remark.trim().length < 3) return;
    setSubmitting(true);
    try {
      await onStageAction(application.id, action, remark.trim());
      setRemark("");
    } catch {
      return;
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="page-heading detail-heading">
        <div>
          <button className="back-link" onClick={onBack}>← Back to dashboard</button>
          <p className="eyebrow">APPLICATION P77-{String(application.id).padStart(4, "0")}</p>
          <h1>{application.purpose}</h1>
          <p className="muted">
            {application.applicant_name} <span>·</span> Submitted {formatDate(application.submitted_at)}
          </p>
        </div>
        <StatusBadge status={application.status} />
      </section>

      <section className="detail-summary panel">
        <DetailMetric label="Requested amount" value={currency(application.loan_amount)} />
        <DetailMetric label="Annual income" value={currency(application.annual_income)} />
        <DetailMetric label="Interest rate" value={`${application.annual_interest_rate}% APR`} />
        <DetailMetric label="Repayment term" value={`${application.term_months} months`} />
        <DetailMetric label="Loan officer" value={application.assigned_officer ?? "Unassigned"} />
      </section>

      <section className="panel workflow-panel">
        <div className="panel-heading">
          <div>
            <h2>Approval timeline</h2>
            <p className="muted">Follow each step from submission to a decision.</p>
          </div>
          <StatusBadge status={application.status} />
        </div>
        <ApprovalTimeline application={application} />
        {role === "Loan Officer" && !terminal && (
          <div className="officer-actions">
            <label className="form-field">
              <span>Review remarks <b aria-hidden="true">*</b></span>
              <textarea
                rows={3}
                minLength={3}
                maxLength={300}
                placeholder="Add a note for the applicant before changing the stage..."
                value={remark}
                onChange={(event) => setRemark(event.target.value)}
              />
              <small>Required for every stage change (3–300 characters).</small>
            </label>
            <div className="action-buttons">
              {nextStage && (
                <button
                  className="button button-primary"
                  disabled={
                    submitting ||
                    remark.trim().length < 3 ||
                    Boolean(approvalBlockMessage)
                  }
                  onClick={() => void update("advance")}
                >
                  {submitting ? "Saving..." : `Advance to ${nextStage}`}
                </button>
              )}
              {canReject && (
                <button
                  className="button button-danger"
                  disabled={submitting || remark.trim().length < 3}
                  onClick={() => void update("reject")}
                >
                  Reject application
                </button>
              )}
            </div>
            {approvalBlockMessage && (
              <p className="document-block-message" role="alert">
                {approvalBlockMessage}
              </p>
            )}
          </div>
        )}
        {terminal && (
          <p className={`terminal-message ${application.status.toLowerCase()}`}>
            {application.status === "Approved"
              ? "This application has been approved. The repayment schedule is available below."
              : "This application was rejected. The decision remark is recorded in its history."}
          </p>
        )}
      </section>

      <div className="detail-content-grid">
        <section className="panel detail-section">
          <div className="panel-heading">
            <div><h2>Document checklist</h2><p className="muted">Required application documents</p></div>
          </div>
          <ul className="document-list">
            {application.documents.map((document) => (
              <DocumentChecklistItem
                key={document.id}
                applicationId={application.id}
                document={document}
                role={role}
                onUpload={onDocumentUpload}
                onReview={onDocumentReview}
              />
            ))}
          </ul>
        </section>

        <section className="panel detail-section">
          <div className="panel-heading">
            <div><h2>Decision history</h2><p className="muted">Remarks and activity log</p></div>
          </div>
          <ol className="history-list">
            {application.stage_logs.map((log) => (
              <li key={log.id}>
                <div className="history-title">
                  <strong>{log.to_stage}</strong>
                  <small>{formatDate(log.changed_at)}</small>
                </div>
                <p>{log.note}</p>
                <small>{log.changed_by_role} · {log.changed_by_name}</small>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {application.installments.length > 0 && (
        <section className="panel detail-section schedule-panel">
          <div className="panel-heading">
            <div>
              <h2>Repayment schedule</h2>
              <p className="muted">Reducing-balance installments</p>
            </div>
            <span className="schedule-rate">{application.annual_interest_rate}% APR</span>
          </div>
          <div className="repayment-totals">
            <div>
              <span>Paid</span>
              <strong>
                {currency(
                  application.installments
                    .filter((installment) => installment.status === "Paid")
                    .reduce((total, installment) => total + installment.emi_amount, 0),
                  2,
                )}
              </strong>
            </div>
            <div>
              <span>Remaining</span>
              <strong>
                {currency(
                  application.installments
                    .filter((installment) => installment.status !== "Paid")
                    .reduce((total, installment) => total + installment.emi_amount, 0),
                  2,
                )}
              </strong>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Installment #</th>
                  <th>Due date</th>
                  <th>EMI amount</th>
                  <th>Principal paid</th>
                  <th>Interest component</th>
                  <th>Remaining balance</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {application.installments.map((installment) => (
                  <tr key={installment.id}>
                    <td>#{installment.installment_number}</td>
                    <td>{formatDate(installment.due_date)}</td>
                    <td><strong>{currency(installment.emi_amount, 2)}</strong></td>
                    <td>{currency(installment.principal_amount, 2)}</td>
                    <td>{currency(installment.interest_amount, 2)}</td>
                    <td>{currency(installment.remaining_balance, 2)}</td>
                    <td><StatusBadge status={installment.status} /></td>
                    <td>
                      <button
                        className={`button ${installment.status === "Paid" ? "button-secondary" : "button-primary"} payment-toggle`}
                        disabled={savingInstallmentId === installment.id}
                        aria-label={
                          installment.status === "Paid"
                            ? `Undo payment for installment ${installment.installment_number}`
                            : `Mark installment ${installment.installment_number} as paid`
                        }
                        onClick={() => {
                          setSavingInstallmentId(installment.id);
                          void onInstallmentPayment(
                            application.id,
                            installment.id,
                            installment.status !== "Paid",
                          )
                            .catch(() => undefined)
                            .finally(() => setSavingInstallmentId(null));
                        }}
                      >
                        {savingInstallmentId === installment.id
                          ? "Saving..."
                          : installment.status === "Paid"
                            ? "Undo paid"
                            : "Mark paid"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

function DocumentChecklistItem({
  applicationId,
  document,
  role,
  onUpload,
  onReview,
}: {
  applicationId: number;
  document: DocumentItem;
  role: Role;
  onUpload: (
    applicationId: number,
    documentId: number,
    payload: { file_title: string; file_reference: string; notes: string },
  ) => Promise<void>;
  onReview: (
    applicationId: number,
    documentId: number,
    payload: { status: "Pending" | "Verified" | "Rejected"; remarks: string },
  ) => Promise<void>;
}) {
  const [fileTitle, setFileTitle] = useState(document.file_title ?? "");
  const [fileReference, setFileReference] = useState(document.file_reference ?? "");
  const [notes, setNotes] = useState(document.applicant_notes ?? "");
  const [reviewStatus, setReviewStatus] = useState<
    "Pending" | "Verified" | "Rejected"
  >(document.status === "Verified" || document.status === "Rejected"
    ? document.status
    : "Pending");
  const [reviewRemarks, setReviewRemarks] = useState(document.review_remarks ?? "");
  const [saving, setSaving] = useState(false);

  async function upload() {
    if (fileTitle.trim().length < 2) return;
    setSaving(true);
    try {
      await onUpload(applicationId, document.id, {
        file_title: fileTitle.trim(),
        file_reference: fileReference.trim(),
        notes: notes.trim(),
      });
    } catch {
      return;
    } finally {
      setSaving(false);
    }
  }

  async function review() {
    setSaving(true);
    try {
      await onReview(applicationId, document.id, {
        status: reviewStatus,
        remarks: reviewRemarks.trim(),
      });
    } catch {
      return;
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="document-row">
      <div className="document-summary">
        <span className={`document-icon ${document.status.toLowerCase()}`}>
          {document.status === "Verified" ? "✓" : document.status === "Rejected" ? "×" : document.status === "Required" ? "!" : "↑"}
        </span>
        <span className="document-copy">
          <strong>{document.name}</strong>
          <small>{document.category}{document.required ? " · Required" : ""}</small>
          {document.file_title && (
            <small>Reference: {document.file_title}{document.file_reference ? ` · ${document.file_reference}` : ""}</small>
          )}
          {document.applicant_notes && <small>Notes: {document.applicant_notes}</small>}
          {document.review_remarks && <small>Reviewer: {document.review_remarks}</small>}
        </span>
        <StatusBadge status={document.status} />
      </div>

      {role === "Applicant" && (
        <div className="document-actions">
          <label className="form-field">
            <span>File title/reference</span>
            <input
              value={fileTitle}
              maxLength={200}
              placeholder="e.g. Passport copy"
              onChange={(event) => setFileTitle(event.target.value)}
            />
          </label>
          <label className="form-field">
            <span>Reference / account number</span>
            <input
              value={fileReference}
              maxLength={200}
              placeholder="Optional reference"
              onChange={(event) => setFileReference(event.target.value)}
            />
          </label>
          <label className="form-field document-notes">
            <span>Notes</span>
            <textarea
              rows={2}
              maxLength={300}
              value={notes}
              placeholder="Optional document notes"
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
          <button
            className="button button-secondary"
            disabled={saving || fileTitle.trim().length < 2}
            onClick={() => void upload()}
          >
            {saving ? "Saving..." : document.status === "Required" || document.status === "Rejected" ? "Mark Uploaded" : "Update upload"}
          </button>
        </div>
      )}

      {role === "Loan Officer" && (
        <div className="document-actions officer-document-actions">
          <label className="form-field">
            <span>Document status</span>
            <select
              value={reviewStatus}
              disabled={document.status === "Required"}
              onChange={(event) =>
                setReviewStatus(
                  event.target.value as "Pending" | "Verified" | "Rejected",
                )
              }
            >
              <option>Pending</option>
              <option>Verified</option>
              <option>Rejected</option>
            </select>
          </label>
          <label className="form-field document-notes">
            <span>Reviewer remarks</span>
            <textarea
              rows={2}
              maxLength={300}
              value={reviewRemarks}
              placeholder="Add remarks"
              onChange={(event) => setReviewRemarks(event.target.value)}
            />
          </label>
          <button
            className="button button-secondary"
            disabled={saving || document.status === "Required"}
            onClick={() => void review()}
          >
            {saving ? "Saving..." : "Save review"}
          </button>
        </div>
      )}
    </li>
  );
}

function ApprovalTimeline({ application }: { application: LoanApplication }) {
  const reachedStages = new Set(application.stage_logs.map((log) => log.to_stage));
  const approved = application.status === "Approved";
  const rejected = application.status === "Rejected";

  return (
    <div className="approval-timeline">
      <ol className="review-track">
        {REVIEW_STAGES.map((stage) => {
          const current = application.status === stage;
          const complete = reachedStages.has(stage) && !current;
          return (
            <li
              className={`review-step ${current ? "current" : complete ? "complete" : "upcoming"}`}
              key={stage}
            >
              <span className="step-marker">{complete ? "✓" : REVIEW_STAGES.indexOf(stage) + 1}</span>
              <span className="step-label">{stage}</span>
            </li>
          );
        })}
      </ol>
      <div className="outcome-branches">
        <span className="branch-junction" aria-hidden="true" />
        <div className={`outcome-node approved-outcome ${approved ? "complete" : rejected ? "unselected" : "upcoming"}`}>
          <span className="step-marker">{approved ? "✓" : "5"}</span>
          <span><strong>Approved</strong><small>Loan accepted</small></span>
        </div>
        <div className={`outcome-node rejected-outcome ${rejected ? "current" : approved ? "unselected" : "upcoming"}`}>
          <span className="step-marker">{rejected ? "×" : "6"}</span>
          <span><strong>Rejected</strong><small>Application declined</small></span>
        </div>
      </div>
    </div>
  );
}

function DetailMetric({ label, value }: { label: string; value: string }) {
  return <div className="detail-metric"><span>{label}</span><strong>{value}</strong></div>;
}

function StatusBadge({ status }: { status: string }) {
  const className = status.toLowerCase().replace(/ /g, "-");
  return <span className={`status-badge ${className}`}>{status}</span>;
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : "Something went wrong. Please try again.";
}

export default App;
