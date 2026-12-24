'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useState, useTransition } from 'react';
import { ArrowUpOnSquareIcon, CheckBadgeIcon, PaperClipIcon, PencilSquareIcon } from '@heroicons/react/24/outline';
import type { MonitoringReport } from '@/lib/domain/types';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm';
import { FileDropzone } from '@/components/ui/file-dropzone';
import { FormMessage } from '@/components/ui/form-message';
import { InputField } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { TextareaField } from '@/components/ui/textarea';
import type { ActionState } from '@/lib/server/actions';
import { amendReportAction, publishReportAction, updateDraftReportAction, verifyReportAction } from '../../actions';

const humanize = (m?: string) => (m && /Too small|>=1 characters/.test(m) ? 'Required.' : m && /NaN|expected number/.test(m) ? 'Enter a number.' : m);

function useActionModal(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});
  const [seen, setSeen] = useState<ActionState>(state);
  const fresh = state !== seen;
  const visible = open && !(fresh && state.ok === true);
  const errors = pending || !fresh ? undefined : state.fieldErrors;
  const values = fresh && state.ok === false ? state.values : undefined;
  const message = !pending && fresh && state.ok === false && !errors ? state.message : undefined;
  const show = () => {
    setSeen(state);
    setOpen(true);
  };
  const hide = () => {
    setSeen(state);
    setOpen(false);
  };
  return { visible, show, hide, formAction, pending, errors, values, message };
}

const btn = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold shadow-xs disabled:cursor-not-allowed disabled:opacity-60';
const secondary = `${btn} border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50`;
const primary = `${btn} border border-brand-600 bg-brand-600 text-white hover:bg-brand-700`;

/**
 * Report lifecycle controls for one row. Draft: edit, attach evidence,
 * verify. Verified: attach evidence, publish. Published: amend (new version,
 * audited with a note). Verify and publish are confirmed; publishing says
 * that the procurement rule re-runs and can raise alerts.
 */
export function ReportRowActions({ report, transactionId, volumeUnit, uploadsEnabled }: { report: MonitoringReport; transactionId: string; volumeUnit: string; uploadsEnabled: boolean }) {
  const edit = useActionModal(updateDraftReportAction);
  const amend = useActionModal(amendReportAction);
  const [verifyState, verifyAction, verifyPending] = useActionState<ActionState, FormData>(verifyReportAction, {});
  const [publishState, publishAction, publishPending] = useActionState<ActionState, FormData>(publishReportAction, {});
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, startUpload] = useTransition();
  const router = useRouter();
  const e = (m: ReturnType<typeof useActionModal>, f: string) => humanize(m.errors?.[f]);

  const upload = () =>
    startUpload(async () => {
      setUploadError(null);
      if (!file) {
        setUploadError('Choose a file to upload.');
        return;
      }
      const body = new FormData();
      body.set('reportId', report.id);
      body.set('file', file);
      const res = await fetch(`/prudent/transactions/${transactionId}/evidence`, { method: 'POST', body });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setUploadError(json.message ?? 'The file could not be attached.');
        return;
      }
      setFile(null);
      setEvidenceOpen(false);
      router.refresh();
    });

  const feedback = [verifyState, publishState].find((s) => s.message && s.ok !== undefined);

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2 whitespace-nowrap">
        {report.status === 'draft' ? (
          <button type="button" onClick={edit.show} className={secondary}>
            <PencilSquareIcon className="h-4 w-4" aria-hidden />
            Edit
          </button>
        ) : null}
        {report.status !== 'published' ? (
          <button type="button" onClick={() => setEvidenceOpen(true)} className={secondary} disabled={!uploadsEnabled} title={uploadsEnabled ? undefined : 'File storage is not configured'}>
            <PaperClipIcon className="h-4 w-4" aria-hidden />
            Evidence
          </button>
        ) : null}
        {report.status === 'draft' ? (
          <ConfirmButton
            action={verifyAction}
            fields={{ reportId: report.id, transactionId }}
            title="Verify this report?"
            description={`You confirm the findings in "${report.title}" were checked. Verified reports can be published; they can no longer be edited.`}
            confirmLabel="Verify"
            tone="brand"
            icon={CheckBadgeIcon}
            className={primary}
          >
            {verifyPending ? 'Verifying…' : 'Verify'}
          </ConfirmButton>
        ) : null}
        {report.status === 'verified' ? (
          <ConfirmButton
            action={publishAction}
            fields={{ reportId: report.id, transactionId }}
            title="Publish this report?"
            description={`"${report.title}" becomes visible to the investor and the investee, the procurement shortfall rule is re-evaluated with its verified volume, and any resulting alert is raised immediately.`}
            confirmLabel="Publish"
            tone="brand"
            icon={ArrowUpOnSquareIcon}
            className={primary}
          >
            {publishPending ? 'Publishing…' : 'Publish'}
          </ConfirmButton>
        ) : null}
        {report.status === 'published' ? (
          <button type="button" onClick={amend.show} className={secondary}>
            <PencilSquareIcon className="h-4 w-4" aria-hidden />
            Amend
          </button>
        ) : null}
      </div>
      {feedback?.message ? (
        <p role={feedback.ok ? 'status' : 'alert'} className={`text-xs ${feedback.ok ? 'text-emerald-700' : 'text-error-600'}`}>
          {feedback.message}
        </p>
      ) : null}

      <Modal
        open={edit.visible}
        onClose={edit.hide}
        width={560}
        icon={PencilSquareIcon}
        title="Edit draft"
        description="Drafts stay private to Prudent until verified and published."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={edit.hide} disabled={edit.pending}>
              Cancel
            </Button>
            <Button type="submit" form={`edit-${report.id}`} disabled={edit.pending} aria-busy={edit.pending}>
              {edit.pending ? 'Saving…' : 'Save draft'}
            </Button>
          </>
        }
      >
        <form id={`edit-${report.id}`} action={edit.formAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="reportId" value={report.id} />
          <input type="hidden" name="transactionId" value={transactionId} />
          <InputField id={`edit-${report.id}-title`} name="title" label="Title" defaultValue={edit.values?.title ?? report.title} error={e(edit, 'title')} required />
          <TextareaField id={`edit-${report.id}-narrative`} name="narrative" label="Narrative" defaultValue={edit.values?.narrative ?? report.narrative} error={e(edit, 'narrative')} rows={6} required />
          <InputField
            id={`edit-${report.id}-volume`}
            name="verifiedActualVolume"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            label={`Verified volume (${volumeUnit})`}
            defaultValue={edit.values?.verifiedActualVolume ?? (report.verifiedActualVolume === null ? '' : String(report.verifiedActualVolume))}
            error={e(edit, 'verifiedActualVolume')}
          />
          {edit.message ? <FormMessage message={edit.message} /> : null}
        </form>
      </Modal>

      <Modal
        open={amend.visible}
        onClose={amend.hide}
        width={560}
        icon={PencilSquareIcon}
        title="Amend published report"
        description={`Creates version ${report.version + 1} of "${report.title}". The previous text stays in the history and the reason is recorded in the audit log.`}
        actions={
          <>
            <Button type="button" variant="secondary" onClick={amend.hide} disabled={amend.pending}>
              Cancel
            </Button>
            <Button type="submit" form={`amend-${report.id}`} disabled={amend.pending} aria-busy={amend.pending}>
              {amend.pending ? 'Saving…' : 'Publish amendment'}
            </Button>
          </>
        }
      >
        <form id={`amend-${report.id}`} action={amend.formAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="reportId" value={report.id} />
          <input type="hidden" name="transactionId" value={transactionId} />
          <TextareaField id={`amend-${report.id}-narrative`} name="narrative" label="Corrected narrative" defaultValue={amend.values?.narrative ?? report.narrative} error={e(amend, 'narrative')} rows={6} required />
          <InputField id={`amend-${report.id}-note`} name="note" label="Reason for the amendment" placeholder="e.g. Corrected the warehouse location after the investee's clarification." defaultValue={amend.values?.note ?? ''} error={e(amend, 'note')} required />
          {amend.message ? <FormMessage message={amend.message} /> : null}
        </form>
      </Modal>

      <Modal
        open={evidenceOpen}
        onClose={() => setEvidenceOpen(false)}
        icon={PaperClipIcon}
        title="Attach evidence"
        description={`A photo or document supporting "${report.title}". Investors can open it once the report is published.`}
        actions={
          <>
            <Button type="button" variant="secondary" onClick={() => setEvidenceOpen(false)} disabled={uploading}>
              Cancel
            </Button>
            <Button type="button" onClick={upload} disabled={uploading || !file} aria-busy={uploading}>
              {uploading ? 'Uploading…' : 'Attach'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <FileDropzone name="file" accept="image/jpeg,image/png,image/webp,application/pdf" hint="JPEG, PNG, WebP or PDF, up to 10 MB." onFile={setFile} disabled={uploading} />
          {uploadError ? <FormMessage message={uploadError} /> : null}
        </div>
      </Modal>
    </div>
  );
}
