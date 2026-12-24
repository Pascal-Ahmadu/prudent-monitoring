'use client';

import { useActionState, useState } from 'react';
import { PlusIcon } from '@heroicons/react/20/solid';
import { BanknotesIcon, BuildingOffice2Icon, CalendarIcon, DocumentPlusIcon, ScaleIcon, TagIcon } from '@heroicons/react/24/outline';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { InputField } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { SelectField, type SelectOption } from '@/components/ui/select';
import type { ActionState } from '@/lib/server/actions';
import { COMMODITY_LABEL } from '@/lib/utils/format';
import { createTransactionAction } from '../actions';

/** Form field name → schema field name, so server-side issues land on the right input. */
const ERROR_KEY: Record<string, string> = {
  capitalDeployedNaira: 'capitalDeployedKobo',
  procurementPriceNaira: 'procurementPricePerUnitKobo',
  projectedSellingPriceNaira: 'projectedSellingPricePerUnitKobo',
  deviationThresholdPct: 'deviationThreshold',
};

/** Schema messages are precise but terse; say them the way a form should. */
function humanize(message: string | undefined): string | undefined {
  if (!message) return undefined;
  if (/expected string to have >=1/i.test(message)) return 'Required.';
  if (/Invalid option/i.test(message)) return 'Choose one of the options.';
  if (/YYYY-MM-DD|Not a real date/i.test(message)) return 'Enter a date.';
  if (/received NaN|expected number/i.test(message)) return 'Enter a number.';
  if (/must not be before/i.test(message)) return 'End date must not be before the start date.';
  return message;
}

const COMMODITY_OPTIONS: SelectOption[] = Object.entries(COMMODITY_LABEL).map(([value, label]) => ({ value, label }));

/**
 * "Add transaction" button that opens the spec modal with the new-transaction
 * form. Submits through the Prudent server action; on success the action
 * redirects to the list, which closes the modal by navigation. Validation
 * errors come back as field messages and the typed values survive.
 */
export function AddTransactionModal({ investees, investors, size = 'md' }: { investees: SelectOption[]; investors: SelectOption[]; size?: 'md' | 'lg' }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(createTransactionAction, {});
  const errors = pending ? undefined : state.fieldErrors;
  const errorFor = (name: string) => humanize(errors?.[name] ?? errors?.[ERROR_KEY[name] ?? '']);
  // Root-level issues that merely repeat a field already marked are noise.
  const issues = pending ? undefined : state.issues?.filter((i) => !errors?.[i.split(': ')[0]]);
  const value = (name: string, fallback = '') => state.values?.[name] ?? fallback;
  const formId = 'add-transaction-form';

  return (
    <>
      <Button type="button" size={size} onClick={() => setOpen(true)}>
        <PlusIcon className="h-5 w-5" aria-hidden />
        Add transaction
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        icon={DocumentPlusIcon}
        title="Add transaction"
        description="Set up a new monitored transaction. Metrics, alerts and the investor's view start as soon as it is saved."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" form={formId} disabled={pending} aria-busy={pending}>
              {pending ? 'Saving…' : 'Add transaction'}
            </Button>
          </>
        }
      >
        <form id={formId} action={formAction} noValidate className="flex flex-col gap-3">
          <SelectField id="investeeId" name="investeeId" label="Investee" options={investees} placeholder="Choose an investee" defaultValue={value('investeeId')} error={errorFor('investeeId')} required />
          <SelectField id="investorId" name="investorId" label="Investor" options={investors} placeholder="Choose an investor" defaultValue={value('investorId')} error={errorFor('investorId')} required />
          <SelectField id="commodity" name="commodity" label="Commodity" options={COMMODITY_OPTIONS} placeholder="Choose a commodity" defaultValue={value('commodity')} error={errorFor('commodity')} required />
          <InputField id="sector" name="sector" label="Sector" icon={BuildingOffice2Icon} placeholder="e.g. Agriculture" defaultValue={value('sector')} error={errorFor('sector')} required />
          <div className="grid grid-cols-2 gap-3">
            <InputField id="startDate" name="startDate" type="date" label="Start date" icon={CalendarIcon} defaultValue={value('startDate')} error={errorFor('startDate')} required />
            <InputField id="endDate" name="endDate" type="date" label="End date" icon={CalendarIcon} defaultValue={value('endDate')} error={errorFor('endDate')} required />
          </div>
          <InputField
            id="capitalDeployedNaira"
            name="capitalDeployedNaira"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            label="Capital deployed (₦)"
            icon={BanknotesIcon}
            placeholder="100,000,000"
            defaultValue={value('capitalDeployedNaira')}
            error={errorFor('capitalDeployedNaira')}
            required
          />
          <div className="grid grid-cols-[1fr_96px] gap-3">
            <InputField
              id="expectedVolume"
              name="expectedVolume"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              label="Expected volume"
              icon={ScaleIcon}
              placeholder="100"
              defaultValue={value('expectedVolume')}
              error={errorFor('expectedVolume')}
              required
            />
            <InputField id="volumeUnit" name="volumeUnit" label="Unit" placeholder="MT" defaultValue={value('volumeUnit', 'MT')} error={errorFor('volumeUnit')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <InputField
              id="procurementPriceNaira"
              name="procurementPriceNaira"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              label="Procurement price / unit (₦)"
              icon={TagIcon}
              defaultValue={value('procurementPriceNaira')}
              error={errorFor('procurementPriceNaira')}
              required
            />
            <InputField
              id="projectedSellingPriceNaira"
              name="projectedSellingPriceNaira"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              label="Projected selling price / unit (₦)"
              icon={TagIcon}
              defaultValue={value('projectedSellingPriceNaira')}
              error={errorFor('projectedSellingPriceNaira')}
              required
            />
          </div>
          <InputField
            id="deviationThresholdPct"
            name="deviationThresholdPct"
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step="any"
            label="Shortfall alert threshold (%)"
            hint="A procurement shortfall above this raises a risk alert when a report is published. Defaults to 10%."
            defaultValue={value('deviationThresholdPct')}
            error={errorFor('deviationThresholdPct')}
          />
          {!pending ? <FormMessage message={state.ok === false ? state.message : undefined} issues={issues} /> : null}
        </form>
      </Modal>
    </>
  );
}
