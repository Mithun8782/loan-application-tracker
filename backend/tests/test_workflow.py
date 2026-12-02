import unittest

from app.workflow import transition_target


class TransitionTargetTests(unittest.TestCase):
    def test_advances_in_order_to_each_next_stage(self):
        self.assertEqual(transition_target("Draft", "advance"), "Submitted")
        self.assertEqual(
            transition_target("Submitted", "advance"), "Document Verification"
        )
        self.assertEqual(
            transition_target("Document Verification", "advance"), "Under Review"
        )
        self.assertEqual(transition_target("Under Review", "advance"), "Approved")

    def test_rejects_applications_during_review(self):
        for stage in ("Submitted", "Document Verification", "Under Review"):
            with self.subTest(stage=stage):
                self.assertEqual(transition_target(stage, "reject"), "Rejected")

    def test_terminal_stages_cannot_be_changed(self):
        for stage in ("Approved", "Rejected"):
            with self.subTest(stage=stage):
                with self.assertRaises(ValueError):
                    transition_target(stage, "advance")
                with self.assertRaises(ValueError):
                    transition_target(stage, "reject")

    def test_draft_cannot_be_rejected(self):
        with self.assertRaises(ValueError):
            transition_target("Draft", "reject")


if __name__ == "__main__":
    unittest.main()
