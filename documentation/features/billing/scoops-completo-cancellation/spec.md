---
title: Scoops Completo cancellation and resumption
status: completed
revision: 4
source:
  type: issue
  ref: https://github.com/JohnPetros/scoops/issues/86
scope:
  - packages/core (Billing domain, interfaces and use cases; the shared telemetry port)
  - packages/validation (Billing cancellation input and summary response)
  - apps/server (Billing REST, database and provision; the Sentry telemetry allowlist)
  - apps/web (Subscription page, cancel dialog, blocked wording, REST client, Terms of Use)
  - Doop canvas `Scoops`, page `💳 Billing` (read only)
last_updated_at: 2026-12-11
evaluation: ./evaluation.md
---

# Completed outcome

Revision 4 delivered cancellation and resumption of Scoops Completo across Core, Validation, Server and Web: a Manager cancels the renewal with one confirmation and an optional reason, keeps full access until the end of the paid period, can keep the subscription before then, and the shop is blocked afterwards. Asaas is changed first and undone on failure, one change per shop runs at a time, and an Automatic Pix authorization is marked cancelled with the renewal. All 34 acceptance criteria passed, including four real Asaas Sandbox runs, and all 40 GitHub checks passed on `ed0de3ca`. Known limitations are listed in section 1; see the [Evaluation](./evaluation.md).

# Scoops Completo cancellation and resumption

## 1. Context and scope

**Objective:** a Manager of a shop with an active paid `Scoops Completo` subscription can cancel
its renewal with one confirmation and keep full access until the end of the paid cycle, or keep
the subscription before that date with no immediate charge. When the cycle ends without
resumption, the shop is `Blocked`.

**Baseline and gap:**

- `CancelSubscriptionUseCase` and `ResumeSubscriptionUseCase` exist in Core with no caller and no
  test. Cancel accepts any status, takes its end date from the stored period end, the trial end
  or "now", and stores no reason. Resume checks no end date, can return a paid shop to `trial`
  because paying during the trial keeps the trial dates (issue 85, FR-08), and its attempt to
  clear the cancellation date never reaches the database, because the repository ignores
  `undefined`.
- `AsaasBillingProvider.cancelSubscription` and `resumeSubscription` answer 503 ("Esta operação
  de cobrança ainda não está disponível.").
- `BillingAccessStrategy` gives `cancellation-scheduled` full access forever, so nothing blocks a
  shop when a cancelled cycle ends.
- The subscription summary has no cancellation data, and the web Subscription page shows its
  error view for `cancellation-scheduled`. The Active view has no cancel action (issue 85,
  AC-40), and the blocked screens always say the trial ended.
- Checkout records `trial` as the previous status of any shop whose stored status is not
  `blocked`, so a shop blocked by a cancelled cycle would get full access back after a declined
  payment.
- The Terms of Use say that cancelling in the interface is "ainda em implementação".

**Depth:** complete. The delivery spans four workspaces, a new table, a provider integration with
money-related side effects and several UI states.

**Scope:** cancel and resume through two REST routes, the Asaas adapter for both, the cancellation
history, blocking at the end of a cancelled cycle, the cancel dialog, the Scheduled cancellation
screen, the blocked wording after a cancellation and the Terms of Use sentence.

**Exclusions:**

| Excluded | Owner |
| --- | --- |
| Cancelling during the trial | Out of scope by the issue; the trial simply ends (PRQ-04, PRQ-05) |
| Renewal, renewal failure, grace period, advancing the stored period after each renewal | PRQ-06 |
| Refund and chargeback | PRQ-09 |
| Retention, disposal and deletion after 90 days | PRQ-13 |
| Billing notifications, including e-mails on cancel or resume | PRQ-12 |
| Changing the payment method (`Alterar`), charge history, `Mudar para Fiscal` | PRQ-07, PRQ-10, PRQ-19 and PRQ-20, as in issue 85 |
| Mapping Asaas `SUBSCRIPTION_*`, `PAYMENT_DELETED` and `PAYMENT_RESTORED` webhooks | Not needed: Scoops treats the synchronous Asaas answer as confirmation (Q4A) |

**Resolved decisions and accepted assumptions:**

| ID | Decision |
| --- | --- |
| Q1A | The five frames named in the issue were inspected through the Doop MCP before the design decisions. |
| Q2A | Cancel removes the subscription's pending Asaas charges due on or after the last day of access and sets the Asaas subscription's `endDate` to the day before. Resume restores the same charges (same ids and due dates) and clears `endDate`. The fields whose change cancels an Automatic Pix authorization (`value`, `cycle`, `nextDueDate`, `billingType`, deactivation) are not touched. MV-01 and MV-02 confirm this in the Asaas Sandbox; if the Sandbox disproves it, Q2 is re-asked before implementation continues. The Sandbox disproved the Pix part on 2026-12-11; Q22A settles it. |
| Q3B | The last day of access is the stored `currentPeriodEndsAt` (the Asaas due date of the next charge). Cancelling is refused when it is missing or when that due date has begun in São Paulo. |
| Q4A | "Asaas confirmed" means a successful Asaas answer within the same request. A failure or timeout answers 503 and changes nothing in Scoops. |
| Q5A | The block is computed whenever access is read; no job and no event. |
| Q6 → Q16A | Access lasts through the whole due date. The block starts at 00:00 of the next day, São Paulo time. Every screen shows the due date as the last day ("Acesso até 15 de julho de 2026"). Q16A replaced Q6A after the frames showed this date. |
| Q7A | Resuming always returns the subscription to `active`. |
| Q8A | `POST /subscriptions/cancellation` cancels and `DELETE /subscriptions/cancellation` resumes. Both answer 200 with the updated summary. |
| Q9A | The web hides `Cancelar assinatura` when the period end is missing or has begun; the server answers 409 in that case. |
| Q10A, Q11A, Q17A, Q18A | A history table keeps one row per cancellation: the shop, the subscription, the Manager's id and name at that moment, the optional reason code, the request time, the access end, the removed Asaas charge ids and the resume time. |
| Q12A | Resume publishes a new `billing/subscription.resumed` event. |
| Q13A | The Terms of Use sentence drops cancellation and keeps version `0.3 — minuta`, as the ViaCEP change did for the Privacy Policy. This item was outside the issue and the user chose to include it. |
| Q14A | After a cancelled cycle ends, the blocked screens say the subscription ended on that date. |
| Q17A | The reason is a fixed list of seven options, without free text. |
| Q19A | `Editar` on the billing-data card is hidden while a cancellation is scheduled; the server keeps accepting edits. |
| Q20A | No new frames. The dialog on mobile, the loading and failure states and the blocked wording are defined in text on existing layouts and recorded as deferred frames. |
| Q21 | One cancel or resume runs at a time per shop. The user approved this lock on 2026-12-11. Refusing the second request instead of queueing it, its message and the 2-minute expiry are the defaults chosen with the amendment. |
| Q22A | Cancelling an Automatic Pix shop loses its Pix authorization, resume does not restore it, and Scoops says so on screen. The Q2A provider mechanism stays. The user chose this on 2026-12-11 over recreating the Asaas subscription on resume and over skipping `endDate` for Pix. The user approved the texts of FR-02 and FR-16 on the Doop frames on 2026-12-11, with "por e-mail" added to the hint because Scoops has no screen to pay a monthly charge. |
| Q23A | When Asaas confirms a cancel, Scoops marks a `pending` or `active` Pix authorization `cancelled` without reading it. The user chose this on 2026-12-11 over keeping the read, after MV-02 saw the read made right after the cancel not return `CANCELLED`. |

**Known limitations:**

- Before PRQ-06 advances the stored period, a shop past its first paid month has a past
  `currentPeriodEndsAt` and cannot cancel (Q3B).
- The 90-day line in the dialog states the PRD policy. Disposal after 90 days is PRQ-13.
- A change made directly in the Asaas dashboard does not reach Scoops.
- The web stops waiting after 15 seconds while the server may still be working. It then says
  nothing changed, which may be false until the next read; a retry meanwhile is answered by FR-15.
- When a blocked shop subscribes again, the old Asaas subscription stays in Asaas, ended by its
  `endDate`.
- The Sandbox showed Asaas cancelling a `created` Pix authorization. Asaas documents that a
  subscription change can cancel an authorization, but an `active` one was not observed. Scoops
  marks it cancelled without a read (Q23A). If Asaas ever kept one, Scoops would wrongly show it
  cancelled until an authorization webhook for it arrived.
- When a cancel fails after Asaas set `endDate`, the Pix authorization may already be cancelled
  although the message says nothing changed. The webhook then marks it.
- An authorization webhook handled while Asaas still reports the old status stores that status.
  The webhook of the cancellation then corrects it.
- If a cancel fails after Asaas removed charges and restoring one of them also fails, that charge
  stays removed while the shop shows `active`. Its id is not stored, so a retry skips it and a
  later resume does not restore it. The failed restore is recorded in telemetry only. The user
  chose to record this on 2026-12-11 (review of PR 90) instead of storing the ids before the
  first removal, which would change the Contract and is left to a follow-up.
- Whether Asaas offers a new Pix authorization with a later charge is unknown.
- That later charges are payable as regular Pix follows Asaas's documentation and the
  subscription's Pix billing type; no later charge existed to observe.
- The e-mail in the FR-16 hint is sent by Asaas, not by Scoops. The Sandbox customer had Asaas
  e-mail notices for new charges turned on; delivery and the production account's notice
  settings were not checked.

| Source requirement | Coverage | Boundary |
| --- | --- | --- |
| PRQ-08 Cancellation | Partial | Cancel, resume, single confirmation, optional reason, no refund, provider failure and expiration to `Blocked` are delivered. Starting the 90-day retention is PRQ-13. Cancelling is limited to shops whose stored period end is still ahead (Q3B). |
| PRQ-05 Access states | Partial | `Scheduled cancellation` keeps full access; `Blocked` after a cancelled cycle uses the server access check and blocked screens from issue 84. Other causes of `Blocked` are unchanged. |
| Journey G | Full | Step 2's retention statement is the PRD policy text; its lifecycle is PRQ-13. |

## 2. Behavior Contract

Dates in examples assume a card subscription paid on 15 June 2026 with `currentPeriodEndsAt`
= 2026-07-15, a cancellation requested on 2 July 2026 by the Manager `Carlo Mendes`, and the shop
time zone `America/Sao_Paulo`. "Access end" is the instant 2026-07-16T03:00:00.000Z (00:00 of
16 July in São Paulo). "Last day of access" is 15 July.

| ID | PRQ/source coverage | Required behavior |
| --- | --- | --- |
| FR-01 | PRQ-08 (authorization, empty state) | **Cancel availability.** A shop can cancel only when its effective status is `active`, it has an Asaas subscription id and a `currentPeriodEndsAt`, and the due date in `currentPeriodEndsAt` has not begun in São Paulo. Only then the Active view shows `Cancelar assinatura`: a danger text link under `Renovação automática` in the next-charge panel on desktop, and a centered danger text button after the last card on mobile. Otherwise no cancel action appears and `POST /subscriptions/cancellation`, except the repeated request of FR-03, answers 409 "Esta assinatura não pode ser cancelada agora." (404 "Assinatura não encontrada." when the shop has no subscription). |
| FR-02 | PRQ-08 (confirmation, reason), Journey G steps 1–3 | **Cancel dialog.** `Cancelar assinatura` opens the dialog of the `Dialog Cancel Subscription` frame: title "Cancelar assinatura?", subtitle "Interrompa a renovação ao fim do período já pago.", the summary box "Acesso até 15 de julho de 2026" / "Todos os recursos permanecem disponíveis" / "RENOVAÇÃO" / "Será cancelada", the optional select "Por que está cancelando? (opcional)" with placeholder "Selecione um motivo" and the seven options of the reason table below, the danger alert "Cancelar não exclui a sorveteria. Após 15 de julho, o acesso será bloqueado e os dados permanecerão preservados por 90 dias. Não há reembolso proporcional.", and the actions `Manter assinatura` and `Confirmar cancelamento`. Focus stays inside the dialog. `X`, `Esc` and `Manter assinatura` close it without a request and return focus to `Cancelar assinatura`. For an Automatic Pix shop whose stored authorization is `pending` or `active`, the danger alert also reads, as its own paragraph, "O Pix Automático também será cancelado e não volta, mesmo que você retome a assinatura depois." |
| FR-03 | PRQ-08 (effect, no refund, Asaas failure) | **Scheduling the cancellation.** `POST /subscriptions/cancellation` with an optional `reason` code, from a Manager of an eligible shop (FR-01): Scoops asks Asaas to remove every pending charge of the subscription due on or after the last day of access and to set the subscription's `endDate` to the day before it. Only after Asaas confirms, one transaction sets the subscription to `cancellation-scheduled` with `cancellationScheduledAt` = the access end, adds the history row (FR-10) and writes `billing/subscription.cancellation-scheduled` to the outbox. The answer is 200 with the summary (FR-11). Nothing is refunded. When Asaas fails or times out at any step, the adapter restores what it already removed, the server answers 503 and Scoops changes nothing. When the database write fails after Asaas confirmed, Scoops asks Asaas to undo the change as far as it can and answers the failure. A repeated request on a shop already in `cancellation-scheduled` before its access end answers 200 with the current summary, calls nothing at Asaas and adds no row or event. |
| FR-04 | PRQ-08 (feedback, provider failure) | **Cancel feedback.** `Confirmar cancelamento` shows "Cancelando…" and disables both actions and `X` until the answer. On 200 the dialog closes, the Scheduled cancellation view replaces the Active view, focus moves to its access-end heading and a polite status announces "Cancelamento agendado. Seu acesso continua até 15 de julho de 2026.". On 503 the dialog stays open with its values and shows the danger alert "O Asaas não respondeu. Nada foi alterado. Tente novamente em instantes." above the actions, which are enabled again. On the in-progress 409 of FR-15 the dialog stays open and shows that message above the actions, and the summary is read again. On any other 409 it shows "Esta assinatura não pode ser cancelada agora." and the summary is read again. |
| FR-05 | PRQ-08 (feedback), PRQ-05, issue Subscription screen | **Scheduled cancellation view.** For `cancellation-scheduled` before the access end, `/subscription` shows the `Scheduled cancellation` frames: pill `Cancelamento agendado`; plan card with "Renovação cancelada em 2 de julho por Carlo · sem reembolso proporcional" (request date in the shop time zone, first word of the stored name) and a warning-toned progress from "Pago em 15 jun" to "Acesso até 15 jul · não renova"; the panel "ACESSO ATÉ" / "15 de julho de 2026" / "Nenhuma nova cobrança será feita. Depois dessa data, os módulos operacionais serão bloqueados." with the primary `Manter assinatura`; the resume note "Ao manter a assinatura, a renovação de 15 de julho volta a valer no cartão •••• 4242. Nada é cobrado agora." (desktop info alert) or "A renovação de 15 de julho volta a valer. Nada é cobrado agora." (mobile, under the button), with "no Pix Automático" for Pix, or "no Pix, sem débito automático" when the stored authorization is `cancelled` (FR-16); the payment card with "sem cobranças agendadas" and no `Alterar`; the billing-data card without `Editar`; and the card "O que acontece em 15 de julho" with "Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard ficam bloqueados. Assinatura e Minha conta continuam disponíveis, e todos os dados da loja ficam guardados. Você pode assinar de novo a qualquer momento." |
| FR-06 | PRQ-08 (resumption), Journey G step 5 | **Resuming.** `DELETE /subscriptions/cancellation` from a Manager of a shop in `cancellation-scheduled` before its access end: Scoops asks Asaas to restore the charges stored on the latest history row and to clear the subscription's `endDate`. Only after Asaas confirms, one transaction sets the subscription to `active` (always, even with a future trial end), clears `cancellationScheduledAt`, stores the resume time on the row and writes `billing/subscription.resumed` to the outbox. The answer is 200 with the summary. Nothing is charged by Scoops; the restored charge keeps its original due date. At or after the access end the server answers 409 "Esta assinatura não pode ser mantida agora." even when no other request has read the block yet. Other statuses answer 409 with the same message, except `active`, which answers 200 with the current summary and calls nothing (a repeated request). On an Asaas failure the adapter removes again what it already restored, the server answers 503 and the cancellation stays scheduled. |
| FR-07 | PRQ-08 (feedback, provider failure) | **Resume feedback.** `Manter assinatura` shows "Mantendo…" and is disabled until the answer. On 200 the Active view replaces the Scheduled view, focus moves to the next-charge heading and a polite status announces "Assinatura mantida. A renovação de 15 de julho de 2026 volta a valer.". On 503 the panel shows the danger alert "O Asaas não respondeu. O cancelamento continua agendado. Tente novamente em instantes." and the button is enabled again. On the in-progress 409 of FR-15 the panel shows that message in the danger alert, the button is enabled again, focus does not move and the summary is read again. On any other 409 the summary is read again, which shows the Blocked view after the access end. |
| FR-08 | PRQ-05, PRQ-08 (expiration) | **Access and blocking.** Before the access end, a `cancellation-scheduled` shop has full access. From the access end on, its effective status is `blocked` with restricted access everywhere the access strategy is read: the 402 guard on operational modules, `GET /subscriptions/access`, the summary, global search and checkout. Starting a checkout is then allowed (issue 85, FR-05) and the attempt records `blocked` as the previous status, so a declined or expired attempt leaves the shop blocked. An activation from such an attempt clears `cancellationScheduledAt`. |
| FR-09 | PRQ-05, Q14A | **Blocked wording after a cancellation.** When the effective status is `blocked` and the summary carries a cancellation, the Subscription page's Blocked title is "Sua assinatura terminou em 15 de julho de 2026" and the Manager text of the blocked module page is "A assinatura da sua loja terminou em 15 de julho de 2026 após o cancelamento. Assine o Scoops Completo para voltar a usar Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard. Seus dados continuam guardados.". Every other blocked cause and the Operator view keep their current wording. |
| FR-10 | PRQ-08 (reason), PRD "preserve authorship" | **Cancellation history.** Each scheduled cancellation adds one row holding the shop, the subscription, the Manager's user id and name as they were at that moment, the reason code or none, the request time, the access end, the removed Asaas charge ids (usually one; two once Asaas has already created the following month's charge) and, after a resume, the resume time. Rows are never deleted by this delivery. |
| FR-11 | Issue Subscription screen | **Summary contract.** `GET /subscriptions/current` and both new routes return the summary. When the subscription has a `cancellationScheduledAt`, the summary carries `cancellation: { requestedAt, requestedByName, accessEndsAt }` from the latest history row; otherwise it has no `cancellation`. Its `status` is the effective status (FR-08). |
| FR-12 | PRQ-08 (authorization), issue | **Authorization and tenancy.** Both routes require a signed-in Manager (Operators get 403, anonymous requests 401) and act only on the signed-in account's shop; no route takes a shop or subscription id. Neither route answers 402. |
| FR-13 | Architecture §16 | **Telemetry.** Each cancel or resume call to the Asaas adapter is recorded once with dependency `billing-provider`, operation `cancelSubscription` or `resumeSubscription`, duration and outcome, as issue 85's calls are. |
| FR-14 | Q13A | **Terms of Use.** The section 3 sentence reads "Recursos de assinatura ainda em implementação, como reembolso pela interface, não devem ser considerados disponíveis apenas por constarem nesta minuta." The version stays `0.3 — minuta`. |
| FR-15 | PRQ-08 (resumption, provider failure), Q21 | **One change at a time.** Before reading the subscription or calling Asaas, cancel and resume take the shop's change lock and keep it until they finish, whether they succeed or fail. While it is held, another cancel or resume for the same shop answers 409 "Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.", calls nothing at Asaas and changes nothing. This includes a repeat that would otherwise answer 200 (FR-03, FR-06). The lock expires 2 minutes after it is taken, so a server that stops midway cannot keep a shop locked. Other shops are not affected. |
| FR-16 | PRQ-08 (Automatic Pix), PRQ-07 (revocation), Q22A, Q23A | **Automatic Pix authorization.** Asaas cancels a subscription's Pix authorization when Scoops sets its `endDate`, and clearing it does not restore it. For an Automatic Pix shop, after Asaas confirms a cancel, Scoops marks a `pending` or `active` authorization `cancelled` in the same write as the scheduled cancellation, without reading it from Asaas, because a read made right after the cancel may not return `CANCELLED`. A `failed` authorization stays as stored. Asaas authorization webhooks apply to Pix shops whose effective status (`BillingAccessStrategy`) is `active` or `cancellation-scheduled`, and store what Asaas holds then. A scheduled shop past its access end is blocked and is ignored. Resume does not change the stored status. While it is `cancelled`, the payment card is titled "Pix Automático – Autorização cancelada", its hint, where the view shows one, reads "As próximas mensalidades chegam por e-mail como Pix comum, para pagar a cada mês.", and the charge method in the next-charge panel and resume notes reads "no Pix, sem débito automático". The Active view's label "Renovação automática" reads "Pagamento por Pix a cada mês". |

**Reason codes (Q17A):**

| Code | Label |
| --- | --- |
| `too-expensive` | O preço não cabe no orçamento |
| `low-usage` | Não estou usando o suficiente |
| `missing-features` | Faltam recursos de que preciso |
| `product-problems` | Tive problemas com o Scoops |
| `other-system` | Vou usar outro sistema |
| `business-closing` | A sorveteria vai fechar ou pausar |
| `other` | Outro motivo |

| ID | FR coverage | Requirement | Given | When | Then | Expected evidence |
| --- | --- | --- | --- | --- | --- | --- |
| AC-01 | FR-01 | Cancel shown only when allowed | Active card and Pix shops with `currentPeriodEndsAt` 15 July at 2 July; an active shop on 15 July; an active shop without a period end; trial, `initial-payment-pending`, `cancellation-scheduled` and blocked shops | The Manager opens `/subscription` at 1440 and 390 px | The summary's `canCancel` is `true` only for the 2 July active shops, and only they show `Cancelar assinatura`, in the panel on desktop and after the last card on mobile | `get-subscription-summary-use-case.test.ts`; `subscription-page.test.tsx`; `use-subscription-page.test.ts`; `subscription.page.test.ts` |
| AC-02 | FR-01, FR-12 | Server refuses ineligible shops | The shops of AC-01 that show no action, except a `cancellation-scheduled` shop before its access end (AC-07), plus a shop with no subscription | Each Manager sends `POST /subscriptions/cancellation` | 409 with "Esta assinatura não pode ser cancelada agora." (404 with "Assinatura não encontrada." for the shop without one); the stub receives nothing; no row and no event | `cancel-subscription-use-case.test.ts`; `cancel-subscription.controller.test.ts` |
| AC-03 | FR-02 | Dialog content | An eligible shop | The Manager activates `Cancelar assinatura` | The dialog shows FR-02's texts with 15 July, the select with no option chosen and the seven labels in the table's order, and both actions | `cancel-subscription-dialog.test.tsx`; `subscription.page.test.ts` |
| AC-04 | FR-02 | Dismissing | The open dialog | The Manager presses `Tab` past the last control, then `Esc`; reopens and activates `X`; reopens and activates `Manter assinatura` | Focus cycles inside the dialog; each way closes it, sends no request and returns focus to `Cancelar assinatura` | `cancel-subscription-dialog.test.tsx`; `subscription.page.test.ts`; MV-04 |
| AC-05 | FR-03, FR-10, FR-11 | Card cancellation | An eligible card shop whose Asaas subscription has pending charges due 15 July and 15 August | The Manager chooses "Vou usar outro sistema" and confirms | The stub receives the pending-charge list for the subscription, the removal of both charges and the subscription update with `endDate` 2026-07-14, in that order. The subscription is `cancellation-scheduled` with `cancellationScheduledAt` 2026-07-16T03:00:00.000Z; one history row holds the shop, the subscription, the Manager's id and name, `other-system`, the request time, that access end and both charge ids; the outbox holds `billing/subscription.cancellation-scheduled`. The answer is 200 with `status: 'cancellation-scheduled'` and `cancellation: { requestedAt, requestedByName: 'Carlo Mendes', accessEndsAt }` | `cancel-subscription-use-case.test.ts`; `cancel-subscription.controller.test.ts` |
| AC-06 | FR-03 | Reason is optional and bounded | An eligible shop | The Manager sends no body, `{}`, then (on another shop) `{ reason: 'unknown' }` | The first two schedule the cancellation with no reason; the third answers 422 and the stub receives nothing | `cancel-subscription.controller.test.ts` |
| AC-07 | FR-03 | Repeated cancellation | A shop already in `cancellation-scheduled` before its access end | The Manager sends the request again | 200 with the same summary; the stub receives nothing; still one row and one event | `cancel-subscription-use-case.test.ts`; `cancel-subscription.controller.test.ts` |
| AC-08 | FR-03, FR-13 | Asaas failure leaves nothing | An eligible shop | The stub answers 500 to the second charge removal; separately, hangs past the adapter timeout on the subscription update | 503 both times; the stub receives the restore of every charge already removed; the subscription, the history and the outbox are unchanged; telemetry records the port call with operation `cancelSubscription` and the failures with `ServiceUnavailableError` | `cancel-subscription.controller.test.ts` (spy on `TELEMETRY`) |
| AC-09 | FR-03, FR-06 | Database failure after Asaas confirmed | Mocked ports: the provider succeeds and the transaction throws | Cancel, then (separately) resume | Cancel calls `resumeSubscription` with the removed ids and rethrows; resume calls `cancelSubscription` again and rethrows; when the re-read shows another request already applied the same change, neither compensates and both return the current subscription | `cancel-subscription-use-case.test.ts`; `resume-subscription-use-case.test.ts` |
| AC-10 | FR-04 | Cancel feedback | The open dialog | The answer is 200; separately 503; separately 409 | During the request "Cancelando…" and disabled actions. 200: Scheduled view, focus on its access-end heading, the announcement. 503: the message above the actions, values kept, actions enabled. 409: the 409 message and a new summary request | `use-cancel-subscription-dialog.test.ts`; `cancel-subscription-dialog.test.tsx`; `subscription.page.test.ts` |
| AC-11 | FR-05 | Scheduled view, card | AC-05's shop after cancelling | The Manager opens `/subscription` at 1440 px and 390 px | Every FR-05 text and control appears in the frames' regions; no `Alterar`, `Editar` or `Cancelar assinatura` | `scheduled-cancellation-view.test.tsx`; `subscription-page.test.tsx`; `billing-data-card.test.tsx`; `payment-method-card.test.tsx`; `subscription.page.test.ts`; MV-04 |
| AC-12 | FR-05, FR-16 | Scheduled view, Pix | Pix shops in `cancellation-scheduled`, one with the authorization `cancelled` and one `active` | The Manager opens `/subscription` | Cancelled: both resume notes say "no Pix, sem débito automático" and the payment card "Pix Automático – Autorização cancelada". Active: they name `Pix Automático` | `scheduled-cancellation-view.test.tsx`; `payment-method-card.test.tsx`; `subscription-page.test.tsx` |
| AC-13 | FR-06, FR-10 | Resuming | AC-05's shop on 10 July, with a future trial end kept from paying during the trial | The Manager activates `Manter assinatura` | The stub receives the restore of both stored charges and the subscription update clearing `endDate`. The subscription is `active` with no `cancellationScheduledAt`; the row has the resume time; the outbox holds `billing/subscription.resumed`; the answer is 200 with `status: 'active'` and no `cancellation` | `resume-subscription-use-case.test.ts`; `resume-subscription.controller.test.ts` |
| AC-14 | FR-06 | Resume after the access end | AC-05's shop at 2026-07-16T03:00:00.000Z, and one at 03:30 | The Manager sends `DELETE /subscriptions/cancellation` | 409 with "Esta assinatura não pode ser mantida agora."; the stub receives nothing; nothing changes | `resume-subscription-use-case.test.ts`; `resume-subscription.controller.test.ts` |
| AC-15 | FR-06 | Repeated or misplaced resume | An `active` shop; trial, `initial-payment-pending` and blocked shops; a shop without a subscription | Each Manager sends the request | `active`: 200, no stub request, no event. The others: 409 with the FR-06 message (404 without a subscription) | `resume-subscription-use-case.test.ts`; `resume-subscription.controller.test.ts` |
| AC-16 | FR-06, FR-13 | Asaas failure on resume | AC-05's shop | The stub answers 500 to the subscription update | 503; the stub receives the removal of the charges it had restored; the subscription stays `cancellation-scheduled` and the row has no resume time; telemetry records operation `resumeSubscription` | `resume-subscription.controller.test.ts` |
| AC-17 | FR-07 | Resume feedback | The Scheduled view | The answer is 200; separately 503; separately 409 | "Mantendo…" while waiting. 200: Active view, focus on the next-charge heading, the announcement. 503: the message in the panel, button enabled. 409: a new summary request, then the Blocked view | `use-scheduled-cancellation-view.test.ts`; `scheduled-cancellation-view.test.tsx`; `subscription.page.test.ts` |
| AC-18 | FR-08 | Block at the access end | AC-05's shop | Access is read at 2026-07-16T02:59:59.999Z and at 03:00:00.000Z | Before: level `full`, status `cancellation-scheduled`, operational routes answer normally. At and after: level `restricted`, status `blocked`, an operational route answers 402, the summary status is `blocked` and global search returns no operational results | `get-billing-access-use-case.test.ts`; `get-subscription-summary-use-case.test.ts`; `get-billing-access.controller.test.ts`; `get-sales-analytics.controller.test.ts` (402); `search-global.controller.test.ts` |
| AC-19 | FR-08 | Subscribing again after the block | AC-18's shop after the access end, and the same shop before it | The Manager starts a card checkout | After: 201 and the attempt's previous status is `blocked`; a declined settlement leaves the stored status `blocked`. Before: 409 as in issue 85, AC-15 | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts`; `apply-billing-provider-event-use-case.test.ts` |
| AC-20 | FR-08 | Activation clears the cancellation | AC-19's open attempt | The payment is confirmed | The subscription is `active` without `cancellationScheduledAt`; the summary has no `cancellation` | `apply-billing-provider-event-use-case.test.ts` |
| AC-21 | FR-09 | Blocked wording after a cancellation | AC-18's shop after the access end; a shop whose trial ended | The Manager opens `/subscription` and `/orders`; an Operator opens `/orders` | The cancelled shop shows FR-09's two texts; the trial shop keeps "O teste terminou em…"; the Operator text is unchanged | `use-subscription-page.test.ts`; `use-blocked-module-page.test.ts`; `blocked-module.page.test.ts`; `subscription.page.test.ts` |
| AC-22 | FR-11 | Summary shape | Shops in `active`, `cancellation-scheduled`, effective `blocked` after a cancellation and `blocked` after a declined re-subscription | `GET /subscriptions/current` | `cancellation` appears for the last three with the latest row's request time, name and access end, and is absent for `active`; `canCancel` is a boolean in every answer; the web mapper turns its strings into dates and rejects a malformed object | `get-subscription-summary-use-case.test.ts`; `get-current-subscription.controller.test.ts`; `subscription.page.test.ts` |
| AC-23 | FR-12 | Profiles and tenancy | Shops A and B, each with a Manager and an Operator | Each sends both requests; A's Manager cancels | Operators get 403 and anonymous requests 401 on both routes; A's Manager changes only A; B's subscription, history and Asaas resources are untouched | `cancel-subscription.controller.test.ts`; `resume-subscription.controller.test.ts` |
| AC-24 | FR-14 | Terms of Use | — | The visitor opens `/terms` | The FR-14 sentence appears, the version line still reads `0.3 — minuta` | `legal-document.page.test.ts` |
| AC-25 | FR-02, FR-04, FR-05, FR-07 | Responsive and keyboard | The dialog and the Scheduled view | Viewed at 320 px, 390 px and 1440 × 700; operated by keyboard only | No horizontal overflow; the dialog is a bottom sheet on mobile with its header and actions visible; visible focus on every control; the whole cancel and resume path works by keyboard | `subscription.page.test.ts` (viewport and keyboard assertions, no screenshots); MV-04 |
| AC-26 | FR-03, FR-06, FR-16 | Real Asaas behavior | Sandbox card and Pix subscriptions | Cancel, then resume | Charges removed and restored with the same ids and due dates, `endDate` set and cleared, no new charge. Pix: Asaas cancels the authorization and Scoops shows it cancelled after the cancel and after the resume | MV-01; MV-02 |
| AC-27 | FR-08, FR-09 | Real block at the access end | A local shop in `cancellation-scheduled` | Its access end is moved into the past in the local database | Blocked view with FR-09 wording, 402 on an operational module, `Assinar agora` available | MV-03 |
| AC-28 | FR-15 | One change at a time | An eligible shop whose cancel is waiting for Asaas; separately, a scheduled shop whose resume is waiting | A second cancel or resume arrives for that shop, and a cancel for another eligible shop | The same shop: 409 with FR-15's message, no further Asaas request, no row or event, and the first request completes normally. The other shop is cancelled | `cancel-subscription-use-case.test.ts`; `resume-subscription-use-case.test.ts`; `cancel-subscription.controller.test.ts`; `resume-subscription.controller.test.ts` |
| AC-29 | FR-15 | The lock is released and expires | A shop whose cancel or resume just failed with 503; separately, a shop with a lock past its expiry | The Manager sends the request again | It runs normally | `cancel-subscription-use-case.test.ts`; `resume-subscription-use-case.test.ts`; `cancel-subscription.controller.test.ts`; `resume-subscription.controller.test.ts` |
| AC-30 | FR-04, FR-07, FR-15 | In-progress feedback | The open dialog; separately, the Scheduled view | The answer is the in-progress 409 | The dialog stays open with FR-15's message and enabled actions; the panel shows the message with the button enabled and focus unmoved; the summary is read again | `use-cancel-subscription-dialog.test.ts`; `use-scheduled-cancellation-view.test.ts`; `subscription.page.test.ts` |
| AC-31 | FR-16 | Cancel marks the authorization cancelled | Eligible Pix shops with the authorization `pending`, `active` and `failed`; a card shop | The Manager confirms | The scheduled subscription and the answer hold `cancelled` for `pending` and `active`; `failed` and the card are unchanged; no authorization is read from Asaas | `cancel-subscription-use-case.test.ts`; `cancel-subscription.controller.test.ts` |
| AC-32 | FR-16 | Authorization webhook while scheduled | A Pix shop in `cancellation-scheduled`; separately one stored as `cancellation-scheduled` whose access end has passed | The authorization event is applied | The scheduled shop stores the provider's status and stays scheduled; the shop past its access end is unchanged and the provider is not read | `apply-billing-provider-event-use-case.test.ts` |
| AC-33 | FR-16 | Active view after losing the authorization | An active Pix shop with the authorization `cancelled` | The Manager opens `/subscription` | The title, hint, next charge and renewal label of FR-16; no "Renovação automática" and no text asking the Manager to authorize at the next payment | `payment-method-card.test.tsx`; `subscription-page.test.tsx`; `subscription.page.test.ts` |
| AC-34 | FR-02 | Pix warning in the dialog | Eligible Pix shops with the authorization `pending` and `active`; a card shop; a Pix shop already `cancelled` | The Manager opens the dialog | The FR-02 Pix sentence shows for the first two only | `cancel-subscription-dialog.test.tsx`; `subscription.page.test.ts` |

### Design Contract

**Doop frames** (canvas `Scoops`, page `💳 Billing`, page id `9DyTeQueSQ`; all `draft`; read
with `get_frame_screenshot`, `get_frame` and `inspect_frame`, which reported no problems):

| Frame (page / name) | Route/surface/state | Viewport | Required visible inventory | Interaction/state coverage | Ambiguities or exclusions | Tokens/components | Validation target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `Billing / Subscription / Active / Desktop` (`updatedAt` 2026-11-30T16:19:01.665Z) | `/subscription`, `active`, eligible | 1481 × 1050 | Existing Active view (issue 85, AC-40) plus `Cancelar assinatura`: right-aligned danger text link (11 px, weight 800) at the bottom of the next-charge panel, under `Renovação automática` | Opens the dialog; receives focus back on dismiss | **Excluded (unchanged from issue 85):** `Mudar para Fiscal`, `Alterar`, `Histórico de cobranças`. **Deviation:** the plan line keeps the implemented "usuários, produtos, pedidos e movimentações ilimitados"; the panel's hardcoded `#DDD6FE` border and the pill's `#86EFAC` outline stay as implemented | `text-danger`; `PlanCard`, `SubscriptionStatusPill` | AC-01, MV-01, MV-04 |
| `Billing / Subscription / Active / Mobile` (`updatedAt` 2026-12-04T19:49:21.825Z) | `/subscription`, `active`, eligible | 390 × 1061 | `Cancelar assinatura` centered danger text button (14 px, weight 800, at least 44 px tall) after the last card | As desktop | Same exclusions; no history card is built, so the button follows the billing-data card | `text-danger` | AC-01, AC-25, MV-04 |
| `Dialog Cancel Subscription` (`updatedAt` 2026-12-04T16:09:28.002Z) | Cancel dialog | 548 × 485 (500 px card) | Danger icon tile (44 px, `calendar-x`), title, subtitle, `X`; muted summary box with "Acesso até …", "Todos os recursos permanecem disponíveis", "RENOVAÇÃO", "Será cancelada" (danger); labeled select (48 px, radius 12); danger-soft alert with `triangle-alert`; footer with outline `Manter assinatura` and filled danger `Confirmar cancelamento` with `calendar-x` | Empty, reason chosen, loading ("Cancelando…"), Asaas failure, 409 (Spec-defined, Q20A), dismiss paths | **Deviation:** the header keeps `BillingDialogLayout`'s separator line. **Spec-defined:** error alert above the actions; mobile bottom sheet from `BillingDialogLayout` at 320 and 390 px with the actions stacked full width | `bg-danger-soft`, `text-danger`, `bg-muted`, `Button color='danger'` with `shadow-destructive`, `shadow-dialog`; `BillingDialogLayout`, `BillingDialogActions`, `Select` | AC-03, AC-04, AC-10, AC-25, MV-04 |
| `Billing / Subscription / Scheduled cancellation / Desktop` (`updatedAt` 2026-12-04T16:16:17.918Z) | `/subscription`, `cancellation-scheduled` | 1481 × 1050 | Pill `Cancelamento agendado` (warning, `calendar-x`); plan card with the cancellation line and warning progress ("Acesso até 15 jul · não renova" in `text-warning`, weight 800; fill `--warning-vivid`); panel with `calendar-x` tile, "ACESSO ATÉ", date, explanation and primary `Manter assinatura` (`rotate-ccw`, `shadow-primary`); info alert; payment and billing cards without actions; consequence card | Resume loading ("Mantendo…"), Asaas failure alert in the panel, success, 409 (Spec-defined) | **Deviation (PRD wins):** the consequence text lists the Dashboard as blocked and drops "Dashboard (somente leitura)". **Deviation:** the plan line keeps the implemented wording. **Removed by the frame:** `Mudar para Fiscal`, `Alterar`, `Editar`, history | `bg-warning-soft`, `text-warning`, `bg-[var(--warning-vivid)]`, `bg-accent`, `bg-info-soft`, `text-info`; `PeriodProgress` (new tone), `PaymentMethodCard`, `BillingDataCard` | AC-11, AC-17, MV-01, MV-04 |
| `Billing / Subscription / Scheduled cancellation / Mobile` (`updatedAt` 2026-12-04T19:49:21.264Z) | `/subscription`, `cancellation-scheduled` | 390 × 960 | The cancellation line replaces the features line; full-width 44 px `Manter assinatura` with the helper "A renovação de 15 de julho volta a valer. Nada é cobrado agora." under it; payment card "Sem cobranças agendadas"; consequence card | As desktop | **Deviation:** the consequence card uses the same text as desktop (FR-05), not the frame's shorter one. Pix with a cancelled authorization has its own frame (AC-12) | As desktop | AC-11, AC-12, AC-25, MV-02, MV-04 |
| `Billing / Subscription / Active / Pix authorization cancelled / Desktop` (`updatedAt` 2026-12-11T15:26:27.072Z) | `/subscription`, `active`, authorization `cancelled` | 1481 × 1050 | The Active view with the FR-16 next charge, renewal label (`refresh-cw`), payment card title and hint (`qr-code`) | As the card frame | Same exclusions as the card frame | As the card frame; `PaymentMethodCard` | AC-33, MV-02, MV-04 |
| `Billing / Subscription / Active / Pix authorization cancelled / Mobile` (`updatedAt` 2026-12-11T15:26:27.609Z) | As above | 390 × 1081 | As above; the title and hint wrap | As above | As above | As above | AC-25, AC-33, MV-02 |
| `Billing / Subscription / Scheduled cancellation / Pix authorization cancelled / Desktop` (`updatedAt` 2026-12-11T15:23:01.284Z) | `/subscription`, `cancellation-scheduled`, authorization `cancelled` | 1481 × 1050 | The Scheduled view with the FR-16 charge method in the info alert; payment card with the FR-16 title and "Sem cobranças agendadas" | As the card frame | The consequence text follows the PRD (Dashboard blocked) | As the card frame | AC-12, MV-02, MV-04 |
| `Billing / Subscription / Scheduled cancellation / Pix authorization cancelled / Mobile` (`updatedAt` 2026-12-11T15:23:07.007Z) | As above | 390 × 977 | As above, with the FR-16 resume helper under `Manter assinatura` | As above | As above | As above | AC-12, AC-25, MV-02 |
| `Billing / Subscription / Dialog / Cancel subscription / Pix Automático / Desktop` (`updatedAt` 2026-12-11T15:25:16.153Z) | Cancel dialog, Pix authorization `pending` or `active` | 548 × 540 | `Dialog Cancel Subscription` with the FR-02 Pix sentence as a second paragraph of the danger alert | As the card dialog | Mobile follows the bottom sheet; no frame | As the card dialog | AC-34, MV-02 |
| `Billing / Subscription / Blocked / Desktop` (`updatedAt` 2026-12-04T20:03:18.789Z) | `/subscription`, effective `blocked` after a cancellation | 1481 × 1050 | Layout reference only: the existing Blocked view | — | **Spec-defined (Q14A, Q20A):** the title becomes FR-09's text; the frame's trial copy is not the target | Existing | AC-21, MV-03 |
| `Billing / Blocked module / Manager / Desktop` (`updatedAt` 2026-12-04T19:59:18.561Z) | A blocked operational route, Manager | 1481 × 1050 | Layout reference only | — | **Spec-defined:** FR-09's Manager text | Existing | AC-21, MV-03 |

**Required states and viewports:** every row above at its frame's viewport, plus 320 × 700 for
the dialog and the Scheduled view (AC-25). The icon registry gains `calendar-x` and `rotate-ccw`
from Lucide. No other token is introduced; `--warning-vivid` is used through its existing CSS
variable.

**Deferred frames (Q20A, recommended, not required):** the dialog at 390 px with the Asaas
failure alert; the Scheduled view with the resume failure alert; the Blocked view and the
blocked module page with the cancellation wording. Each is validated in the browser by MV-03 and
MV-04 against the layouts above. Frames that change after this Spec are a Design Contract
change. The Pix texts of FR-02 and FR-16 are drawn in the five Pix frames above, added on
2026-12-11 (Q22A).

## 3. Technical Contract

### packages/core

#### Domain

- `Subscription` and `SubscriptionUpdate` (existing): `SubscriptionUpdate['cancellationScheduledAt']`
  becomes `Date | null`, where `null` clears the column. No other field changes.
- `SubscriptionCancellation` (new entity) and its faker:

  ```ts
  export type SubscriptionCancellation = Entity & {
    subscriptionId: string
    establishmentId: string
    requestedByUserId: string
    requestedByName: string
    reason?: SubscriptionCancellationReason
    requestedAt: Date
    accessEndsAt: Date
    removedProviderPaymentIds: readonly string[]
    resumedAt?: Date
    createdAt: Date
    updatedAt: Date
  }
  ```

- `SubscriptionCancellation` bundles `SubscriptionCancellationCreate` (without `id`, `resumedAt`,
  `createdAt`, `updatedAt`) and `SubscriptionCancellationUpdate` (`Partial<Pick<…, 'resumedAt'>>`)
  in the entity file, as `subscription.ts` does.
- `SubscriptionCancellationReason` (new structure): a const object of the seven codes of section 2
  plus its type, like `SubscriptionStatus`.
- `SubscriptionSummary` (existing) gains `canCancel: boolean` (FR-01, computed in Core) and
  `cancellation?: { requestedAt: Date; requestedByName: string; accessEndsAt: Date }`.
- `SubscriptionResumedEvent` (new): name `billing/subscription.resumed`, payload
  `{ subscriptionId, establishmentId, resumedAt }`. `SubscriptionCancellationScheduledEvent` is
  unchanged and now has a producer. Neither has a consumer in this delivery. Resume stops
  emitting `SubscriptionReactivatedEvent`, which keeps its meaning for a blocked shop that pays
  again; no consumer of it exists outside tests.
- `BillingAccessStrategy` (existing): a `cancellation-scheduled` subscription whose
  `cancellationScheduledAt` has been reached is blocked, with the same result as an ended trial
  (status `blocked`, level `restricted`).
- `BillingCheckoutSettlementStrategy` (existing): a confirmed activation also sets
  `cancellationScheduledAt: null`.
- `SubscriptionCancellationStrategy` (new, pure, `BusinessRuleStrategy`): `execute({ subscription,
  now })` returns `{ canCancel, accessEndsAt? }`, where `canCancel` applies FR-01 on the effective
  status and `accessEndsAt` is the access end whenever `currentPeriodEndsAt` exists. It is reused
  by `CancelSubscriptionUseCase` and by the summary projection.
- `SubscriptionSummaryStrategy` (new, pure, `BusinessRuleStrategy`): `execute({ subscription,
  latestCheckout?, latestCancellation?, now })` returns `SubscriptionSummary`, using `BillingAccessStrategy` for
  the effective status and `SubscriptionCancellationStrategy` for `canCancel`. It is reused by
  `GetSubscriptionSummaryUseCase`, `CancelSubscriptionUseCase` and `ResumeSubscriptionUseCase`,
  so each controller executes one use case (`rest-layer-rules.md`).

Access-end arithmetic lives in `SubscriptionCancellationStrategy`: the last day of access
is the calendar date of `currentPeriodEndsAt` in UTC (Asaas date-only values are stored at UTC
midnight); the access end is 00:00 of the next calendar day in `America/Sao_Paulo`; "the due
date has begun" means `now` is at or after 00:00 of that date in `America/Sao_Paulo`. Use the
`Intl.DateTimeFormat` with `timeZone: 'America/Sao_Paulo'` held in a module-level constant of the
strategy file (the Asaas business calendar, not the shop's time zone; not exported), as Core's analytics use cases do. Core has no
runtime dependencies, so no date library is added, and no UTC offset is hardcoded.

#### Interfaces

- `BillingProvider` (existing members change):

  ```ts
  cancelSubscription(request: {
    providerSubscriptionId: string
    lastAccessDate: Date // date-only, UTC midnight of the due date
  }): Promise<{ removedPaymentIds: string[] }>
  resumeSubscription(request: {
    providerSubscriptionId: string
    removedPaymentIds: readonly string[]
  }): Promise<void>
  ```

  Both are safe to repeat: removing a charge that is already removed, or restoring one that is
  already restored, counts as done. Both undo their own partial work before throwing.
- `SubscriptionCancellationsRepository` (new): `add(subscriptionCancellation:
  SubscriptionCancellationCreate)`, `findLatestBySubscriptionId(subscriptionId)`,
  `replace(subscriptionCancellationId, changes: SubscriptionCancellationUpdate)` and
  `removeAll()`. It joins `BillingDatabaseRepositories` and is also injected on its own for the
  summary.
- `SubscriptionsRepository.replace` (existing) gains an optional third argument
  `{ expectedStatus?: SubscriptionStatus }`. With it, the update applies only while the stored
  status is that value and throws `ConflictError` otherwise.
- `SubscriptionChangeLock` (new port): `acquire(establishmentId, durationInMilliseconds):
  Promise<{ release(): Promise<void> } | undefined>` and `removeAll()`. Each use case passes FR-15's
  2 minutes. `undefined` means another change of that shop holds the lock.
  `release` frees only the lock that call took.
- `BillingService` (existing, consumed by the web) gains `cancelSubscription(input: { reason?:
  SubscriptionCancellationReason }): Promise<RestResponse<SubscriptionSummary>>` and
  `resumeSubscription(): Promise<RestResponse<SubscriptionSummary>>`.
- `TelemetryProvider`'s `OperationalProviderOperation` gains `cancelSubscription` and
  `resumeSubscription`.

#### Use cases

**`CancelSubscriptionUseCase`** (existing, rewritten). Request `{ establishmentId, userId,
userName, reason? }`; result `SubscriptionSummary`, built by `SubscriptionSummaryStrategy` from
the subscription, the latest checkout and the latest cancellation row read at the end. Dependencies: `BillingDatabase`, `BillingProvider`,
`DatetimeProvider`, `SubscriptionChangeLock`.

Both cancel and resume first call `acquire`. No lock: `ConflictError` with FR-15's message. Every
step below runs while holding it, and it is released in a `finally` block. A failed release is
ignored, because the lock expires, and never replaces the result or the original error.

1. Read the subscription. None: `NotFoundError('Assinatura não encontrada.')`.
2. If the stored status is `cancellation-scheduled` and `now` is before `cancellationScheduledAt`,
   return its summary unchanged.
3. Run `SubscriptionCancellationStrategy` and keep its `accessEndsAt`. `canCancel` false: `ConflictError('Esta assinatura não pode ser cancelada agora.')`.
4. Call `billingProvider.cancelSubscription` with the Asaas subscription id and
   `currentPeriodEndsAt`. Its errors propagate (503 from the adapter).
5. In one `database.run`: re-read; `replace(..., { status: CancellationScheduled,
   cancellationScheduledAt: accessEndsAt }, { expectedStatus: Active })`; add the history row with
   the removed ids; add `SubscriptionCancellationScheduledEvent`.
6. If step 5 throws: re-read outside the transaction. When the subscription is now
   `cancellation-scheduled`, return its summary (another request won; its Asaas state is the
   same).
   Otherwise call `billingProvider.resumeSubscription` with the removed ids, swallowing its
   error, and rethrow the original error.

**`ResumeSubscriptionUseCase`** (existing, rewritten). Request `{ establishmentId }`; result
`SubscriptionSummary`, built the same way. Same dependencies.

1. Read the subscription. None: `NotFoundError`. `active`: return its summary unchanged.
2. Not `cancellation-scheduled`, or `now` at or after `cancellationScheduledAt`:
   `ConflictError('Esta assinatura não pode ser mantida agora.')`.
3. Read the latest history row; use its removed ids (an empty list when there is no row).
4. Call `billingProvider.resumeSubscription`.
5. In one `database.run`: `replace(..., { status: Active, cancellationScheduledAt: null },
   { expectedStatus: CancellationScheduled })`; `replace(row.id, { resumedAt: now })` on the
   cancellations repository; add
   `SubscriptionResumedEvent`.
6. If step 5 throws: re-read; when now `active`, return its summary. Otherwise call
   `billingProvider.cancelSubscription` with the same `lastAccessDate`, swallowing its error, and
   rethrow.

**`GetSubscriptionSummaryUseCase`** (existing) gains the `SubscriptionCancellationsRepository`
dependency and delegates the projection to `SubscriptionSummaryStrategy`, which fills `canCancel`
and `cancellation` (FR-01, FR-11).

**`StartBillingCheckoutUseCase`** (existing): `previousSubscriptionStatus` is the effective status
from the access strategy (`blocked` or `trial`), not the stored one.

**`GetBillingAccessUseCase`** is unchanged; it follows the strategy.

**Automatic Pix (FR-16):** `CancelSubscriptionUseCase`, for a `pending` or `active`
`automatic-pix` payment method, passes it as `cancelled` to the same `replace`. It does not call
`BillingProvider.findPaymentMethod`.
`ApplyBillingProviderEventUseCase` applies authorization events to Pix shops whose effective
status is `active` or `cancellation-scheduled`. No port, table or response field changes.

### packages/validation

- `cancel-subscription-schema.ts` (new): `cancelSubscriptionSchema = z.object({ reason:
  z.enum(SubscriptionCancellationReason).optional() }).optional().transform((body) => body ??
  {})`, importing the Core structure, so a request without a body is accepted. An unknown code is
  a 422. Exported from `packages/validation/src/index.ts`.
- `subscription-summary-response-schema.ts` (existing): adds `canCancel` and the optional
  `cancellation` object with ISO date strings and a non-empty name.

### apps/server

#### REST

| Route | Profiles | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST /subscriptions/cancellation` | Manager | `{ reason?: code }` or none | 200 `SubscriptionSummaryResponseDto` | 401, 403, 404, 409, 422, 503, 500 |
| `DELETE /subscriptions/cancellation` | Manager | none | 200 `SubscriptionSummaryResponseDto` | 401, 403, 404, 409, 503, 500 |

- `CancelSubscriptionController` and `ResumeSubscriptionController` follow
  `StartBillingCheckoutController`: `@SubscriptionsController()`, `@RequiredProfiles([Manager])`,
  `@CurrentAccount()`, Swagger `@ApiResponse` for each status, no comments. The cancel controller
  passes `account.establishmentId`, `account.id` and `account.name`.
- Each controller executes its one use case, which returns the summary, and answers
  `SubscriptionSummaryResponseDto.from(summary)`. `@HttpCode(200)` on the `POST`.
- Neither route is behind the billing access guard.
- Both controllers pass the `SubscriptionChangeLock` token to their use case.
- `SubscriptionSummaryResponseDto` gains `canCancel` and the optional `cancellation`, a nested
  `SubscriptionCancellationResponseDto` (own file, `static from`, `date-time` metadata) exported
  from `rest/dtos/index.ts`.
- `GetCurrentSubscriptionController` injects the new repository token for the summary.
- `apps/server/rest-client/billing/subscriptions.rest` gains a cancel request with a reason, one
  without a body and the resume request.

#### Database

New table `billing_subscription_cancellations` (migration `0034_billing_cancellation`):

| Column | Type | Rules |
| --- | --- | --- |
| `id` | `uuid` | Primary key; generated by the repository with `crypto.randomUUID()`, as the Billing repositories do |
| `subscription_id` | `uuid` | Not null; no foreign key, like every Billing model, so history is never deleted by a cascade |
| `establishment_id` | `uuid` | Not null; no foreign key |
| `requested_by_user_id` | `uuid` | Not null; no FK into Identity, as `billing_acceptances` stores its user |
| `requested_by_name` | `text` | Not null |
| `reason` | enum `billing_subscription_cancellation_reason` | Nullable; the seven codes |
| `requested_at` | `timestamp with time zone` | Not null |
| `access_ends_at` | `timestamp with time zone` | Not null |
| `removed_provider_payment_ids` | `text[]` | Not null, default empty |
| `resumed_at` | `timestamp with time zone` | Nullable |
| `created_at`, `updated_at` | `timestamp with time zone` | Not null, default now |

Index `(subscription_id, requested_at desc)`. No change to `billing_subscriptions`: its
`cancellation_scheduled_at` exists since migration 0026.

- `DrizzleSubscriptionCancellationsRepository`, its mapper and Drizzle type follow the Billing
  repositories. `findLatestBySubscriptionId` orders by `requested_at desc`.
- `DrizzleSubscriptionsRepository.replace` adds `status = expectedStatus` to the `where` clause
  when given; no returned row is the existing `ConflictError`. Passing `null` for
  `cancellationScheduledAt` writes `NULL`.
- `BillingSeeder.clear()` injects the new token and calls its `removeAll()` before
  `subscriptionsRepository.removeAll()`.
- `DrizzleBillingDatabase` exposes the new repository inside transactions;
  `BILLING_REPOSITORIES.subscriptionCancellations` is bound and exported by
  `BillingDatabaseModule`.
- Generate with `pnpm --filter server db:migration:generate --name billing_cancellation`; never
  hand-edit the generated SQL or snapshot.

New table `billing_subscription_change_locks` (migration `0035_billing_change_lock`):

| Column | Type | Rules |
| --- | --- | --- |
| `establishment_id` | `uuid` | Primary key, so a shop has at most one lock; no foreign key |
| `lock_id` | `uuid` | Not null; identifies the request that holds the lock |
| `expires_at` | `timestamp with time zone` | Not null |

- `DrizzleSubscriptionChangeLock`, beside `DrizzleBillingDatabase` because it is not a repository,
  implements the port outside any transaction. `acquire` is one
  `insert … on conflict (establishment_id) do update … where expires_at <= now() returning`, so
  it is atomic and uses the database clock; the expiry is `now()` plus the duration Core passes.
  2 minutes covers a cancel or resume of the usual one or two charges with every request at the
  adapter's 10-second timeout. `release` deletes the row by `establishment_id` and `lock_id`.
- `BILLING_REPOSITORIES.subscriptionChangeLock` is bound and exported by `BillingDatabaseModule`;
  `BillingSeeder.clear()` calls its `removeAll()`.
- Generate with `pnpm --filter server db:migration:generate --name billing_change_lock`.

#### Messaging

Both events go to the outbox in the same transaction as the state change (existing
`eventsRepository` relay). No job is added or changed.

#### Provision

`AsaasBillingProvider` (existing) implements the two methods with the existing `track`,
`sendOrNotFound`, `ASAAS_TIME_ZONE` and date helpers. Paths are relative to `ASAAS_API_URL`,
which already ends in `/v3`. `track` records one telemetry entry per port call under the
method's operation; a failed undo step is recorded under the same operation, as `cancelCheckout`
records its clean-up:

- **`cancelSubscription`** (operation `cancelSubscription` on every call):
  1. `GET /payments?subscription={id}&status=PENDING&limit=100`; keep the charges whose
     `dueDate` is on or after `lastAccessDate` (`YYYY-MM-DD`).
  2. `DELETE /payments/{paymentId}` for each, in due-date order; a 404 counts as removed.
  3. `PUT /subscriptions/{id}` with `{ endDate: <lastAccessDate − 1 day> }`.
  4. On any failure in steps 2–3: `POST /payments/{paymentId}/restore` for each charge already
     removed, ignoring and recording their errors, then throw `ServiceUnavailableError`.
  5. Return the removed ids.
- **`resumeSubscription`** (operation `resumeSubscription`):
  1. `POST /payments/{paymentId}/restore` for each id; an answer saying the charge is not
     removed counts as restored.
  2. `PUT /subscriptions/{id}` with `{ endDate: null }`.
  3. On any failure: `DELETE` again the charges restored in this call, ignoring their errors, then
     throw `ServiceUnavailableError`.
- Every Asaas failure of these methods becomes `ServiceUnavailableError`; no response body or API
  key reaches the error.
- `SentryTelemetry`'s `PROVIDER_OPERATIONS` gains both operation names.
- `AsaasStubServer` gains defaults and overrides for the list, removal, restore and subscription
  update requests; `BillingModuleFixture` seeds active subscriptions with a provider id and
  period, cancellation rows and Asaas pending charges, and reads the history table.

### apps/web

#### UI

- **Active view:** renders `Cancelar assinatura` only when the summary's `canCancel` is `true`; the
  web does not evaluate the rule itself.
  Desktop: danger text link in the next-charge panel. Mobile: centered danger text button after
  the last card.
- **`CancelSubscriptionDialog`** (new): built on `BillingDialogLayout` and
  `BillingDialogActions`, which gain a danger tone (icon tile and confirm button) without
  changing existing dialogs. Holds the selected reason; submits through
  `useCancelSubscriptionAction`; FR-02 and FR-04 copy; errors in `BillingInlineAlert` above the
  actions; focus trap, `Esc` and focus return through the existing Base UI dialog and
  `useFinalFocus`.
- **`ScheduledCancellationView`** (new): FR-05 layout reusing `PlanCard`, `PeriodProgress`
  (new warning tone and end label), `SubscriptionStatusPill` (new `Cancelamento agendado`
  variant), `BillingSummaryCards`, `PaymentMethodCard` (new "sem cobranças agendadas" detail) and
  `BillingDataCard` (new option to hide `Editar`). `Manter assinatura` uses
  `useResumeSubscriptionAction`; FR-07 copy and focus.
- **View selection** (`use-subscription-page.ts`): `cancellation-scheduled` maps to the new view
  instead of `error`; `blocked` with a `cancellation` uses the FR-09 title.
- **Blocked module page** (`use-blocked-module-page.ts`): FR-09 Manager text when the summary has
  a `cancellation`.
- **Dates:** the last day of access is the São Paulo calendar date of `accessEndsAt` minus one
  day; the request date uses the shop time zone like the rest of the page.
- **Copy:** all new strings and the reason labels live in `billing-copy.ts`.
- **Cancelled Pix authorization:** `payment-method-presentation.ts` holds the new hint and charge
  method; the dialog receives from the page whether to show the Pix warning (FR-02, FR-16).
- **In progress:** the dialog and the Scheduled view tell the in-progress 409 apart by the
  message the server sends, which `billing-copy.ts` also holds (FR-04, FR-07).
- **Refresh:** both actions write the returned summary into the summary query and invalidate the
  billing access query, so the sidebar and guards follow without a reload.
- **Terms of Use:** FR-14 sentence in `terms-of-use.ts`.

#### REST

`BillingService` gains `cancelSubscription` (`POST /subscriptions/cancellation`, JSON body
`{ reason }` or `{}`) and `resumeSubscription` (`DELETE /subscriptions/cancellation`), both
returning the summary through `subscriptionSummaryMapper`, which parses `canCancel` and
`cancellation`.

### Path map

#### packages/core

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `packages/core/src/billing/domain/entities/subscription.ts` | Modify | FR-06, FR-08, AC-13, AC-20 | `cancellationScheduledAt` accepts `null` in updates |
| `packages/core/src/billing/domain/entities/subscription-cancellation.ts` | Create | FR-10, AC-05 | History entity with its create and update types |
| `packages/core/src/billing/domain/entities/index.ts` | Modify | FR-10 | Export |
| `packages/core/src/billing/domain/entities/fakers/subscription-cancellation-faker.ts` | Create | FR-10, AC-05, AC-13 | Test data |
| `packages/core/src/billing/domain/entities/fakers/index.ts` | Modify | FR-10 | Export |
| `packages/core/src/billing/domain/events/subscription-resumed-event.ts` | Create | FR-06, AC-13 | Resume event |
| `packages/core/src/billing/domain/events/index.ts` | Modify | FR-06 | Export |
| `packages/core/src/billing/domain/strategies/billing-access-strategy.ts` | Modify | FR-08, AC-18, AC-27 | Block at the access end |
| `packages/core/src/billing/domain/strategies/billing-checkout-settlement-strategy.ts` | Modify | FR-08, AC-20 | Activation clears the cancellation date |
| `packages/core/src/billing/domain/strategies/subscription-cancellation-strategy.ts` | Create | FR-01, FR-03, AC-01, AC-02, AC-05 | One `execute`: eligibility and access end |
| `packages/core/src/billing/domain/strategies/subscription-summary-strategy.ts` | Create | FR-11, AC-05, AC-13, AC-22 | Summary projection |
| `packages/core/src/billing/domain/strategies/index.ts` | Modify | FR-01, FR-11 | Export |
| `packages/core/src/billing/domain/structures/subscription-cancellation-reason.ts` | Create | FR-02, FR-03, AC-03, AC-06 | Seven reason codes |
| `packages/core/src/billing/domain/structures/subscription-summary.ts` | Modify | FR-01, FR-11, AC-01, AC-22 | `canCancel` and `cancellation` |
| `packages/core/src/billing/domain/structures/index.ts` | Modify | FR-03 | Export |
| `packages/core/src/billing/interfaces/billing-provider.ts` | Modify | FR-03, FR-06, AC-05, AC-13 | New cancel and resume signatures |
| `packages/core/src/billing/interfaces/subscription-cancellations-repository.ts` | Create | FR-10, AC-05, AC-13 | History port |
| `packages/core/src/billing/interfaces/subscriptions-repository.ts` | Modify | FR-03, FR-06, AC-09 | Expected-status guard on `replace` |
| `packages/core/src/billing/interfaces/billing-database.ts` | Modify | FR-10 | Adds the history repository |
| `packages/core/src/billing/interfaces/billing-service.ts` | Modify | FR-04, FR-07 | Web cancel and resume calls |
| `packages/core/src/billing/interfaces/subscription-change-lock.ts` | Create | FR-15, AC-28, AC-29 | Lock port |
| `packages/core/src/billing/interfaces/index.ts` | Modify | FR-10 | Export |
| `packages/core/src/billing/use-cases/cancel-subscription-use-case.ts` | Modify | FR-01, FR-03, AC-02, AC-05, AC-07, AC-09, FR-16 | Rewritten cancel, returns the summary |
| `packages/core/src/billing/use-cases/resume-subscription-use-case.ts` | Modify | FR-06, AC-13–AC-15, AC-09 | Rewritten resume |
| `packages/core/src/billing/use-cases/get-subscription-summary-use-case.ts` | Modify | FR-11, AC-22 | Cancellation in the summary |
| `packages/core/src/billing/use-cases/start-billing-checkout-use-case.ts` | Modify | FR-08, AC-19 | Effective previous status |
| `packages/core/src/billing/use-cases/tests/cancel-subscription-use-case.test.ts` | Create | AC-02, AC-05, AC-07, AC-09, FR-16 | Cancel rules |
| `packages/core/src/billing/use-cases/tests/resume-subscription-use-case.test.ts` | Create | AC-09, AC-13–AC-15 | Resume rules |
| `packages/core/src/billing/use-cases/tests/get-subscription-summary-use-case.test.ts` | Modify | AC-18, AC-22 | Cancellation and effective status |
| `packages/core/src/billing/use-cases/tests/get-billing-access-use-case.test.ts` | Modify | AC-18 | Block boundary |
| `packages/core/src/billing/use-cases/tests/start-billing-checkout-use-case.test.ts` | Modify | AC-19 | Previous status after a cancelled cycle |
| `packages/core/src/billing/use-cases/tests/apply-billing-provider-event-use-case.test.ts` | Modify | AC-19, AC-20, FR-16 | Decline keeps `blocked`; activation clears the date |
| `packages/core/src/billing/use-cases/apply-billing-provider-event-use-case.ts` | Modify | FR-16, AC-32 | Authorization events also while scheduled |
| `packages/core/src/billing/use-cases/tests/expire-billing-checkout-use-case.test.ts` | Modify | FR-08, AC-20 | Activation at the deadline clears the date |
| `packages/core/src/shared/interfaces/telemetry-provider.ts` | Modify | FR-13, AC-08, AC-16 | Two operations |

#### packages/validation

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `packages/validation/src/billing/cancel-subscription-schema.ts` | Create | FR-03, AC-06 | Optional reason code |
| `packages/validation/src/billing/subscription-summary-response-schema.ts` | Modify | FR-01, FR-11, AC-22 | `canCancel` and `cancellation` |
| `packages/validation/src/index.ts` | Modify | FR-03 | Exports the new schema |

#### apps/server

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `apps/server/rest-client/billing/subscriptions.rest` | Modify | FR-03, FR-06 | Examples |
| `apps/server/src/billing/billing.module.ts` | Modify | FR-03, FR-06 | Registers both controllers |
| `apps/server/src/billing/constants/billing-repositories.ts` | Modify | FR-11 | New token |
| `apps/server/src/billing/database/billing-database.module.ts` | Modify | FR-11 | Binds and exports the token |
| `apps/server/src/billing/database/billing-seeder.ts` | Modify | FR-10 | Clears the history before subscriptions |
| `apps/server/src/billing/database/drizzle/drizzle-billing-database.ts` | Modify | FR-10 | Repository in transactions |
| `apps/server/src/billing/database/drizzle/models/subscription-cancellation-model.ts` | Create | FR-10, AC-05 | Table |
| `apps/server/src/billing/database/drizzle/models/subscription-cancellation-reason-model.ts` | Create | FR-10, AC-06 | Enum |
| `apps/server/src/billing/database/drizzle/models/index.ts` | Modify | FR-10 | Export |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-subscription-cancellation.ts` | Create | FR-10 | Row type |
| `apps/server/src/billing/database/drizzle/types/entities/index.ts` | Modify | FR-10 | Export |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-subscription-cancellation-mapper.ts` | Create | FR-10 | Row ↔ entity |
| `apps/server/src/billing/database/drizzle/mappers/index.ts` | Modify | FR-10 | Export |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-subscription-cancellations-repository.ts` | Create | FR-10, AC-05, AC-13 | History repository |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-subscriptions-repository.ts` | Modify | FR-03, FR-06, AC-09 | Expected-status guard |
| `apps/server/src/billing/database/drizzle/repositories/index.ts` | Modify | FR-10 | Export |
| `apps/server/src/billing/database/drizzle/index.ts` | Modify | FR-15 | Exports the lock adapter |
| `apps/server/src/billing/database/drizzle/models/subscription-change-lock-model.ts` | Create | FR-15 | Lock table |
| `apps/server/src/billing/database/drizzle/drizzle-subscription-change-lock.ts` | Create | FR-15, AC-28, AC-29 | Lock adapter |
| `apps/server/src/billing/fixtures/asaas-stub-server.ts` | Modify | AC-05, AC-08, AC-13, AC-16 | New Asaas routes |
| `apps/server/src/billing/fixtures/billing-module-fixture.ts` | Modify | AC-05–AC-23 | Seeds and reads |
| `apps/server/src/billing/provision/asaas-billing-provider.ts` | Modify | FR-03, FR-06, FR-13, AC-05, AC-08, AC-13, AC-16, AC-26 | Adapter |
| `apps/server/src/billing/rest/controllers/cancel-subscription.controller.ts` | Create | FR-03, FR-12, AC-02, AC-05–AC-08, AC-23 | `POST` route |
| `apps/server/src/billing/rest/controllers/resume-subscription.controller.ts` | Create | FR-06, FR-12, AC-13–AC-16, AC-23 | `DELETE` route |
| `apps/server/src/billing/rest/controllers/get-current-subscription.controller.ts` | Modify | FR-11, AC-22 | Injects the repository |
| `apps/server/src/billing/rest/controllers/index.ts` | Modify | FR-03, FR-06 | Export |
| `apps/server/src/billing/rest/controllers/tests/cancel-subscription.controller.test.ts` | Create | AC-02, AC-05–AC-08, AC-23, FR-16 | Cancel route |
| `apps/server/src/billing/rest/controllers/tests/resume-subscription.controller.test.ts` | Create | AC-13–AC-16, AC-23 | Resume route |
| `apps/server/src/billing/rest/controllers/tests/get-current-subscription.controller.test.ts` | Modify | AC-22 | Summary shape |
| `apps/server/src/billing/rest/controllers/tests/get-billing-access.controller.test.ts` | Modify | AC-18 | Block boundary over HTTP |
| `apps/server/src/billing/rest/controllers/tests/start-billing-checkout.controller.test.ts` | Modify | AC-19 | Checkout after the block |
| `apps/server/src/billing/rest/dtos/subscription-summary-response.dto.ts` | Modify | FR-01, FR-11, AC-22 | `canCancel` and `cancellation` |
| `apps/server/src/billing/rest/dtos/subscription-cancellation-response.dto.ts` | Create | FR-11, AC-22 | Nested DTO |
| `apps/server/src/billing/rest/dtos/index.ts` | Modify | FR-11 | Export |
| `apps/server/src/analytics/rest/controllers/tests/get-sales-analytics.controller.test.ts` | Modify | AC-18 | 402 after a cancelled cycle |
| `apps/server/src/identity/rest/controllers/tests/search-global.controller.test.ts` | Modify | AC-18 | Search blocked after a cancelled cycle |
| `apps/server/src/shared/database/drizzle/migrations/0034_billing_cancellation.sql` | Generate | FR-10 | Migration |
| `apps/server/src/shared/database/drizzle/migrations/meta/0034_snapshot.json` | Generate | FR-10 | Snapshot |
| `apps/server/src/shared/database/drizzle/migrations/0035_billing_change_lock.sql` | Generate | FR-15 | Migration |
| `apps/server/src/shared/database/drizzle/migrations/meta/0035_snapshot.json` | Generate | FR-15 | Snapshot |
| `apps/server/src/shared/database/drizzle/migrations/meta/_journal.json` | Generate | FR-10 | Journal |
| `apps/server/src/shared/provision/telemetry/sentry-telemetry-provider.ts` | Modify | FR-13, AC-08 | Allowlist |

#### apps/web

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `apps/web/src/rest/services/billing-service.ts` | Modify | FR-04, FR-07 | Two calls |
| `apps/web/src/rest/mappers/billing/subscription-summary-mapper.ts` | Modify | FR-01, FR-11, AC-22 | Parses `canCancel` and `cancellation` |
| `apps/web/src/ui/billing/constants/billing-copy.ts` | Modify | FR-02, FR-04, FR-05, FR-07, FR-09, FR-16 | Copy and reason labels |
| `apps/web/src/ui/billing/constants/payment-method-presentation.ts` | Modify | FR-16, AC-12, AC-33 | Cancelled-authorization hint and charge method |
| `apps/web/src/ui/billing/hooks/use-cancel-subscription-action.ts` | Create | FR-04, AC-10 | Cancel mutation |
| `apps/web/src/ui/billing/hooks/use-resume-subscription-action.ts` | Create | FR-07, AC-17 | Resume mutation |
| `apps/web/src/ui/billing/hooks/use-format-last-access-date.ts` | Create | FR-05, FR-09 | Last day of access, shared by the subscription and blocked module pages |
| `apps/web/src/ui/billing/widgets/components/billing-dialog-layout/index.tsx` | Modify | FR-02 | Danger tone |
| `apps/web/src/ui/billing/widgets/components/billing-dialog-actions/index.tsx` | Modify | FR-02, FR-04 | Destructive confirm |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/index.tsx` | Modify | FR-05, AC-11 | Hide `Editar` |
| `apps/web/src/ui/billing/widgets/components/payment-method-card/index.tsx` | Modify | FR-05, AC-11, AC-12 | "sem cobranças agendadas" |
| `apps/web/src/ui/billing/widgets/components/payment-method-card/tests/payment-method-card.test.tsx` | Modify | AC-11, AC-12, FR-16 | New detail |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/tests/billing-data-card.test.tsx` | Modify | AC-11 | Hidden `Editar` |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/index.tsx` | Create | FR-02, FR-04, AC-03, AC-04, AC-10, FR-16 | Dialog |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/use-cancel-subscription-dialog.ts` | Create | FR-02, FR-04, AC-10, FR-16 | Dialog state |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/cancellation-summary/index.tsx` | Create | FR-02, AC-03 | Access and renewal box |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/cancellation-reason-field/index.tsx` | Create | FR-02, AC-03 | Optional reason select |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/tests/cancel-subscription-dialog.test.tsx` | Create | AC-03, AC-04, AC-10, FR-16 | Widget test |
| `apps/web/src/ui/billing/widgets/components/cancel-subscription-dialog/tests/use-cancel-subscription-dialog.test.ts` | Create | AC-10, FR-16 | Hook test |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/index.tsx` | Modify | FR-05 | Renders the new view |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/use-subscription-page.ts` | Modify | FR-01, FR-05, FR-09, AC-01, AC-21, FR-16 | View selection and titles |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/describe-subscription.ts` | Modify | FR-05, FR-09, FR-16 | Dates and texts |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/active-view/index.tsx` | Modify | FR-01, AC-01, FR-16 | Cancel action |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/active-view/cancel-subscription-button/index.tsx` | Create | FR-01, FR-02, AC-01 | Desktop and mobile cancel action |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/index.tsx` | Create | FR-05, FR-07, AC-11, AC-12, AC-17 | View |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/use-scheduled-cancellation-view.ts` | Create | FR-07, AC-17 | Resume state |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/tests/scheduled-cancellation-view.test.tsx` | Create | AC-11, AC-12, AC-17, FR-16 | Widget test |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/tests/use-scheduled-cancellation-view.test.ts` | Create | AC-17 | Resume states, focus and announcement |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/scheduled-cancellation-view/access-end-panel/index.tsx` | Create | FR-05, FR-07, AC-11 | Access-end side panel |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/billing-summary-cards/index.tsx` | Modify | FR-05 | Scheduled variant |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/plan-card/index.tsx` | Modify | FR-05 | Cancellation line |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/period-progress/index.tsx` | Modify | FR-05 | Warning tone and label |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscription-status-pill/index.tsx` | Modify | FR-05 | `Cancelamento agendado` |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/subscription-page.test.tsx` | Modify | AC-01, AC-11, FR-16 | Replaces the "no cancel" assertion |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/use-subscription-page.test.ts` | Modify | AC-01, AC-21, FR-16 | View selection |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/tests/use-checkout-return-message.test.ts` | Modify | FR-01, AC-01, FR-16 | Summary builder gains `canCancel` |
| `apps/web/src/ui/billing/widgets/components/trial-banner/tests/use-trial-banner.test.ts` | Modify | FR-01, AC-01 | Summary builder gains `canCancel` |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/use-blocked-module-page.ts` | Modify | FR-09, AC-21 | Wording |
| `apps/web/src/ui/billing/widgets/pages/blocked-module-page/tests/use-blocked-module-page.test.ts` | Modify | AC-21 | Wording |
| `apps/web/src/ui/identity/widgets/pages/legal-document-page/content/terms-of-use.ts` | Modify | FR-14, AC-24 | Sentence |
| `apps/web/src/ui/shared/widgets/components/icon/lucide-icon/icons.ts` | Modify | FR-02, FR-05, AC-03, AC-11 | `calendar-x` and `rotate-ccw` |
| `apps/web/src/ui/shared/widgets/components/icon/types/icon-name.ts` | Modify | FR-02, FR-05 | The two icon names |
| `apps/web/tests/billing/pages/subscription.page.test.ts` | Modify | AC-01, AC-03, AC-04, AC-10, AC-11, AC-17, AC-21, AC-22, AC-25, FR-16 | Playwright flows |
| `apps/web/tests/billing/pages/blocked-module.page.test.ts` | Modify | AC-21 | Wording |
| `apps/web/tests/fixtures/billing-module-fixture.ts` | Modify | AC-10, AC-11, AC-17, AC-21 | Scheduled state and the two routes |
| `apps/web/tests/identity/pages/legal-document.page.test.ts` | Modify | AC-24 | Sentence |

#### Documentation

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `documentation/features/billing/scoops-completo-cancellation/spec.md` | Create | FR-01–FR-16 | This Contract |

### Cross-layer flow and decisions

Cancel: web dialog → `POST /subscriptions/cancellation` → `CancelSubscriptionUseCase` →
`AsaasBillingProvider.cancelSubscription` (list, remove, `endDate`) → one transaction
(subscription, history row, outbox) → `SubscriptionSummaryStrategy` → 200 → web writes the
summary and invalidates access. Resume mirrors it with restore and `endDate: null`. Blocking has
no flow: `BillingAccessStrategy` compares `cancellationScheduledAt` with the clock on every read.

| Decision | Chosen approach | Alternative | Reason and accepted trade-off |
| --- | --- | --- | --- |
| Provider mechanism | Remove pending charges and set `endDate`; restore and clear (Q2A) | Deactivate the subscription; delete and recreate it | Keeps the original due date. Asaas cancels the Pix authorization, accepted in Q22A; depends on MV-01 and MV-02 |
| Confirmation | Synchronous Asaas answer (Q4A) | Webhook-confirmed pending state | Same guarantee with no new status or polling; a timeout that hid an applied change is repaired by the adapter's undo and by retries being safe |
| Blocking | Computed at read time (Q5A) | Scheduled job persisting `blocked` | Exact moment, issue 84 precedent; retention (PRQ-13) will need its own trigger |
| Summary in the answer | Cancel and resume return the summary through a shared Core strategy | The controller chaining a second use case | One controller executes one use case (`rest-layer-rules.md`); the projection lives once in Core |
| Cancel eligibility | Core computes `canCancel` in the summary | The web re-evaluating the rule | Business decisions stay out of the UI (`ui-layer-rules.md`); one implementation of the São Paulo date rule |
| Concurrency | A per-shop lock row with an expiry, taken before any Asaas call (Q21), plus the existing expected-status guard and re-read | A database row lock held across the Asaas calls; the status guard alone; queueing the second request | The guard alone let a failing request undo another request's charges. A transaction cannot stay open during provider calls. Accepted: the second request is refused, and a stopped server delays that shop for up to 2 minutes. A run slower than 2 minutes (many charges, all slow) loses the lock and could still overlap another |
| Removed charge ids | On the history row (Q11A) | Column on the subscription; listing removed charges at Asaas | The row already exists per cancellation; Asaas listing of removed charges is unconfirmed |
| Access end | 00:00 São Paulo after the due date (Q16A) | 00:00 on the due date | One date on every screen, matching the frames |

## 4. Verification Contract

**Before the first feature edit:** the Asaas Sandbox values in `apps/server/.env` from issue 85
and, for MV-01 and MV-02, local shops with a paid Sandbox card subscription and a paid Sandbox
Automatic Pix subscription with a `CREATED` or `ACTIVE` authorization. Creating those paid
subscriptions needs a webhook tunnel (`documentation/tooling.md`).

| Acceptance | Checker and permitted boundary | Expected assertion | Evidence target |
| --- | --- | --- | --- |
| AC-01 | `subscription-page.test.tsx`, `use-subscription-page.test.ts` with a fixed clock; Playwright `subscription.page.test.ts` with `billingFixture` route mocks | Action presence per state and viewport | evaluation.md |
| AC-02, AC-05–AC-07 | `cancel-subscription-use-case.test.ts` (mocked ports); `cancel-subscription.controller.test.ts` (real database, real adapter, `AsaasStubServer`) | Status gate, stub request order and bodies, row and outbox content, idempotent repeat, 404/409/422 | evaluation.md |
| AC-08, AC-16 | Controller tests with stub failures and a hang past the adapter timeout; spy on `TELEMETRY` | 503, undo requests, unchanged state, telemetry operation and error class | evaluation.md |
| AC-09 | Use-case tests with a throwing transaction | Compensation call or none, rethrow | evaluation.md |
| AC-03, AC-04, AC-10 | `cancel-subscription-dialog.test.tsx`, `use-cancel-subscription-dialog.test.ts`; Playwright | Content, focus trap, dismiss paths, loading, messages, focus and announcement | evaluation.md |
| AC-11, AC-12, AC-17 | `scheduled-cancellation-view.test.tsx`, `use-scheduled-cancellation-view.test.ts`; `subscription-page.test.tsx`; `billing-data-card.test.tsx`; `payment-method-card.test.tsx`; Playwright | Texts, absent actions, Pix variant, resume states | evaluation.md |
| AC-13–AC-15 | `resume-subscription-use-case.test.ts`; `resume-subscription.controller.test.ts` | Restore order, status `active` despite a future trial end, row and outbox, 409 at the exact boundary, idempotent `active` | evaluation.md |
| AC-18 | `get-billing-access-use-case.test.ts`, `get-subscription-summary-use-case.test.ts` at the boundary instant; `get-billing-access.controller.test.ts` (`GET /subscriptions/access`); `get-sales-analytics.controller.test.ts` (402 on an operational route); `search-global.controller.test.ts` (no operational results) | `full` before, `restricted`/`blocked` from the instant on | evaluation.md |
| AC-19, AC-20 | `start-billing-checkout-use-case.test.ts`, `start-billing-checkout.controller.test.ts`, `apply-billing-provider-event-use-case.test.ts` | Previous status `blocked`; decline keeps `blocked`; activation clears the date | evaluation.md |
| AC-21 | `use-subscription-page.test.ts`, `use-blocked-module-page.test.ts`; Playwright `blocked-module.page.test.ts` and `subscription.page.test.ts` | Cancellation wording only for cancelled shops; Operator unchanged | evaluation.md |
| AC-22 | `get-subscription-summary-use-case.test.ts`; `get-current-subscription.controller.test.ts`; Playwright mapper path | Presence and absence of `cancellation`; parsed dates | evaluation.md |
| AC-23 | Both new controller tests with the fixture's two shops | 401, 403, isolation | evaluation.md |
| AC-24 | `legal-document.page.test.ts` | Sentence and unchanged version | evaluation.md |
| AC-25 | Playwright at 320 px, 390 px and 1440 × 700 (no screenshots in tests); MV-04 | No overflow, sheet layout, visible focus, keyboard path | evaluation.md |
| AC-26 | MV-01, MV-02 | Real Asaas effects | evaluation.md |
| AC-27 | MV-03 | Real block | evaluation.md |
| AC-28, AC-29 | Use-case tests with a mocked `SubscriptionChangeLock`; controller tests with the real lock, the first request held at the provider port, and a seeded expired lock. Expiry is proven only by the controller tests | Refusal, no side effect, release after success and failure, takeover after expiry | evaluation.md |
| AC-30 | Hook tests of the dialog and the Scheduled view; Playwright `subscription.page.test.ts` | Message, enabled actions, focus and summary re-read | evaluation.md |
| AC-31–AC-34 | Use-case tests; `cancel-subscription.controller.test.ts` against the Asaas stub; web widget tests; Playwright `subscription.page.test.ts` | Stored status, ignored shops, exact texts, warning only where due | evaluation.md |

**Mutation checks:**

- Run `pnpm --filter @scoops/core test:mutation --files src/billing/use-cases/cancel-subscription-use-case.ts src/billing/use-cases/resume-subscription-use-case.ts src/billing/use-cases/get-subscription-summary-use-case.ts src/billing/use-cases/get-billing-access-use-case.ts src/billing/use-cases/start-billing-checkout-use-case.ts src/billing/use-cases/apply-billing-provider-event-use-case.ts`.
- **Pass conditions:** no surviving mutant on the use-case branches: the idempotent returns, the
  `NotFoundError` and `ConflictError` paths, refusing without the lock and releasing it, passing `expectedStatus` to `replace`, the re-read
  before compensating, the compensation call and the effective previous status. The strategy
  boundaries (due date begun, access end reached) are not mutated by the tool; they are covered
  through the use-case tests at the exact instants. Billing thresholds stay suspended in CI
  (issue 85, Q24A); any other surviving mutant is killed or recorded as equivalent in an `FND-*`
  entry.

**Commands:**

| Command | Purpose and prerequisites |
| --- | --- |
| `pnpm --filter @scoops/core test` | Core unit tests |
| `pnpm --filter @scoops/core test:mutation --files …` | Targeted mutation run above |
| `pnpm --filter @scoops/validation check:lint` and `check:types` | Validation package |
| `pnpm --filter server db:migration:generate --name billing_cancellation` | Generates `0034_billing_cancellation` |
| `pnpm --filter server db:migration:generate --name billing_change_lock` | Generates `0035_billing_change_lock` |
| `pnpm --filter server exec vitest run --project controllers src/billing src/analytics/rest/controllers/tests/get-sales-analytics.controller.test.ts src/identity/rest/controllers/tests/search-global.controller.test.ts` | Changed controller tests; needs the test PostgreSQL from Tooling |
| `pnpm --filter server exec vitest run --project jobs src/billing` | Billing job tests, which run the changed settlement strategy |
| `pnpm --filter web exec vitest run src/ui/billing src/ui/shared/widgets/components/icon` | Changed widget and hook tests |
| `pnpm --filter web exec playwright test tests/billing tests/identity/pages/legal-document.page.test.ts` | Changed Playwright suites only; the full suite runs in CI |
| `pnpm check:changed` | Types, lint and complexity for changed files |
| `pnpm check:architecture`, `pnpm check:test-integrity`, `pnpm check:spec-implementation -- documentation/features/billing/scoops-completo-cancellation/spec.md` | Boundaries, test ownership and Path map parity |

### MV-01 — Card cancel and resume in the Asaas Sandbox

- **Acceptance:** AC-05, AC-13, AC-26.
- **Prerequisites:** `docker compose ps` healthy; server on `http://localhost:4444` and web on
  `http://localhost:4000`; a Manager of a shop with a paid Sandbox card subscription whose stored
  period end is ahead.
- **Viewport and frame:** 1440 × 900; `Billing / Subscription / Active / Desktop`,
  `Dialog Cancel Subscription`, `Billing / Subscription / Scheduled cancellation / Desktop`.

1. In the Asaas Sandbox, record the subscription's pending charges (ids, due dates) and `endDate`.
2. Sign in with the Playwright CLI, open `/subscription`, activate `Cancelar assinatura`, choose a
   reason and activate `Confirmar cancelamento`.
3. In the Sandbox, confirm the pending charges due on or after the due date are removed and
   `endDate` is the day before; confirm no new charge exists.
4. Activate `Manter assinatura`.
5. In the Sandbox, confirm the same charge ids are back with the same due dates, `endDate` is
   empty and no charge was created or paid.

**Expected proof:** the screens of FR-04, FR-05 and FR-07; the 200 responses; the history row
with the reason, removed ids and resume time; the outbox events; no console errors or failed
requests.

**Capture and comparison:** fresh screenshots in `apps/web/.playwright-cli/screenshots/` after
steps 2 and 4, compared with the named frames; paths and results in Evaluation.

**Cleanup:** stop the server and web processes started for the run.

### MV-02 — Automatic Pix cancel and resume in the Asaas Sandbox

- **Acceptance:** AC-12, AC-26, AC-31, AC-33.
- **Prerequisites:** as MV-01, with a paid Automatic Pix subscription whose authorization is
  `CREATED` or `ACTIVE`.
- **Viewport and frame:** 390 × 844; `Billing / Subscription / Scheduled cancellation / Pix authorization cancelled / Mobile`.

1. Record the authorization status, the pending charges and `endDate` in the Sandbox.
2. Cancel from the mobile layout, then resume.
3. After each step, read the authorization and the charges in the Sandbox.

**Expected proof:** the charges removed then restored with the same ids; the authorization
`CANCELLED` after both steps; the FR-02 warning before the cancel and the FR-16 texts after each
step, including on the screen the cancel returns to, before any reload. Record what Asaas answers
right after the cancel, and keep the tunnel open so the authorization webhooks arrive.

**Capture and comparison:** fresh 390 px screenshots compared with the mobile frame.

**Cleanup:** as MV-01.

### MV-03 — Block at the access end

- **Acceptance:** AC-21, AC-27.
- **Prerequisites:** a local shop in `cancellation-scheduled` from MV-01 or a cancel against the
  stub.

1. With an explicit SQL statement on the local database only, set the shop's
   `billing_subscriptions.cancellation_scheduled_at` to one minute in the past.
2. As the Manager, open `/subscription`, then `/orders`; as the Operator, open `/orders`.
3. As the Manager, open the checkout summary from `Assinar agora`, then close it.

**Expected proof:** FR-09 wording, the 402 on the operational request, the Operator text
unchanged, the summary dialog opening.

**Capture and comparison:** fresh desktop screenshots; the Blocked frames are a layout
reference only, since their copy is the trial's.

**Cleanup:** restore the original value or cancel again through the interface; stop processes.

### MV-04 — Visual, responsive and keyboard pass

- **Acceptance:** AC-04, AC-11, AC-25.
- **Prerequisites:** the stub-backed or Sandbox-backed states above.
- **Viewport and frame:** 1440 × 900 and 320 × 700 and 390 × 844; every frame in the Design
  Contract.

1. Capture the Active view, the dialog (empty, with a reason, loading, Asaas failure) and the
   Scheduled view at each viewport.
2. With the keyboard only, open the dialog, move through every control, dismiss with `Esc`,
   reopen, confirm, then resume.

**Expected proof:** no horizontal overflow; readable dialog and consequences at 320 px; visible
focus; focus return and the announcements of FR-04 and FR-07.

**Capture and comparison:** fresh screenshots in `apps/web/.playwright-cli/screenshots/`,
compared with the frames and with the deviations of the Design Contract.

**Cleanup:** stop processes.

## 5. Documentation alignment and revision history

| Authority | Applies to | Alignment |
| --- | --- | --- |
| `documentation/prds/billing.md` PRQ-04, PRQ-05, PRQ-08, Journey G | Product behavior | Amended on 2026-12-11 for Q22A: PRQ-08 gains the Automatic Pix rule and PRQ-04 names that exception. Coverage and boundaries are in section 1. |
| `documentation/architecture.md` | Outbox, provider calls, telemetry | Confirmed |
| `documentation/modules.md` | Billing ownership | Confirmed; the Manager's name is copied from the signed-in account, with no read into Identity. |
| `documentation/rules/core-package-rules.md`, `use-case-testing-rules.md`, `code-conventions-rules.md` | Entity, structure, strategy, ports, use cases and tests | Confirmed, with one known deviation: `SubscriptionCancellationCreate` and `SubscriptionCancellationUpdate` share the entity file, against "one exported type per file", to match every existing Billing entity (`subscription.ts`, `billing-checkout.ts`) |
| `documentation/rules/validation-package-rules.md` | Input and response schemas | Confirmed |
| `documentation/rules/rest-layer-rules.md`, `controllers-testing-rules.md` | Routes, DTO, `.rest`, controller tests against the stub | Confirmed |
| `documentation/rules/database-layer-rules.md` | Table, migration, repository | Confirmed |
| `documentation/rules/messaging-layer-rules.md` | Outbox events without consumers | Confirmed |
| `documentation/rules/provision-layer-rules.md` | Asaas adapter, telemetry allowlist | Confirmed |
| `documentation/rules/ui-layer-rules.md`, `widget-testing-rules.md` | Dialog, view, hooks, tests | Confirmed |
| `documentation/rules/doop-rules.md`, `documentation/design.md` | Frames and tokens | Confirmed; frames read only, deviations in the Design Contract |
| `test-integrity.config.mjs`, `.dependency-cruiser.mjs` | Test ownership and boundaries | Confirmed; no new exception expected |

| Revision | Date | Material change and reason |
| --- | --- | --- |
| 1 | 2026-12-10 | Initial Contract from issue 86 and decisions Q1A–Q20A (Q3B; Q6A replaced by Q16A after the frames), with the Spec Reviewer's compatibility corrections: the summary returned through a Core strategy instead of a chained use case, `canCancel` computed in Core, `Intl` instead of a date library, the repository `replace` vocabulary, the seeder, the Core-owned reason enum and validation export, the nested response DTO, no foreign keys on the history table, the owning controller tests for the 402 and global search, the card and hook tests, the icon type, relative Asaas paths, telemetry granularity and the test commands; after re-review, single-`execute` strategies and the recorded entity-type deviation. No product behavior changed. Opened after the review reported no remaining blocker. |
| 1 | 2026-12-10 | Non-material Path map correction: added the trial banner and checkout return message hook tests, which build `SubscriptionSummary` and need its new `canCancel` field. The Contract is unchanged. |
| 1 | 2026-12-10 | Non-material Path map correction found while implementing: added the expiry use-case test, whose activation assertions must expect the cleared cancellation date. The Contract is unchanged. |
| 1 | 2026-12-10 | Non-material Path map correction found while implementing: added the two child widgets of the cancel dialog, required by the function-length gate and the child-widget rule. The Contract is unchanged. |
| 1 | 2026-12-10 | Non-material Path map correction found while implementing: added the cancel button and access-end panel child widgets of the subscription page. The Contract is unchanged. |
| 1 | 2026-12-10 | Non-material wording correction from the implementation review: FR-01 and AC-02 now exclude the repeated request that FR-03 and AC-07 already answer with 200. The Contract is unchanged. |
| 1 | 2026-12-10 | Non-material Path map correction from the implementation review: added the shared last-access-date hook. The Contract is unchanged. |
| 2 | 2026-12-11 | Material amendment approved by the user, from review findings FND-14 and FND-09: overlapping cancel or resume requests could undo each other's Asaas changes. Adds Q21, FR-15, AC-28–AC-30, the `SubscriptionChangeLock` port, the lock table and the in-progress feedback. |
| 2 | 2026-12-11 | Non-material Path map correction found while implementing: added the Drizzle barrel that exports the lock adapter. The Contract is unchanged. |
| 3 | 2026-12-11 | MV-02 disproved that the Pix authorization survives a cancel. Added Q22A, FR-16, AC-31–AC-34, the dialog warning, five Pix frames, revised AC-12, AC-26 and MV-02, and amended the PRD |
| 3 | 2026-12-11 | Non-material changes before and during implementation: the user-approved "por e-mail" wording of the FR-16 hint, and the Path map rows of the web files and tests that carry FR-16. |
| 4 | 2026-12-11 | MV-02 saw a read right after a cancel not return `CANCELLED`. Added Q23A: the cancel marks the authorization `cancelled` without reading it. Revised FR-16, AC-31, MV-02 and the limitations |
