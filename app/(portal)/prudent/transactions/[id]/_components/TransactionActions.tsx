'use client';

import { useActionState, useRef, useState } from 'react';
import { PlusIcon } from '@heroicons/react/20/solid';
import { BanknotesIcon, DocumentPlusIcon, FlagIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { FormMessage } from '@/components/ui/form-message';
import { InputField } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { SelectField, type SelectOption } from '@/components/ui/select';
import { TextareaField } from '@/components/ui/textarea';
import type { ActionState } from '@/lib/server/actions';
import { addMilestoneAction, assignInvestorAction, createDraftReportAction, recordRepaymentAction } from '../../actions';

const humanize = (m?: string) => (m && /Too small|>=1 characters/.test(m) ? 'Required.' : m && /YYYY-MM-DD|Not a real date/.test(m) ? 'Enter a date.' : m && /NaN|expected number/.test(m) ? 'Enter a number.' : m);

/**
 * A modal around a server action that can be used again and again: results
 * seen before the modal was (re)opened are stale, a fresh success closes it,
 * a fresh failure keeps it open with the errors.
 */
function useActionModal(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});
  const [seen, setSeen] = useState<ActionState>(state);
  const fresh = state !== seen;
  const succeeded = fresh && state.ok === true;
  const visible = open && !succeeded;
  const errors = pending || !fresh ? undefined : state.fieldErrors;
  const values = fresh && state.ok === false ? state.values : undefined;
  const message = !pending && fresh && state.ok === false && !errors ? state.message : undefined;
  const issues = !pending && fresh && state.ok === false && !errors ? state.issues : undefined;
  const show = () => {
    setSeen(state);
    setOpen(true);
  };
  const hide = () => {
    setSeen(state);
    setOpen(false);
  };
  return { visible, show, hide, formAction, pending, errors, values, message, issues, lastSuccess: succeeded ? state.message : undefined };
}

export function TransactionActions({
  transactionId,
  investors,
  currentInvestorId,
  volumeUnit,
  expectedVolume,
}: {
  transactionId: string;
  investors: SelectOption[];
  currentInvestorId: string;
  volumeUnit: string;
  expectedVolume: number;
}) {
  const repayment = useActionModal(recordRepaymentAction);
  const milestone = useActionModal(addMilestoneAction);
  const report = useActionModal(createDraftReportAction);
  const reassign = useActionModal(assignInvestorAction);
  const formRef = useRef<HTMLFormElement>(null);
  const e = (m: ReturnType<typeof useActionModal>, f: string) => humanize(m.errors?.[f]);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="secondary" size="md" onClick={reassign.show}>
        <UserGroupIcon className="h-5 w-5 text-neutral-700" aria-hidden />
        Reassign investor
      </Button>
      <Button type="button" variant="secondary" size="md" onClick={milestone.show}>
        <FlagIcon className="h-5 w-5 text-neutral-700" aria-hidden />
        Add milestone
      </Button>
      <Button type="button" variant="secondary" size="md" onClick={repayment.show}>
        <BanknotesIcon className="h-5 w-5 text-neutral-700" aria-hidden />
        Record repayment
      </Button>
      <Button type="button" size="md" onClick={report.show}>
        <PlusIcon className="h-5 w-5" aria-hidden />
        Draft report
      </Button>

      <Modal
        open={repayment.visible}
        onClose={repayment.hide}
        icon={BanknotesIcon}
        title="Record repayment"
        description="Principal the investee has repaid. Outstanding exposure and the investor's view update immediately."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={repayment.hide} disabled={repayment.pending}>
              Cancel
            </Button>
            <Button type="submit" form="repayment-form" disabled={repayment.pending} aria-busy={repayment.pending}>
              {repayment.pending ? 'Saving…' : 'Record'}
            </Button>
          </>
        }
      >
        <form id="repayment-form" action={repayment.formAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="transactionId" value={transactionId} />
          <InputField id="amountNaira" name="amountNaira" type="number" inputMode="decimal" min={0} step="any" label="Amount (₦)" icon={BanknotesIcon} placeholder="10,000,000" defaultValue={repayment.values?.amountNaira ?? ''} error={e(repayment, 'amountNaira') ?? humanize(repayment.errors?.amountKobo)} required />
          <DateField id="paidOn" name="paidOn" label="Paid on" defaultValue={repayment.values?.paidOn ?? ''} error={e(repayment, 'paidOn') ?? humanize(repayment.errors?.paidAt)} required />
          {repayment.message ? <FormMessage message={repayment.message} issues={repayment.issues} /> : null}
        </form>
      </Modal>

      <Modal
        open={milestone.visible}
        onClose={milestone.hide}
        icon={FlagIcon}
        title="Add milestone"
        description="A dated step in the transaction plan. The scheduled risk check raises an alert when a milestone is overdue."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={milestone.hide} disabled={milestone.pending}>
              Cancel
            </Button>
            <Button type="submit" form="milestone-form" disabled={milestone.pending} aria-busy={milestone.pending}>
              {milestone.pending ? 'Saving…' : 'Add milestone'}
            </Button>
          </>
        }
      >
        <form id="milestone-form" action={milestone.formAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="transactionId" value={transactionId} />
          <InputField id="milestone-title" name="title" label="Title" placeholder="e.g. Procurement complete" defaultValue={milestone.values?.title ?? ''} error={e(milestone, 'title')} required />
          <DateField id="milestone-due" name="dueDate" label="Due date" defaultValue={milestone.values?.dueDate ?? ''} error={e(milestone, 'dueDate')} required />
          {milestone.message ? <FormMessage message={milestone.message} issues={milestone.issues} /> : null}
        </form>
      </Modal>

      <Modal
        open={report.visible}
        onClose={report.hide}
        width={560}
        icon={DocumentPlusIcon}
        title="Draft monitoring report"
        description="Drafts are private to Prudent. Verify, then publish to share it with the investor and investee; publishing re-runs the procurement rule."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={report.hide} disabled={report.pending}>
              Cancel
            </Button>
            <Button type="submit" form="report-form" disabled={report.pending} aria-busy={report.pending}>
              {report.pending ? 'Saving…' : 'Save draft'}
            </Button>
          </>
        }
      >
        <form ref={formRef} id="report-form" action={report.formAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="transactionId" value={transactionId} />
          <InputField id="report-title" name="title" label="Title" placeholder="e.g. Field visit 3: Kano warehouse" defaultValue={report.values?.title ?? ''} error={e(report, 'title')} required />
          <TextareaField id="report-narrative" name="narrative" label="Narrative" placeholder="What was observed, who was met, what was counted." defaultValue={report.values?.narrative ?? ''} error={e(report, 'narrative')} rows={6} required />
          <InputField
            id="report-volume"
            name="verifiedActualVolume"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            label={`Verified volume (${volumeUnit})`}
            hint={`Leave blank if nothing was counted this visit. Expected ${expectedVolume.toLocaleString('en-US')} ${volumeUnit}.`}
            defaultValue={report.values?.verifiedActualVolume ?? ''}
            error={e(report, 'verifiedActualVolume')}
          />
          {report.message ? <FormMessage message={report.message} issues={report.issues} /> : null}
        </form>
      </Modal>

      <Modal
        open={reassign.visible}
        onClose={reassign.hide}
        icon={UserGroupIcon}
        title="Reassign investor"
        description="Moves access to this transaction to another investor. The previous investor stops seeing it immediately; the change is audited."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={reassign.hide} disabled={reassign.pending}>
              Cancel
            </Button>
            <Button type="submit" form="reassign-form" disabled={reassign.pending} aria-busy={reassign.pending}>
              {reassign.pending ? 'Saving…' : 'Reassign'}
            </Button>
          </>
        }
      >
        <form id="reassign-form" action={reassign.formAction} noValidate className="flex flex-col gap-3">
          <input type="hidden" name="transactionId" value={transactionId} />
          <SelectField id="reassign-investor" name="investorId" label="Investor" options={investors} defaultValue={currentInvestorId} error={e(reassign, 'investorId')} required />
          {reassign.message ? <FormMessage message={reassign.message} issues={reassign.issues} /> : null}
        </form>
      </Modal>
    </div>
  );
}
