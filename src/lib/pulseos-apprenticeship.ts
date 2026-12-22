import catalog from './pulseos-apprenticeship-catalog.json';
export const apprenticeshipRequirements = catalog;
export interface ApprenticeshipRecord {
  id: string;
  program_id: string;
  enrollment_id: string | null;
  requirement_key: string;
  fields: Record<string, string>;
  status: 'recorded' | 'verified' | 'not_applicable';
  notes: string;
  document_key: string | null;
  supersedes: string | null;
  recorded_by: string;
  recorded_at: string;
}
export const currentRecords = (records: ApprenticeshipRecord[]) => {
  const replaced = new Set(records.map(record => record.supersedes).filter(Boolean));
  return records.filter(record => !replaced.has(record.id));
};
export function noticeState(record: ApprenticeshipRecord, today = new Date().toISOString().slice(0, 10)) {
  const event = record.fields['Event date'];
  if (!event || !/^\d{4}-\d{2}-\d{2}$/.test(event)) return null;
  const date = new Date(`${event}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== event) return null;
  date.setUTCDate(date.getUTCDate() + 45);
  const due = date.toISOString().slice(0, 10);
  const sent = record.fields['Notified on (leave blank until sent)'];
  return { due, label: sent ? (sent > due ? 'Sent late' : 'Sent') : today > due ? 'OVERDUE — not sent' : 'Open — not sent' };
}
export function missingReadiness(records: ApprenticeshipRecord[], programId: string, enrollmentId: string) {
  const current = currentRecords(records);
  return catalog.filter(requirement => requirement.gate && !current.some(record =>
    record.program_id === programId && record.enrollment_id === (requirement.scope === 'program' ? null : enrollmentId)
    && record.requirement_key === requirement.key && (record.status === 'verified' || (requirement.optional && record.status === 'not_applicable'))));
}
