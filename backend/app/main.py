from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.database import Base, SessionLocal, engine, get_db
from app.finance import build_installments
from app.models import ApprovalStageLog, DocumentItem, EmiInstallment, LoanApplication
from app.schemas import (
    ApprovalStageAction,
    DocumentReview,
    DocumentUpload,
    EmiInstallmentPayment,
    LoanApplicationCreate,
    LoanApplicationRead,
)
from app.seed import seed_data
from app.workflow import transition_target


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    if engine.dialect.name == "sqlite":
        with engine.begin() as connection:
            existing = {
                row[1] for row in connection.execute(text("PRAGMA table_info(document_items)"))
            }
            columns = {
                "file_title": "VARCHAR(200)",
                "file_reference": "VARCHAR(200)",
                "applicant_notes": "VARCHAR(300)",
                "review_remarks": "VARCHAR(300)",
            }
            for name, column_type in columns.items():
                if name not in existing:
                    connection.execute(
                        text(
                            f"ALTER TABLE document_items ADD COLUMN {name} {column_type}"
                        )
                    )
    with SessionLocal() as db:
        seed_data(db)
    yield


app = FastAPI(title="Loan Application Tracker API", version="0.1.0", lifespan=lifespan)


def application_query():
    return select(LoanApplication).options(
        selectinload(LoanApplication.documents),
        selectinload(LoanApplication.stage_logs),
        selectinload(LoanApplication.installments),
    )


def refresh_installment_statuses(
    application: LoanApplication, as_of: date | None = None
) -> bool:
    current_date = as_of or date.today()
    changed = False
    for installment in application.installments:
        if installment.status == "Paid":
            continue
        status = "Overdue" if installment.due_date < current_date else "Upcoming"
        if installment.status != status:
            installment.status = status
            changed = True
    return changed


@app.get("/health")
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status": "ok", "database": engine.dialect.name}


@app.get("/api/applications", response_model=list[LoanApplicationRead])
def list_applications(db: Session = Depends(get_db)):
    applications = db.scalars(
        application_query()
        .order_by(LoanApplication.id)
    ).all()
    changed = False
    for application in applications:
        changed = refresh_installment_statuses(application) or changed
    if changed:
        db.commit()
    return applications


@app.patch(
    "/api/applications/{application_id}/installments/{installment_id}/payment",
    response_model=LoanApplicationRead,
)
def update_installment_payment(
    application_id: int,
    installment_id: int,
    payload: EmiInstallmentPayment,
    db: Session = Depends(get_db),
):
    application = db.scalar(
        application_query().where(LoanApplication.id == application_id)
    )
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")

    installment = next(
        (item for item in application.installments if item.id == installment_id),
        None,
    )
    if installment is None:
        raise HTTPException(status_code=404, detail="Installment not found")

    installment.status = "Paid" if payload.paid else "Upcoming"
    refresh_installment_statuses(application)
    db.commit()
    return db.scalar(
        application_query().where(LoanApplication.id == application_id)
    )


@app.post("/api/applications", response_model=LoanApplicationRead, status_code=201)
def create_application(payload: LoanApplicationCreate, db: Session = Depends(get_db)):
    now = datetime.now().replace(microsecond=0)
    application = LoanApplication(
        applicant_id="applicant-001",
        applicant_name=payload.applicant_name,
        applicant_email=payload.applicant_email,
        assigned_officer="Daniel Kim",
        purpose=payload.purpose,
        annual_income=payload.annual_income,
        loan_amount=payload.loan_amount,
        annual_interest_rate=payload.annual_interest_rate,
        term_months=payload.term_months,
        status="Submitted",
        created_at=now,
        submitted_at=now,
        documents=[
            DocumentItem(name="ID Proof", category="ID Proof", status="Required"),
            DocumentItem(name="Income Proof", category="Income Proof", status="Required"),
            DocumentItem(name="Address Proof", category="Address Proof", status="Required"),
            DocumentItem(name="Bank Statement", category="Bank Statement", status="Required"),
        ],
        stage_logs=[
            ApprovalStageLog(
                from_stage=None,
                to_stage="Draft",
                changed_by_role="Applicant",
                changed_by_name=payload.applicant_name,
                note="Application started",
                changed_at=now - timedelta(seconds=1),
            ),
            ApprovalStageLog(
                from_stage="Draft",
                to_stage="Submitted",
                changed_by_role="Applicant",
                changed_by_name=payload.applicant_name,
                note="Application submitted",
                changed_at=now,
            ),
        ],
    )
    db.add(application)
    db.commit()
    return db.scalar(
        application_query().where(LoanApplication.id == application.id)
    )


@app.patch(
    "/api/applications/{application_id}/stage",
    response_model=LoanApplicationRead,
)
def update_application_stage(
    application_id: int,
    payload: ApprovalStageAction,
    db: Session = Depends(get_db),
):
    application = db.scalar(
        application_query().where(LoanApplication.id == application_id)
    )
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")

    try:
        target_stage = transition_target(application.status, payload.action)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    if target_stage == "Approved":
        missing = [
            document.name
            for document in application.documents
            if document.required and document.status not in ("Verified",)
        ]
        rejected = [
            document.name
            for document in application.documents
            if document.required and document.status == "Rejected"
        ]
        if missing:
            missing_text = ", ".join(missing)
            if rejected:
                raise HTTPException(
                    status_code=409,
                    detail=f"Cannot approve: required documents are missing or rejected: {missing_text}.",
                )
            raise HTTPException(
                status_code=409,
                detail=f"Cannot approve: required documents must be verified: {missing_text}.",
            )

    now = datetime.now().replace(microsecond=0)
    application.stage_logs.append(
        ApprovalStageLog(
            from_stage=application.status,
            to_stage=target_stage,
            changed_by_role="Loan Officer",
            changed_by_name=application.assigned_officer or "Loan Officer",
            note=payload.remark,
            changed_at=now,
        )
    )
    application.status = target_stage
    if target_stage == "Submitted" and application.submitted_at is None:
        application.submitted_at = now
    if target_stage == "Approved":
        application.installments = build_installments(
            application, date.today().replace(day=1)
        )

    db.commit()
    return db.scalar(
        application_query().where(LoanApplication.id == application_id)
    )


@app.patch(
    "/api/applications/{application_id}/documents/{document_id}/upload",
    response_model=LoanApplicationRead,
)
def upload_document(
    application_id: int,
    document_id: int,
    payload: DocumentUpload,
    db: Session = Depends(get_db),
):
    application = db.scalar(
        application_query().where(LoanApplication.id == application_id)
    )
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")

    document = next(
        (item for item in application.documents if item.id == document_id),
        None,
    )
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")

    document.file_title = payload.file_title
    document.file_reference = payload.file_reference
    document.applicant_notes = payload.notes
    document.status = "Uploaded"
    document.uploaded_at = datetime.now().replace(microsecond=0)
    document.reviewed_by = None
    document.review_remarks = None
    db.commit()
    return db.scalar(
        application_query().where(LoanApplication.id == application_id)
    )


@app.patch(
    "/api/applications/{application_id}/documents/{document_id}/review",
    response_model=LoanApplicationRead,
)
def review_document(
    application_id: int,
    document_id: int,
    payload: DocumentReview,
    db: Session = Depends(get_db),
):
    application = db.scalar(
        application_query().where(LoanApplication.id == application_id)
    )
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")

    document = next(
        (item for item in application.documents if item.id == document_id),
        None,
    )
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    if document.status == "Required":
        raise HTTPException(
            status_code=409,
            detail="The applicant must upload this document before it can be reviewed.",
        )

    document.status = payload.status
    document.reviewed_by = application.assigned_officer or "Loan Officer"
    document.review_remarks = payload.remarks or None
    db.commit()
    return db.scalar(
        application_query().where(LoanApplication.id == application_id)
    )
