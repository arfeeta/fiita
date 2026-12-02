import type {
  AssessmentLog,
  AssessmentScores,
  MemberProfile,
  SheetsStatus,
  StatsOverview,
} from '../types/assessment';

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let errorMessage = `เกิดข้อผิดพลาด (${res.status})`;
    if (contentType.includes('application/json')) {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) {
        errorMessage = errBody.error;
      }
    }
    throw new Error(errorMessage);
  }

  return (await res.json()) as T;
}

export async function registerMember(payload: {
  Email: string;
  Prefix: string;
  first_name: string;
  last_name: string;
  birth_date: string;
}): Promise<{ token: string; member: MemberProfile; syncedToSheets: boolean }> {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginMember(payload: {
  Email: string;
  birth_date: string;
}): Promise<{ token: string; member: MemberProfile }> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function logoutMember(): Promise<void> {
  try {
    if (inMemoryAuthToken) {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    }
  } finally {
    inMemoryAuthToken = null;
  }
}

export async function submitAssessment(
  scores: AssessmentScores
): Promise<{ assessment: AssessmentLog }> {
  return apiRequest('/api/assessments', {
    method: 'POST',
    body: JSON.stringify(scores),
  });
}

export async function fetchMyAssessments(
  emailFilter?: string
): Promise<{ assessments: AssessmentLog[] }> {
  const query = emailFilter ? `?email=${encodeURIComponent(emailFilter)}` : '';
  return apiRequest(`/api/assessments/my${query}`);
}

export async function fetchStatsOverview(): Promise<{ stats: StatsOverview }> {
  return apiRequest('/api/stats');
}

export async function fetchSheetsStatus(): Promise<{ status: SheetsStatus }> {
  return apiRequest('/api/sheets/config');
}

export async function saveSheetsWebhook(
  webhookUrl: string | null
): Promise<{ status: SheetsStatus; message?: string }> {
  return apiRequest('/api/sheets/config', {
    method: 'POST',
    body: JSON.stringify({ webhookUrl }),
  });
}

export async function syncAllToSheets(): Promise<{ status: SheetsStatus; message: string }> {
  return apiRequest('/api/sheets/sync-all', {
    method: 'POST',
  });
}

export async function downloadAssessmentCsv(): Promise<void> {
  if (!inMemoryAuthToken) {
    throw new Error('กรุณาเข้าสู่ระบบก่อนดาวน์โหลดไฟล์');
  }
  const res = await fetch('/api/export/csv', {
    headers: {
      Authorization: `Bearer ${inMemoryAuthToken}`,
    },
  });
  if (!res.ok) {
    throw new Error('ไม่สามารถดาวน์โหลดไฟล์ CSV ได้');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = 'mindcare_9q_assessment_log.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
