from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class DocumentItemRead(ORMModel):
    id: int
    name: str
    category: str
    status: str
    required: bool
    uploaded_at: datetime | None
    reviewed_by: str | None
    file_title: str | None
    file_reference: str | None
    applicant_notes: str | None
    review_remarks: str | None


class DocumentUpload(BaseModel):
    file_title: str = Field(min_length=2, max_length=200)
    file_reference: str = Field(max_length=200)
    notes: str = Field(default="", max_length=300)

    @field_validator("file_title", "file_reference", "notes")
    @classmethod
    def strip_optional_text(cls, value: str) -> str:
        return value.strip()


class DocumentReview(BaseModel):
    status: Literal["Pending", "Verified", "Rejected"]
    remarks: str = Field(default="", max_length=300)


class ApprovalStageLogRead(ORMModel):
    id: int
    from_stage: str | None
    to_stage: str
    changed_by_role: str
    changed_by_name: str
    note: str
    changed_at: datetime


class EmiInstallmentRead(ORMModel):
    id: int
    installment_number: int
    due_date: date
    principal_amount: float
    interest_amount: float
    emi_amount: float
    remaining_balance: float
    status: Literal["Upcoming", "Paid", "Overdue"]


class EmiInstallmentPayment(BaseModel):
    paid: bool


class LoanApplicationRead(ORMModel):
    id: int
    applicant_id: str
    applicant_name: str
    applicant_email: str
    assigned_officer: str | None
    purpose: str
    annual_income: float
    loan_amount: float
    annual_interest_rate: float
    term_months: int
    status: str
    created_at: datetime
    submitted_at: datetime | None
    documents: list[DocumentItemRead]
    stage_logs: list[ApprovalStageLogRead]
    installments: list[EmiInstallmentRead]


class LoanApplicationCreate(BaseModel):
    applicant_name: str = Field(min_length=2, max_length=120)
    applicant_email: str = Field(min_length=5, max_length=160)
    purpose: str = Field(min_length=3, max_length=200)
    annual_income: float = Field(gt=0, allow_inf_nan=False)
    loan_amount: float = Field(gt=0, allow_inf_nan=False)
    annual_interest_rate: float = Field(ge=0, le=100, allow_inf_nan=False)
    term_months: int = Field(ge=6, le=360)

    @field_validator("applicant_name", "applicant_email", "purpose")
    @classmethod
    def strip_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

    @field_validator("applicant_email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        local_part, separator, domain = value.partition("@")
        if not separator or not local_part or "." not in domain or domain.startswith("."):
            raise ValueError("Enter a valid email address")
        return value


class ApprovalStageAction(BaseModel):
    action: Literal["advance", "reject"]
    remark: str = Field(min_length=3, max_length=300)

    @field_validator("remark")
    @classmethod
    def validate_remark(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Remark must contain at least 3 non-space characters")
        return value
