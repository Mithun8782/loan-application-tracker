from datetime import date, datetime

from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class LoanApplication(Base):
    __tablename__ = "loan_applications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    applicant_id: Mapped[str] = mapped_column(String(50), index=True)
    applicant_name: Mapped[str] = mapped_column(String(120))
    applicant_email: Mapped[str] = mapped_column(String(160))
    assigned_officer: Mapped[str | None] = mapped_column(String(120), nullable=True)
    purpose: Mapped[str] = mapped_column(String(200))
    annual_income: Mapped[float] = mapped_column(Float)
    loan_amount: Mapped[float] = mapped_column(Float)
    annual_interest_rate: Mapped[float] = mapped_column(Float)
    term_months: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(40), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    documents: Mapped[list["DocumentItem"]] = relationship(
        back_populates="application", cascade="all, delete-orphan"
    )
    stage_logs: Mapped[list["ApprovalStageLog"]] = relationship(
        back_populates="application",
        cascade="all, delete-orphan",
        order_by=lambda: (ApprovalStageLog.changed_at, ApprovalStageLog.id),
    )
    installments: Mapped[list["EmiInstallment"]] = relationship(
        back_populates="application",
        cascade="all, delete-orphan",
        order_by="EmiInstallment.installment_number",
    )


class DocumentItem(Base):
    __tablename__ = "document_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("loan_applications.id"))
    name: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(60))
    status: Mapped[str] = mapped_column(String(30))
    required: Mapped[bool] = mapped_column(default=True)
    uploaded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    file_title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    file_reference: Mapped[str | None] = mapped_column(String(200), nullable=True)
    applicant_notes: Mapped[str | None] = mapped_column(String(300), nullable=True)
    review_remarks: Mapped[str | None] = mapped_column(String(300), nullable=True)

    application: Mapped[LoanApplication] = relationship(back_populates="documents")


class ApprovalStageLog(Base):
    __tablename__ = "approval_stage_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("loan_applications.id"))
    from_stage: Mapped[str | None] = mapped_column(String(40), nullable=True)
    to_stage: Mapped[str] = mapped_column(String(40))
    changed_by_role: Mapped[str] = mapped_column(String(30))
    changed_by_name: Mapped[str] = mapped_column(String(120))
    note: Mapped[str] = mapped_column(String(300))
    changed_at: Mapped[datetime] = mapped_column(DateTime)

    application: Mapped[LoanApplication] = relationship(back_populates="stage_logs")


class EmiInstallment(Base):
    __tablename__ = "emi_installments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("loan_applications.id"))
    installment_number: Mapped[int] = mapped_column(Integer)
    due_date: Mapped[date] = mapped_column(Date)
    principal_amount: Mapped[float] = mapped_column(Float)
    interest_amount: Mapped[float] = mapped_column(Float)
    emi_amount: Mapped[float] = mapped_column(Float)
    remaining_balance: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(20), default="Upcoming")

    application: Mapped[LoanApplication] = relationship(back_populates="installments")
