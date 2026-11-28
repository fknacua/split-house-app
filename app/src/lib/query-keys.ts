/**
 * Central query keys. Mutations invalidate by these keys, so build every key
 * here and never inline one.
 *
 * Mutation pattern: call `queryClient.invalidateQueries` in `onSuccess` and
 * return its promise, so the mutation (and a sheet's "saving" state) stays
 * pending until the refetch finishes.
 */
export const queryKeys = {
  me: ['me'] as const,
  /** The notifications the phone schedules (`GET /api/notifications/plan`), fetched fresh on every rebuild. */
  notificationPlan: ['notification-plan'] as const,
  bootstrap: ['bootstrap'] as const,
  /** Welcome (`GET /api/setup`). Every first-setup save invalidates it, and the Start month page under it. */
  setup: ['setup'] as const,
  /** First run's Start month page (`GET /api/setup/start-month`). Under `setup`, so a first-setup save refreshes it too. */
  setupStartMonth: ['setup', 'start-month'] as const,
  /** First run's People page (`GET /api/setup/people`). Under `setup`, so every first-setup save, an added or removed person too, refreshes it. */
  setupPeople: ['setup', 'people'] as const,
  /** First run's Recurring charges page (`GET /api/setup/recurring`). Under `setup`, so a saved or removed charge refreshes it. */
  setupRecurring: ['setup', 'recurring'] as const,
  /** Home: the newest opened month. The server picks the month, so there is no month in the key. */
  home: ['home'] as const,
  /** The History list. Also the prefix of every `historyMonth` key, so invalidating it refreshes both. */
  history: ['history'] as const,
  /** @param month `YYYY-MM` key. */
  historyMonth: (month: string) => ['history', month] as const,
  /** Every Add charge query, the sheet and its previews. The prefix of `addChargeSheet` and `addChargePreview`. */
  allAddCharge: ['add-charge'] as const,
  /**
   * The Add charge sheet for the newest opened month. The server picks the month, so there is none in the key.
   * @param chargeId The charge `Add correction` opened it on, or null for Home's Add charge.
   */
  addChargeSheet: (chargeId: string | null) => ['add-charge', 'sheet', chargeId ?? 'new'] as const,
  /** @param values The fields previewed (`POST /api/add-charge/preview`). */
  addChargePreview: (values: unknown) => ['add-charge', 'preview', values] as const,
  /** Every month's View bill. The prefix of `bill`, so a rename refreshes them all. */
  allBills: ['bill'] as const,
  /** @param month `YYYY-MM` key of the month View bill shows. */
  bill: (month: string) => ['bill', month] as const,
  /** The mutation key of Home's Discard (the bill draft), so every Continue on Home can see that it is running. */
  billDraftDiscard: ['bill-draft-discard'] as const,
  /** @param month `YYYY-MM` key of the month whose stored bill draft Continue opens. */
  billDraft: (month: string) => ['bill-draft', month] as const,
  /**
   * The server's checks of the Review bill form, by the values checked.
   * @param month `YYYY-MM` key of the upload.
   * @param request The values sent to the check.
   */
  billCheck: (month: string, request: unknown) => ['bill-check', month, request] as const,
  /** Every Charge details page. The prefix of `chargeDetails`, so a payment or a nudge refreshes whichever is open. */
  allChargeDetails: ['charge-details'] as const,
  /** @param chargeId The charge Charge details shows. */
  chargeDetails: (chargeId: string) => ['charge-details', chargeId] as const,
  /** Every Edit payment sheet. The prefix of `editPaymentSheet`, so the sheet opens fetched fresh. */
  allEditPaymentSheets: ['edit-payment'] as const,
  /** @param chargeId The paid charge the Edit payment sheet is about. */
  editPaymentSheet: (chargeId: string) => ['edit-payment', chargeId] as const,
  /** Every Record payment sheet. The prefix of `recordPaymentSheet`, so a payment refreshes the open one. */
  allRecordPaymentSheets: ['record-payment'] as const,
  /**
   * The Record payment sheet, by who is picked and what is ticked.
   * @param personId Who is picked, or null for nobody.
   * @param chargeIds The charges Mark paid or a reminder’s Paid opened on, or null.
   * @param ticked The ticked charge ids from a preview, or null for the sheet as it opens.
   */
  recordPaymentSheet: (personId: string | null, chargeIds: string[] | null, ticked: string[] | null) =>
    ['record-payment', personId, chargeIds, ticked] as const,
  /** Every Send message sheet. The prefix of `sendSheet`, so a recorded send refreshes the open one. */
  allSendSheets: ['send'] as const,
  /**
   * The Send message sheet, by who is picked and what is ticked.
   * @param mode `monthly` or `nudge`.
   * @param personId Who is picked, or null for nobody.
   * @param chargeIds The charges Nudge opened on (nudge), or null.
   * @param ticked The ticked charge ids from a preview, or null for the sheet as it opens.
   */
  sendSheet: (mode: string, personId: string | null, chargeIds: string[] | null, ticked: string[] | null) =>
    ['send', mode, personId, chargeIds, ticked] as const,
  /** Every month of the Household screen. The prefix of `household`, so an edit refreshes them all. */
  allHousehold: ['household'] as const,
  /** @param month `YYYY-MM` key of the month picked in "Showing:", or null for the active month. */
  household: (month: string | null) => ['household', month] as const,
  /**
   * One person's Edit and View screens. Under `allHousehold`, so an edit refreshes them too.
   * @param personId The person.
   */
  householdForm: (personId: string) => ['household', 'form', personId] as const,
  /** The Add subtenant screen. Under `allHousehold`, so an edit refreshes it too. */
  householdAddForm: ['household', 'add-form'] as const,
  /** The Landlord & rooms screen. Under `allHousehold`, so an edit refreshes it too. */
  householdHomeForm: ['household', 'home-form'] as const,
  /** The Household split screen. Under `allHousehold`, so an edit refreshes it too. */
  householdSplitForm: ['household', 'split-form'] as const,
  /**
   * First run's Custom messages page (`GET /api/setup/messages`). Under `allHousehold`, not `setup`, because its rows
   * count the custom templates, and every template save refetches `allHousehold`.
   */
  setupMessages: ['household', 'setup-messages'] as const,
  /** The Settings screen. Under `allHousehold`, since its Messages rows count the saved templates and an edit can change them. */
  settings: ['household', 'settings'] as const,
  /**
   * One template's landing page. Under `allHousehold`, so a save, a remove or a household edit refreshes it too.
   * @param kind `MONTHLY` or `NUDGE`.
   */
  templateLanding: (kind: string) => ['household', 'template-landing', kind] as const,
  /**
   * The template editor. Under `allHousehold`, so an edit refreshes it too.
   * @param kind `MONTHLY` or `NUDGE`.
   * @param personId Whose custom template, or null for the Default.
   */
  templateForm: (kind: string, personId: string | null) => ['household', 'template', kind, personId] as const,
  /**
   * A draft template rendered by the server, by the request sent.
   * @param request The draft sent to the preview.
   */
  templatePreview: (request: unknown) => ['template-preview', request] as const,
  /** Every rendered draft. The prefix of `templatePreview`, so a labels save re-renders the open one. */
  allTemplatePreviews: ['template-preview'] as const,
  /**
   * What a Household edit would change, by the edit sent.
   * @param edit The edit sent to the preview.
   */
  householdEditPreview: (edit: unknown) => ['household-edit-preview', edit] as const,
};
