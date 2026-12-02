APPROVAL_STAGES = (
    "Draft",
    "Submitted",
    "Document Verification",
    "Under Review",
    "Approved",
    "Rejected",
)

NEXT_STAGE = {
    "Draft": "Submitted",
    "Submitted": "Document Verification",
    "Document Verification": "Under Review",
    "Under Review": "Approved",
}

REJECTABLE_STAGES = {"Submitted", "Document Verification", "Under Review"}


def transition_target(current_stage: str, action: str) -> str:
    if action == "advance":
        target = NEXT_STAGE.get(current_stage)
        if target is not None:
            return target
    elif action == "reject" and current_stage in REJECTABLE_STAGES:
        return "Rejected"

    raise ValueError(f"Cannot {action} an application in the {current_stage} stage")
