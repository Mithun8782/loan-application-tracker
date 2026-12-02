from datetime import date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.finance import build_installments
from app.models import ApprovalStageLog, DocumentItem, LoanApplication


def seed_data(db: Session) -> None:
    if db.scalar(select(LoanApplication.id).limit(1)) is not None:
        return

    now = datetime.now().replace(microsecond=0)
    submitted_at = now - timedelta(days=9)
    review_at = now - timedelta(days=2)
    approved_at = now - timedelta(days=45)

    active = LoanApplication(
        applicant_id="applicant-001",
        applicant_name="Maya Patel",
        applicant_email="maya.patel@example.com",
        assigned_officer="Daniel Kim",
        purpose="Home renovation",
        annual_income=84000,
        loan_amount=24000,
        annual_interest_rate=8.5,
        term_months=36,
        status="Under Review",
        created_at=now - timedelta(days=12),
        submitted_at=submitted_at,
        documents=[
            DocumentItem(
                name="ID Proof",
                category="ID Proof",
                status="Verified",
                required=True,
                uploaded_at=now - timedelta(days=8),
                reviewed_by="Daniel Kim",
            ),
            DocumentItem(
                name="Income Proof",
                category="Income Proof",
                status="Uploaded",
                required=True,
                uploaded_at=now - timedelta(days=7),
            ),
            DocumentItem(
                name="Address Proof",
                category="Address Proof",
                status="Required",
                required=True,
            ),
            DocumentItem(
                name="Bank Statement",
                category="Bank Statement",
                status="Required",
                required=True,
            ),
        ],
        stage_logs=[
            ApprovalStageLog(
                from_stage=None,
                to_stage="Draft",
                changed_by_role="Applicant",
                changed_by_name="Maya Patel",
                note="Application started",
                changed_at=now - timedelta(days=12),
            ),
            ApprovalStageLog(
                from_stage="Draft",
                to_stage="Submitted",
                changed_by_role="Applicant",
                changed_by_name="Maya Patel",
                note="Application submitted for review",
                changed_at=submitted_at,
            ),
            ApprovalStageLog(
                from_stage="Submitted",
                to_stage="Document Verification",
                changed_by_role="Loan Officer",
                changed_by_name="Daniel Kim",
                note="Initial document check started",
                changed_at=now - timedelta(days=6),
            ),
            ApprovalStageLog(
                from_stage="Document Verification",
                to_stage="Under Review",
                changed_by_role="Loan Officer",
                changed_by_name="Daniel Kim",
                note="Income documents received; final review in progress",
                changed_at=review_at,
            ),
        ],
    )

    approved = LoanApplication(
        applicant_id="applicant-002",
        applicant_name="Jordan Lee",
        applicant_email="jordan.lee@example.com",
        assigned_officer="Aisha Morgan",
        purpose="Debt consolidation",
        annual_income=102000,
        loan_amount=18000,
        annual_interest_rate=7.25,
        term_months=24,
        status="Approved",
        created_at=now - timedelta(days=52),
        submitted_at=now - timedelta(days=49),
        documents=[
            DocumentItem(
                name="ID Proof",
                category="ID Proof",
                status="Verified",
                required=True,
                uploaded_at=now - timedelta(days=48),
                reviewed_by="Aisha Morgan",
            ),
            DocumentItem(
                name="Income Proof",
                category="Income Proof",
                status="Verified",
                required=True,
                uploaded_at=now - timedelta(days=47),
                reviewed_by="Aisha Morgan",
            ),
            DocumentItem(
                name="Address Proof",
                category="Address Proof",
                status="Verified",
                required=True,
                uploaded_at=now - timedelta(days=47),
                reviewed_by="Aisha Morgan",
            ),
            DocumentItem(
                name="Bank Statement",
                category="Bank Statement",
                status="Verified",
                required=True,
                uploaded_at=now - timedelta(days=47),
                reviewed_by="Aisha Morgan",
            ),
        ],
        stage_logs=[
            ApprovalStageLog(
                from_stage=None,
                to_stage="Draft",
                changed_by_role="Applicant",
                changed_by_name="Jordan Lee",
                note="Application started",
                changed_at=now - timedelta(days=52),
            ),
            ApprovalStageLog(
                from_stage="Draft",
                to_stage="Submitted",
                changed_by_role="Applicant",
                changed_by_name="Jordan Lee",
                note="Application submitted for review",
                changed_at=now - timedelta(days=49),
            ),
            ApprovalStageLog(
                from_stage="Submitted",
                to_stage="Document Verification",
                changed_by_role="Loan Officer",
                changed_by_name="Aisha Morgan",
                note="Documents received and verified",
                changed_at=now - timedelta(days=46),
            ),
            ApprovalStageLog(
                from_stage="Document Verification",
                to_stage="Under Review",
                changed_by_role="Loan Officer",
                changed_by_name="Aisha Morgan",
                note="Eligibility review completed",
                changed_at=now - timedelta(days=43),
            ),
            ApprovalStageLog(
                from_stage="Under Review",
                to_stage="Approved",
                changed_by_role="Loan Officer",
                changed_by_name="Aisha Morgan",
                note="Approved; repayment schedule issued",
                changed_at=approved_at,
            ),
        ],
    )

    approved.installments = build_installments(approved, date.today().replace(day=1))
    db.add_all([active, approved])
    db.commit()
