import unittest
from datetime import date, timedelta

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.main import (
    create_application,
    list_applications,
    review_document,
    update_installment_payment,
    update_application_stage,
    upload_document,
)
from app.models import EmiInstallment
from app.schemas import (
    ApprovalStageAction,
    DocumentReview,
    DocumentUpload,
    EmiInstallmentPayment,
    LoanApplicationCreate,
    LoanApplicationRead,
)


class ApplicationWorkflowApiTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def create_payload(self):
        return LoanApplicationCreate(
            applicant_name="Maya Patel",
            applicant_email="maya.patel@example.com",
            purpose="Home renovation",
            annual_income=84000,
            loan_amount=24000,
            annual_interest_rate=8.5,
            term_months=36,
        )

    def test_create_and_approve_application_builds_emi_schedule(self):
        application = create_application(self.create_payload(), self.db)

        self.assertEqual(application.status, "Submitted")
        self.assertEqual(
            [entry.to_stage for entry in application.stage_logs],
            ["Draft", "Submitted"],
        )
        self.assertEqual(len(application.documents), 4)

        for document in application.documents:
            application = upload_document(
                application.id,
                document.id,
                DocumentUpload(
                    file_title=f"{document.name} copy",
                    file_reference="demo-reference",
                    notes="Demo upload",
                ),
                self.db,
            )
            application = review_document(
                application.id,
                document.id,
                DocumentReview(status="Verified", remarks="Document is valid"),
                self.db,
            )

        for expected_stage in ("Document Verification", "Under Review", "Approved"):
            application = update_application_stage(
                application.id,
                ApprovalStageAction(action="advance", remark="Review completed"),
                self.db,
            )
            self.assertEqual(application.status, expected_stage)

        response = LoanApplicationRead.model_validate(application)
        self.assertEqual(len(response.installments), 36)
        self.assertEqual(response.installments[-1].remaining_balance, 0)
        self.assertEqual(
            [entry.to_stage for entry in response.stage_logs],
            [
                "Draft",
                "Submitted",
                "Document Verification",
                "Under Review",
                "Approved",
            ],
        )

    def test_installment_payment_toggle_updates_paid_and_overdue_status(self):
        application = create_application(self.create_payload(), self.db)
        installment = EmiInstallment(
            application_id=application.id,
            installment_number=1,
            due_date=date.today() - timedelta(days=1),
            principal_amount=100,
            interest_amount=5,
            emi_amount=105,
            remaining_balance=23900,
            status="Upcoming",
        )
        self.db.add(installment)
        self.db.commit()
        installment_id = installment.id

        application = list_applications(self.db)[0]
        self.assertEqual(application.installments[0].status, "Overdue")

        application = update_installment_payment(
            application.id,
            installment_id,
            EmiInstallmentPayment(paid=True),
            self.db,
        )
        self.assertEqual(application.installments[0].status, "Paid")

        application = update_installment_payment(
            application.id,
            installment_id,
            EmiInstallmentPayment(paid=False),
            self.db,
        )
        self.assertEqual(application.installments[0].status, "Overdue")

    def test_rejection_requires_remark_and_is_terminal(self):
        application = create_application(self.create_payload(), self.db)
        application = update_application_stage(
            application.id,
            ApprovalStageAction(action="reject", remark="Income criteria not met"),
            self.db,
        )
        self.assertEqual(application.status, "Rejected")
        with self.assertRaises(ValidationError):
            ApprovalStageAction(action="reject", remark="  ")
        with self.assertRaises(HTTPException) as error:
            update_application_stage(
                application.id,
                ApprovalStageAction(action="advance", remark="Attempt to reopen"),
                self.db,
            )
        self.assertEqual(error.exception.status_code, 409)

    def test_approval_is_blocked_until_required_documents_are_verified(self):
        application = create_application(self.create_payload(), self.db)
        update_application_stage(
            application.id,
            ApprovalStageAction(action="advance", remark="Move to document review"),
            self.db,
        )
        update_application_stage(
            application.id,
            ApprovalStageAction(action="advance", remark="Move to final review"),
            self.db,
        )
        with self.assertRaises(HTTPException) as error:
            update_application_stage(
                application.id,
                ApprovalStageAction(action="advance", remark="Approve"),
                self.db,
            )
        self.assertEqual(error.exception.status_code, 409)
        self.assertIn("Cannot approve", error.exception.detail)

        document = application.documents[0]
        application = upload_document(
            application.id,
            document.id,
            DocumentUpload(file_title="Passport", file_reference="A123", notes=""),
            self.db,
        )
        application = review_document(
            application.id,
            document.id,
            DocumentReview(status="Rejected", remarks="Image is unreadable"),
            self.db,
        )
        self.assertEqual(application.documents[0].status, "Rejected")

    def test_new_application_rejects_invalid_values(self):
        with self.assertRaises(ValidationError):
            LoanApplicationCreate(
                applicant_name="",
                applicant_email="not-an-email",
                purpose="Hi",
                annual_income=0,
                loan_amount=-1,
                annual_interest_rate=101,
                term_months=2,
            )


if __name__ == "__main__":
    unittest.main()
