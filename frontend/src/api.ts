import type { LoanApplication, NewApplication } from "./types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(path, {
    ...init,
    headers,
  });
  const result: unknown = await response.json();

  if (!response.ok) {
    const detail =
      typeof result === "object" && result !== null && "detail" in result
        ? result.detail
        : undefined;
    const message = Array.isArray(detail)
      ? detail
          .map((entry: unknown) =>
            typeof entry === "object" && entry !== null && "msg" in entry
              ? String(entry.msg)
              : "",
          )
          .join("; ")
      : typeof detail === "string"
        ? detail
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return result as T;
}

export function getApplications(): Promise<LoanApplication[]> {
  return request<LoanApplication[]>("/api/applications");
}

export function createApplication(payload: NewApplication): Promise<LoanApplication> {
  return request<LoanApplication>("/api/applications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateStage(
  applicationId: number,
  action: "advance" | "reject",
  remark: string,
): Promise<LoanApplication> {
  return request<LoanApplication>(`/api/applications/${applicationId}/stage`, {
    method: "PATCH",
    body: JSON.stringify({ action, remark }),
  });
}

export function uploadDocument(
  applicationId: number,
  documentId: number,
  payload: { file_title: string; file_reference: string; notes: string },
): Promise<LoanApplication> {
  return request<LoanApplication>(
    `/api/applications/${applicationId}/documents/${documentId}/upload`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export function reviewDocument(
  applicationId: number,
  documentId: number,
  payload: { status: "Pending" | "Verified" | "Rejected"; remarks: string },
): Promise<LoanApplication> {
  return request<LoanApplication>(
    `/api/applications/${applicationId}/documents/${documentId}/review`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export function updateInstallmentPayment(
  applicationId: number,
  installmentId: number,
  paid: boolean,
): Promise<LoanApplication> {
  return request<LoanApplication>(
    `/api/applications/${applicationId}/installments/${installmentId}/payment`,
    {
      method: "PATCH",
      body: JSON.stringify({ paid }),
    },
  );
}
