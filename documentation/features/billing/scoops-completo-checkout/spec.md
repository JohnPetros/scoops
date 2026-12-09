---
title: Scoops Completo subscription checkout
status: completed
revision: 3
source:
  type: issue
  ref: https://github.com/JohnPetros/scoops/issues/85
scope:
  - packages/core (Billing domain, interfaces and use cases)
  - packages/validation (Billing input, response, webhook, event, route-search and environment schemas)
  - apps/server (Billing REST, database, messaging and provision; HTTP trust proxy; deploy configuration)
  - apps/web (Subscription page, billing dialogs, trial banner, REST client and legal pages)
  - Doop canvas `Scoops`, page `💳 Billing`
last_updated_at: 2026-12-09
evaluation: ./evaluation.md
---

# Completed outcome

Revision 3 delivered the Scoops Completo subscription checkout with Asaas across Core, Validation, Server and Web: billing details and acceptance of the Terms and Privacy Policy, one open checkout attempt per shop, card on the Asaas hosted Checkout and Automatic Pix, activation only from the provider read-back, bounded expiry of unpaid attempts, the CEP address lookup and, from the review of PR 89, the validated trusted-proxies list, the Pix authorization read at activation, the recovery paths for Asaas failures and the Back-button reset. Evidence, findings and the PR CI results are in [`evaluation.md`](./evaluation.md). MV-05 (the staging proof of the trusted-proxy case) runs after merge.

# Scoops Completo subscription checkout

## 1. Context and scope

**Objective:** a Manager of a shop in trial or blocked enters billing data, accepts the Terms
of Use and the Privacy Policy, chooses credit card or Automatic Pix and pays `Scoops Completo`
(R$ 99,90 per month) on a page hosted by Asaas. Only a payment that Asaas confirms activates
the subscription. A confirmed payment ends the remaining trial days and starts the monthly
cycle, and on a blocked shop it restores full access within 60 seconds without changing data.

**Baseline and gap:**
- The Subscription page has Trial, Blocked and preparing views. `Assinar agora` only announces
  "O checkout abre em breve. Nada é cobrado agora." (`use-subscription-page.ts`), and the trial
  banner links to `/subscription`.
- Core has `BillingProfile`, `BillingAcceptance`, `BillingProvider`,
  `CreateBillingCheckoutUseCase` and `ProcessBillingWebhookUseCase`, but nothing calls them.
  `CreateBillingCheckoutUseCase` sets `initial-payment-pending` as soon as a session is created
  and calls the provider between two transactions with no duplicate guard.
  `ProcessBillingWebhookUseCase` applies events synchronously, uses event names Asaas does not
  send (`subscription.activated`, `charge.paid`) and turns a failed first payment into
  `grace-period`.
- The server has no Asaas adapter, no billing-data, acceptance, checkout or webhook route, and
  no table behind `BillingProfilesRepository`, `BillingAcceptancesRepository` or
  `BillingProviderEventsRepository`: `DrizzleBillingDatabase` wires them to
  `Unavailable*Repository` classes that answer `ServiceUnavailableError`.
- Express `trust proxy` was unset before this delivery, so the server could not read the Manager's IP.
- The Terms of Use (`0.2 — minuta`) and the Privacy Policy (`0.1 — minuta`) describe paid
  contracting as future, and only the web knows their versions.

**Depth:** `complete`. The delivery spans four workspaces, adds four tables, a public webhook,
two background jobs and a payment-provider adapter, and carries payment, security, concurrency
and tenancy risk.

**Scope:**
- the Billing Details dialog for first entry and for editing, with Brazilian field rules;
- the checkout summary with the payment-method choice and the acceptance, opened from the
  Trial and Blocked views and from the trial banner;
- acceptance evidence, the Asaas customer and one open checkout attempt per shop, through the
  hosted Checkout for card and an API subscription invoice for Automatic Pix;
- the authenticated webhook, stored and applied in the background after reading the payment
  back from Asaas;
- the `Pending initial payment` and `Active` screens, the open-attempt notice and the five
  return messages;
- the Asaas configuration, the trust-proxy setting and the documentation listed in section 5.

**Added beyond the source issue** (approved in the decision ledger, kept visible here):

| Item | Decision | What it adds |
| --- | --- | --- |
| Deadline check | Q22A | When an attempt's 60 minutes run out, a job asks Asaas whether it was paid and either activates the shop or expires the attempt, for card and Pix. |
| Legal text | Q23B, Q26A, Q27A | Terms §3 and Privacy §2 and §4 get the approved paid-contracting wording, and the versions move to `0.3 — minuta` and `0.2 — minuta`. |

**Exclusions:**

| Excluded item | Where it belongs |
| --- | --- |
| Cancelling and resuming renewal | #86 (PRQ-08) |
| Renewals, renewal failure, grace period | PRQ-06 |
| Changing the payment method, `Alterar` on the Active screen | PRQ-07 |
| Refund and chargeback | PRQ-09 |
| Charge history, receipts, the `Histórico de cobranças` table, a charges table | PRQ-10 (Q13A) |
| NFS-e for Scoops' own charges | PRQ-11 |
| Scoops billing notifications | PRQ-12 (Asaas's own emails stay on, Q25A) |
| Billing audit records | PRQ-15 (Q24A) |
| Billing metrics | PRQ-18 (Q24A) |
| `Scoops Fiscal`, `Mudar para Fiscal`, invoice quota | PRQ-19, PRQ-20 |
| Periodic reconciliation of subscriptions | PRQ-16 (Q22A covers only each attempt's deadline) |
| Webhook rate limiting | Q24A |
| CEP address lookup (previously excluded) | Absorbed into this Spec on 2026-12-08 as FR-18, see revision 2; no longer an exclusion |
| Lifting `--exclude-modules billing` from the CI mutation gate | Q24A; local mutation runs stay |
| `NonRetriableError` in existing jobs, seed data for Active or Pending shops | Q24A |

**Resolved decisions** (the full questions are in the authoring conversation; each answer
below is binding):

| Q | Decision |
| --- | --- |
| Q1A | The Manager chooses the method in Scoops. Card uses the Asaas hosted Checkout; Automatic Pix uses an Asaas API subscription and its first charge's invoice page. |
| Q2A | The Active screen has the plan card with its period, the next charge, a read-only payment method and the billing data with a working `Editar`. |
| Q3A | The webhook stores the provider event and an outbox event in one transaction and answers 200; a job applies it, one at a time per shop. |
| Q4A | Billing data relies on Supabase encryption at rest and TLS in transit; no application-level encryption. |
| Q5A | A core Billing constant holds the current legal document versions; the browser never sends them. |
| Q6A | `Pending initial payment` starts only when Asaas reports a first payment under risk analysis. |
| Q7A | One open attempt per shop. The same method reopens it; the other method cancels it at Asaas and opens a new one. |
| Q8A | Attempts last 60 minutes for both methods. |
| Q9A | Pix opens in the same tab, with an automatic return after payment. |
| Q10A | Billing data stays in Scoops until `Ir para pagamento`, which creates or updates the Asaas customer; afterwards each edit updates Asaas in the same request. |
| Q11B | The webhook checks the token and the structure; the job reads the payment back from Asaas before applying any effect. |
| Q12A | A Pix payment made without authorizing Automatic Pix still activates, and the payment method shows the authorization as pending. |
| Q13A | No charges table; the attempt keeps the Asaas payment id. |
| Q14A | Express `trust proxy` is set so `request.ip` holds the Manager's address on the browser path. Revision 3 replaces its original fixed count of 2 hops with Q29B. |
| Q29B | The trusted proxies are a validated server setting, `SCOOPS_SERVER_TRUSTED_PROXIES`, a list of IP addresses, CIDR ranges or Express presets (default `loopback, linklocal, uniquelocal`). Express reads `X-Forwarded-For` from the right and stops at the first address that is not trusted, so a caller that reaches the server directly cannot forge the stored IP. Chosen over a fixed hop count, which is wrong for one of the two paths into the server (through the web proxy, or on the server's own public domain). The user answered Q29 after review thread `discussion_r4847679650`. |
| Q15A | `/design` drew the method choice, the first-entry dialog and the `Pending initial payment` screen before this Spec. |
| Q16A | The trial banner links to `/subscription?checkout=start`. |
| Q17A | Return messages come from `/subscription?checkout=success\|cancelled\|expired`; `Payment confirmed` and `Payment declined` need the server's state. |
| Q18A | The page polls every 3 s for up to 2 minutes; `Atualizar status` is always available. |
| Q19B | Input is formatted while typing and stored without punctuation; CPF and CNPJ use check digits, and CNPJ also accepts the alphanumeric format. |
| Q20A | `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN` and `ASAAS_API_URL` are required in every mode. |
| Q21A | Tests run the real Asaas adapter against a local HTTP stub. |
| Q22A–Q25A | Deadline check included; legal text included (Q23B); other related items excluded; Asaas emails stay on. |
| Q26A, Q27A | Legal versions `0.3 — minuta` and `0.2 — minuta` with the approved wording. |
| Q28C | Card and Pix are validated locally through a tunnel against the Asaas Sandbox before the PR, and a short staging check runs after merge, before production. |

Repository facts settled without a question: trial dates stay as history when the subscription
activates (architecture invariant 8); `BillingProvider` operations for other issues stay as typed
unavailable stubs; field errors come from the shared schema in the browser and the server answers
invalid input with its generic 422; the Blocked view of the Subscription page is the "blocked
state" entry point, and the blocked-module page keeps `Ver assinatura`.

**Accepted assumptions and launch conditions:**
- Asaas must approve Automatic Pix for the production account before launch. This does not keep
  the delivery open.
- The legal text gets a final review before launch (Q26A).
- Whether Asaas accepts an alphanumeric CNPJ is checked in the Sandbox (MV-01). If it does not,
  the Manager gets the generic invalid-data message at `Ir para pagamento`.
- The card read-back path (how the adapter finds the subscription and payment Asaas created for a
  hosted checkout) and the automatic return on a Pix subscription's first charge are confirmed in
  the Sandbox (MV-01, MV-02). If the automatic return is unavailable, only the redirect is lost:
  the Manager comes back through the browser and sees the open attempt.
- The staging check (MV-05) runs after merge and before production.

**Known limitation:** until PRQ-06, Asaas charges renewals on its own (the card every month, or
Pix as authorized). Scoops stores those events without acting on them: the shop stays `Active`
with full access, but the period shown does not advance after the first month.

| Source requirement | Coverage | Boundary |
| --- | --- | --- |
| PRQ-03 Holder, billing data and acceptance | full | NFS-e use of the data stays with PRQ-11. |
| PRQ-04 Checkout and payment methods | full | Provider constraint (Q12A): later Pix charges are debited automatically only after the Manager authorizes Automatic Pix in the bank app; otherwise they arrive as ordinary monthly Pix charges. Only `Scoops Completo` is offered. |
| PRQ-05 Subscription and access control states | partial | `Pending initial payment`, `Active` and reactivation of a blocked shop. Other states stay with their requirements. |
| PRQ-16 Integration, reliability and security | partial | Webhook authenticity and structure, idempotence, asynchronous processing, read-back, pending operations, unavailability, secrets, separate environments and encryption. Periodic reconciliation, alerts and backoffice are excluded. |
| PRQ-17 Navigation, responsiveness and accessibility | partial | The new Subscription states and dialogs, from 320 px, WCAG 2.2 AA. |
| PRQ-02 Free trial | partial | A pending or declined first payment keeps a valid trial until its original end. |
| Journeys B and C | full for the paying part | NFS-e issuance and charge records (Journey B step 7) are excluded. |
| Journey M | partial | Asaas unavailability during checkout, editing and the jobs. |

**Design review decisions** (taken while closing the `/design` review, no product question
needed):
- While an attempt is open, the Trial and Blocked views hide their own `Assinar agora`. The
  open-attempt notice offers both continuing and switching method.
- `Editar` in the checkout summary replaces the summary with the Billing Details dialog and
  returns to the summary after saving or cancelling.
- When the shop is in `Pending initial payment`, its status screen replaces the
  `Processing payment` return message.
- Desktop dialogs taller than the viewport keep their header and footer pinned and scroll the
  body, like the mobile sheets (FR-15).

## 2. Behavior Contract

| ID | PRQ/source coverage | Required behavior |
| --- | --- | --- |
| FR-01 | PRQ-03 | **First entry of billing data.** When the shop has no billing data, starting the checkout opens the Billing Details dialog before the summary. It asks for the holder type (`Pessoa física` or `Pessoa jurídica`, company selected by default), the name (`Nome completo` or `Razão social`), the CPF or CNPJ, the billing email, the phone, and the fiscal address: CEP, street, number, optional complement, neighbourhood, city and state. Input rules: the CPF and the CNPJ pass their check digits, and the CNPJ also accepts the alphanumeric format; the phone has an area code and 10 or 11 digits; the CEP has 8 digits; the state is one of the 27 UFs; the number is digits or `S/N`. Values are formatted while typing and sent and stored without punctuation, with the alphanumeric CNPJ in upper case. `Continuar` saves the data in Scoops only and opens the summary. `Cancelar` and `X` close without saving. Each invalid field shows its message under it, linked to the field, and the first invalid field receives focus. |
| FR-02 | PRQ-03 | **Editing billing data.** `Editar` in the summary, on `Pending initial payment` and on `Active` opens the same dialog prefilled, with the subtitle "Atualize o titular e o endereço fiscal.", the note "As alterações valem para cobranças e notas futuras. Documentos já emitidos não serão alterados." and the actions `Cancelar` and `Salvar alterações`. From the summary, the dialog takes the summary's place and returns to it after saving or cancelling. Once the shop has an Asaas customer, saving also updates that customer in the same request. If Asaas is unavailable, nothing is saved and the dialog keeps the values and shows "Não foi possível salvar agora. Tente novamente em instantes." If Asaas refuses the data, the server answers 400, nothing is saved and the dialog shows "O Asaas não aceitou esses dados. Confira e tente novamente." |
| FR-03 | PRQ-04, PRQ-01 (offer) | **Checkout summary.** `Assinar agora` on the Trial and Blocked views, the trial banner (through `/subscription?checkout=start`) and the return-message and notice actions open the summary, or FR-01 first when billing data is missing. The summary shows `Scoops Completo`, "Mensal · impostos inclusos · sem outras taxas", R$ 99,90 /mês, `Cobrança hoje` R$ 99,90, and `Próxima cobrança` with the same day next month and R$ 99,90. While the trial is valid, it also shows `Teste gratuito` with "Termina hoje (faltavam N dias)". It then shows the method choice (`Cartão de crédito`, "Cobrança automática a cada renovação.", selected by default; `Pix Automático`, "Autorize uma vez no seu banco."), the billing-data card with `Editar`, the secure-payment note, the acceptance checkbox (unchecked, with links to the Terms of Use and the Privacy Policy that open in a new tab), `Voltar` and `Ir para pagamento`. Selecting Pix shows the note "Depois do primeiro Pix, autorize o débito no app do banco. Sem essa autorização, as próximas mensalidades chegam como Pix comum, para pagar a cada mês." linked to the option. `Ir para pagamento` with the checkbox unchecked sends nothing, marks the checkbox invalid, shows "Aceite os Termos de Uso e a Política de Privacidade para continuar." and moves focus to the checkbox. `Voltar` and `X` close the summary. |
| FR-04 | PRQ-03 | **Acceptance evidence.** Every `Ir para pagamento` request must carry `termsAccepted: true`. The server records the acceptance with the shop, the signed-in Manager, the current Terms and Privacy versions from the Core constant, the client IP and the time, in the same transaction that opens the attempt. The browser never sends the versions. |
| FR-05 | PRQ-04, PRQ-05 | **Going to payment.** `Ir para pagamento` is accepted only when the shop's effective status is `trial` or `blocked`; otherwise the server answers 409 and the dialog shows "Esta loja não pode iniciar uma assinatura agora." No checkout route answers 402. The server creates the Asaas customer, or updates it when it exists, with the shop id as its reference. For card, it opens an Asaas hosted Checkout: credit card, monthly recurrence, R$ 99,90, 60 minutes, with return addresses for success, cancellation and expiry on `/subscription?checkout=success\|cancelled\|expired`. For Automatic Pix, it creates an Asaas subscription billed by Pix, monthly, R$ 99,90, first charge due today, and returns that charge's payment page, set to send the Manager back to `/subscription?checkout=success` after payment. The browser opens the returned address in the same tab. Until the page changes, `Ir para pagamento` shows "Abrindo o Asaas…" and the dialog's actions are disabled; if the Manager comes back to the page without a reload, for example with the browser's Back button, the dialog is usable again. When Asaas is unavailable, the server answers 503 and the dialog shows "O Asaas não respondeu. Nada foi cobrado. Tente novamente em instantes." with the button enabled again. When Asaas refuses the billing data, the server answers 400 and the dialog shows "O Asaas não aceitou esses dados. Confira e tente novamente." above the billing-data card. In both cases nothing is charged and no attempt stays open. |
| FR-06 | PRQ-04, PRQ-16 | **One open attempt per shop.** A shop has at most one open checkout attempt. `Ir para pagamento` with the method of the open attempt returns the same address without a new Asaas session. With the other method, the server first reads the open attempt's payment back from Asaas: when it is paid or under analysis, the server answers 409, cancels nothing, and the dialog shows "Seu pagamento anterior já está sendo processado. Aguarde a confirmação."; otherwise it cancels the open attempt at Asaas, closes it as `cancelled`, and opens a new one. When that cancellation fails at Asaas, the server answers 503 and the open attempt stays as it was. A request that arrives while another attempt is still being prepared gets 409 and "Um pagamento já está sendo preparado. Tente novamente em instantes." When Asaas fails, the new attempt is closed, and no open attempt is left. While an attempt is open, the Trial and Blocked views show the notice "Você tem um pagamento em aberto": it gives the method, the expiry time, and "depois disso, nada é cobrado". It also says the open link stops working if the Manager pays with the other method, and offers `Continuar pagamento` (opens the address) and `Pagar com <other method>` (opens the summary with that method selected). These views then hide their own `Assinar agora`. |
| FR-07 | PRQ-16 | **Receiving Asaas webhooks.** `POST /billing/webhooks/asaas` is public and compares the `asaas-access-token` header with `ASAAS_WEBHOOK_TOKEN` in constant time. It answers 401 and stores nothing when the token is missing or wrong. A body without the Asaas envelope answers 422. Event types outside the list in the Technical Contract answer 200 and are not stored. A known event is stored with its Asaas event id, type, time and the Asaas identifiers it carries, never the payload or personal data. It is linked to the shop that those identifiers resolve to, and the outbox event that starts processing is written in the same transaction. A repeated Asaas event id answers 200 and changes nothing. A known event that resolves to no shop is stored without an outbox event. The route never calls Asaas and answers 200 once stored. |
| FR-08 | PRQ-04, PRQ-05, PRQ-16 | **Applying Asaas events.** A background job applies each stored event, one at a time per shop. Before any effect, it reads the attempt's first payment back from Asaas, and it decides from that read-back, not from the event type. Payment confirmed or received for the shop's open attempt is an activation: the subscription becomes `active`; it stores the Asaas customer and subscription ids, the period (start: the confirmation date; end: Asaas's next due date) and the payment-method snapshot; it keeps the trial dates; the attempt becomes `paid`; and it publishes `billing/subscription.activated`, or `billing/subscription.reactivated` when the effective status was `blocked`. A payment under risk analysis moves the subscription to `initial-payment-pending` and keeps the attempt open. A payment refused by risk analysis or by the card issuer declines the attempt, restores the subscription status recorded on the attempt when it opened, and deletes an Automatic Pix subscription at Asaas. A checkout cancelled or expired at Asaas closes the open attempt the same way, unless the read-back shows it paid. Automatic Pix authorization events update an Active subscription's payment-method status: activated becomes `active`, cancelled and expired become `cancelled`, refused becomes `failed` and created becomes `pending`. Activating an Automatic Pix attempt also reads the subscription's authorization at Asaas, so an authorization that arrived before the first payment is confirmed is not left `pending`; when Asaas has no authorization yet or refuses that read, the method stays `pending` and the activation proceeds, and when Asaas is unavailable the run fails and is retried. Events for a settled attempt, renewal charges and events whose read-back contradicts them change nothing. When Asaas is unavailable, the job fails without partial effects and is retried. When Asaas refuses the read-back, the run ends without a retry and changes nothing. |
| FR-09 | PRQ-04, PRQ-16 | **Attempt deadline.** When an attempt's 60 minutes end, a background job reads its payment back from Asaas. If it is paid, it applies the FR-08 activation. If it is under risk analysis, it applies FR-08 pending and reads the payment back again every hour for up to 24 more hours; a payment still under analysis after that window is treated as unpaid. Otherwise it expires the attempt and cancels it at Asaas: it deletes an unpaid Automatic Pix subscription and cancels a card Checkout. An attempt that is no longer open is left unchanged. |
| FR-10 | PRQ-04, PRQ-17 | **Return messages.** On `/subscription`, the `checkout` search value is read once and removed from the address without a new history entry. `success` shows `Processing payment`. `Payment confirmed` replaces it when the summary reports `active`, `Payment declined` replaces it when the latest attempt is `declined`, and the `Pending initial payment` screen replaces it when the status is `initial-payment-pending`. `cancelled` shows `Checkout cancelled` and `expired` shows `Checkout expired`. `start` opens FR-03 once, and only when the shop can start a checkout. Each message receives focus when it appears and is announced. `Processing payment` refreshes the summary every 3 s for up to 2 minutes, then stops and keeps `Atualizar status`, which refreshes at once. `X` dismisses a message. `Tentar novamente`, `Assinar agora` and `Iniciar novamente` open FR-03. A sentence about the trial appears only while the trial is valid. |
| FR-11 | PRQ-05, PRQ-17 | **Pending initial payment screen.** When the status is `initial-payment-pending`, `/subscription` shows the pill `Aguardando confirmação`. It shows the banner "O Asaas está analisando seu pagamento", whose text names the amount and the method, says the subscription activates when Asaas confirms, and asks the Manager not to pay again. The banner offers `Atualizar status` and "Consultado às HH:MM". Below come the plan card, with the trial progress while the trial is valid; the access panel; the payment-method card with the neutral chip `Em análise`; and the billing-data card with `Editar`. The access panel reads "Acesso completo mantido" while the trial is valid, or "Acesso liberado após a confirmação" otherwise. The screen has no `Assinar agora`. After a `success` return it refreshes as in FR-10. |
| FR-12 | PRQ-05, PRQ-04 | **Active screen.** When the status is `active`, `/subscription` shows the pill `Assinatura ativa`. The plan card shows "Pago em <period start>" and "Renova em <period end>" with the period progress. The next-charge panel shows `PRÓXIMA COBRANÇA`, the period end date, "R$ 99,90 no cartão •••• <last four digits>" or "R$ 99,90 no Pix Automático", and "Renovação automática". The read-only payment-method card shows either "Cartão de crédito •••• <last four digits>" with "Válido até MM/AA" when known, or "Pix Automático" with "Débito mensal autorizado no app do banco.". When the Pix authorization is pending, it shows "Pix Automático – Autorização pendente"; when cancelled, "Pix Automático – Autorização cancelada". Both carry the hint "Autorize o Pix Automático no app do banco ao pagar a próxima mensalidade. Sem isso, ela chega como Pix comum." The billing-data card has `Editar` (FR-02). |
| FR-13 | PRQ-05, PRQ-02 | **Access.** Access follows the existing Billing access evaluation. While the first payment is under analysis, a shop that came from a valid trial keeps full access until the trial's original end, and a shop that came from `blocked` stays restricted. A decline or an expiry leaves the shop as it was. Activation gives full access. A blocked shop regains every module within 60 s after Asaas reports the confirmation, with its data unchanged. When the page sees `active`, it refreshes the access state, so blocked modules open without a reload. |
| FR-14 | PRQ-03, PRQ-04, PRQ-05 | **Authorization and tenancy.** The billing-data and checkout routes are Manager-only: an Operator gets 403 and an anonymous request gets 401. Every read and write is limited to the session's shop. A webhook affects only the shop its Asaas identifiers resolve to. |
| FR-15 | PRQ-17 | **Responsive layout and accessibility.** Every new state works from 320 px wide without horizontal scrolling. On mobile, the dialogs are bottom sheets with a pinned header and footer, a scrolling body and 48 px actions. On desktop, a dialog taller than the viewport keeps its header and footer pinned and scrolls the body. Dialogs trap focus, close with `Esc` except while opening Asaas, and return focus to the control that opened them. The holder type and the payment methods are keyboard-operable radio groups. Errors are linked to their fields with `aria-describedby` and `aria-invalid`. Focus is always visible. Return messages and the notice are full width on mobile, with their actions stacked at full width. |
| FR-16 | PRQ-03 | **Legal text.** The Terms of Use (§3) and the Privacy Policy (§2 and §4) carry the approved paid-contracting wording, and §4 also names ViaCEP as the postal-code lookup the browser queries. Their versions become `0.3 — minuta` and `0.2 — minuta`, read from the Core constant that FR-04 records. |
| FR-17 | PRQ-16 | **Configuration, secrets and observability.** The server refuses to start without `ASAAS_API_URL`, `ASAAS_API_KEY` and `ASAAS_WEBHOOK_TOKEN`, or with a token of fewer than 32 characters, naming the variable. The URL must be the Asaas Sandbox URL in `dev` and `stg` and the production URL in `prod`; `test` accepts any URL, so automated tests reach the local Asaas stub. The deploy check refuses a missing `ASAAS_API_URL`, or one that does not match the environment, by name. The two secrets live only in Coolify, so startup is their check, and a failed health check keeps the running version; the deploy check judges a secret only when one is put in the env file by mistake. Secrets never appear in responses, logs or stored events. Asaas calls time out after 10 s and count as unavailable. Every Asaas call is recorded with the dependency name, its duration, its outcome and, on failure, the error class. Express trusts the proxies in `SCOOPS_SERVER_TRUSTED_PROXIES` (default `loopback, linklocal, uniquelocal`), so the recorded IP is the Manager's and a caller that reaches the server directly cannot forge it. The server refuses to start, and the deploy check refuses an env file, with a list that holds an empty entry or an entry that is not an IP address, a CIDR range or one of those presets, naming the variable. |
| FR-18 | PRQ-03 | **Address autocomplete by CEP.** In Billing Details, once `CEP` holds eight digits the browser asks ViaCEP (`GET https://viacep.com.br/ws/{cep}/json/`, without credentials) and fills `Endereço`, `Bairro`, `Cidade` and `UF` only where they are empty or still hold what an earlier lookup wrote; it never overwrites what the Manager typed. Each CEP value is looked up once until it is shortened. When the lookup filled at least one field and the `CEP` field is still focused after the answer, focus moves to `Número`; if the Manager already moved elsewhere, focus stays. An unknown CEP, a failed or slow lookup, and an answer for a CEP that has since changed show nothing, leave every field editable and never block the form. Only the CEP leaves the browser; no billing data goes to ViaCEP. The server is not involved. |

Examples below use a fixed clock of 5 June 2026, 10:00 in São Paulo, a trial that ends on
15 June 2026, and the Asaas stub described in the Technical Contract.

| ID | FR coverage | Requirement | Given | When | Then | Expected evidence |
| --- | --- | --- | --- | --- | --- | --- |
| AC-01 | FR-01 | First entry opens Billing Details | A Manager in trial whose shop has no billing data (`GET /billing-profile` answers 404) | Activates `Assinar agora` | The Billing Details dialog opens with `Pessoa jurídica` selected, empty fields and the actions `Cancelar` and `Continuar`; after valid data and `Continuar`, `PUT /billing-profile` is sent once and the summary opens | `subscription.page.test.ts`; `billing-details-dialog` widget tests |
| AC-02 | FR-01, FR-15 | Field rules and error presentation | The first-entry dialog | The Manager submits a CPF with a wrong check digit, a phone without area code, a 7-digit CEP, the state `XX` and the number `abc` | Nothing is sent. Each field shows its message (for the phone, "Informe o DDD e o número completo."), carries `aria-invalid="true"` and `aria-describedby` to the message, and focus moves to the first invalid field. `S/N` and a valid alphanumeric CNPJ such as `12.ABC.345/01DE-35` are accepted | `use-billing-details-dialog.test.ts`; `billing-details-dialog.test.tsx`; `subscription.page.test.ts` |
| AC-03 | FR-01 | Values are stored without punctuation | The Manager types `123.456.789-09`, `(11) 98765-4321`, `01310-100` and, for a company, `12.abc.345/01de-35` | Saves | The stored profile holds `12345678909`, `11987654321`, `01310100` and `12ABC34501DE35`, and the dialog shows them formatted again on reopening | `save-billing-profile.controller.test.ts` (database assertion); `subscription.page.test.ts` |
| AC-04 | FR-01, FR-14 | The server enforces the same rules | A Manager's session | It sends `PUT /billing-profile` with a CNPJ whose check digit is wrong, or an unknown state, bypassing the browser | 422 with the standard validation body, and nothing is saved | `save-billing-profile.controller.test.ts` |
| AC-05 | FR-01, FR-02 | Closing discards | The dialog open with edited values | The Manager activates `Cancelar`, `X` or presses `Esc` | The dialog closes, no request is sent, and reopening shows the saved values | `billing-details-dialog.test.tsx`; `subscription.page.test.ts` |
| AC-06 | FR-02 | Editing from every entry point | A shop with billing data, in trial (summary), in `initial-payment-pending` and in `active` | The Manager activates `Editar` | The prefilled dialog shows the edit subtitle, note and `Salvar alterações`. From the summary it replaces the summary and returns to it with the new values after saving or cancelling | `subscription.page.test.ts`; `checkout-summary-dialog.test.tsx` |
| AC-07 | FR-02 | Editing updates Asaas or changes nothing | A shop whose subscription has an Asaas customer | The Manager saves new data while the stub answers 200, then 503, then 400 | 200: the stub receives the customer update with the new data and the profile is replaced. 503: the route answers 503, the profile is unchanged and the dialog shows "Não foi possível salvar agora. Tente novamente em instantes." 400: the route answers 400, the profile is unchanged and the dialog shows "O Asaas não aceitou esses dados. Confira e tente novamente." Without an Asaas customer, the stub receives nothing | `save-billing-profile-use-case.test.ts`; `save-billing-profile.controller.test.ts` |
| AC-08 | FR-03 | Summary content in trial and blocked | A shop in trial with 10 days left, and a blocked shop | The summary opens | Both show `Scoops Completo`, the conditions line, `R$ 99,90 /mês`, `Cobrança hoje R$ 99,90` and `Próxima cobrança 5 jul · R$ 99,90`. Only the trial shop shows `Teste gratuito` with "Termina hoje (faltavam 10 dias)". The checkbox starts unchecked | `checkout-summary-dialog.test.tsx`; `subscription.page.test.ts` |
| AC-09 | FR-03, FR-15 | Payment-method choice | The summary | The Manager moves through the radio group with the arrow keys and selects `Pix Automático` | `Cartão de crédito` is selected first. Selecting Pix shows the Pix note, linked to the option with `aria-describedby`; selecting card hides it | `checkout-summary-dialog.test.tsx`; `subscription.page.test.ts` |
| AC-10 | FR-03 | Acceptance is required in the browser | The summary with the checkbox unchecked | The Manager activates `Ir para pagamento` | No request is sent, the checkbox gets `aria-invalid="true"`, the error "Aceite os Termos de Uso e a Política de Privacidade para continuar." appears and focus moves to the checkbox | `checkout-summary-dialog.test.tsx`; `subscription.page.test.ts` |
| AC-11 | FR-03, FR-10 | Entry points | A Manager in trial on any page, with the trial banner visible | Activates the banner's `Assinar agora`, and separately opens `/subscription?checkout=start` while the shop is `active` | The banner lands on `/subscription`, opens the summary once and leaves the address without `checkout`, with no new history entry. For the active shop, no dialog opens and the parameter is removed | `trial-banner.layout.test.ts`; `trial-banner.test.tsx`; `subscription.page.test.ts` |
| AC-12 | FR-04, FR-16 | Acceptance evidence | A Manager of a trial shop with billing data, behind two proxies (`X-Forwarded-For: 198.51.100.9, 203.0.113.7, 10.0.0.2`) | Sends `POST /subscriptions/checkout` with `{ paymentMethod: 'card', termsAccepted: true, termsVersion: '9.9' }` | One acceptance row holds the shop, the Manager's user id, `0.3 — minuta`, `0.2 — minuta`, `203.0.113.7` and the request time; the extra field is ignored. `termsAccepted` missing or `false` answers 422 and writes no acceptance and no attempt | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts` |
| AC-13 | FR-05 | Card checkout | AC-12's shop | The request succeeds | The stub receives the customer creation (reference = shop id, digits-only tax id and phone, address) and a Checkout for credit card, recurrent, monthly, R$ 99,90, 60 minutes, for that customer, with the three return addresses on the web origin and the attempt id as reference. The response is 201 `{ checkoutUrl }` with the stub's address. The database holds one `open` card attempt with the Asaas ids, the address and `expiresAt` 60 minutes later; the subscription is still `trial`; the outbox holds `billing/checkout.started` | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts` |
| AC-14 | FR-05 | Automatic Pix checkout | A blocked shop with billing data and an existing Asaas customer | Sends `{ paymentMethod: 'automatic-pix', termsAccepted: true }` | The stub receives a customer update, a Pix subscription (monthly, R$ 99,90, first charge due 2026-06-05, attempt id as reference), a read of its first charge and an update of that charge with the success return and automatic redirect. The response's `checkoutUrl` is that charge's invoice address, and the attempt stores the Asaas subscription and payment ids | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts` |
| AC-15 | FR-05 | Only trial and blocked shops may start | Shops with no subscription, `initial-payment-pending`, `active` and `cancellation-scheduled`, and a trial shop whose trial has ended (effective `blocked`) | Each Manager sends the checkout request | The first four get 409 and the stub receives nothing; the dialog shows "Esta loja não pode iniciar uma assinatura agora." The ended-trial shop gets 201. No checkout route answers 402 | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts`; `subscription.page.test.ts` |
| AC-16 | FR-05, FR-17 | Asaas failure leaves nothing open | A trial shop | The stub answers 500, then hangs past the adapter timeout, then answers 400 | 503, 503 and 400. In every case the attempt is closed as `cancelled`, the subscription is unchanged and the dialog shows the matching message with `Ir para pagamento` enabled again. No response body contains the API key. Telemetry receives each Asaas call with dependency `billing-provider`, its operation, its duration and its outcome, and each failure with the error class `ServiceUnavailableError` or `BadRequestError` | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts` (with a spy on `TELEMETRY`, as the Communication job tests do); `checkout-summary-dialog.test.tsx` |
| AC-17 | FR-06 | Same method reuses the attempt | An open card attempt | The Manager sends the card request again | 201 with the same `checkoutUrl`; the stub receives no new Checkout; still one open attempt | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts` |
| AC-18 | FR-06 | Switching method cancels the open attempt | An open card attempt whose read-back is unpaid, and separately an open Pix attempt | The Manager sends the other method | The stub receives the Checkout cancellation (card) or the subscription deletion (Pix) before the new attempt is created; the old attempt is `cancelled` and one new attempt is `open`. When the cancellation fails, 503 and the old attempt stays open | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts` |
| AC-19 | FR-06 | A paid or preparing attempt is not replaced | An open attempt whose read-back is confirmed; and an open attempt without an address yet | The Manager sends the other method; and any method | 409 with "Seu pagamento anterior já está sendo processado. Aguarde a confirmação." and nothing cancelled; 409 with "Um pagamento já está sendo preparado. Tente novamente em instantes." Two simultaneous first requests leave exactly one open attempt, and the other request gets 409 with the same "Um pagamento já está sendo preparado…" message, never the database conflict message | `start-billing-checkout-use-case.test.ts`; `start-billing-checkout.controller.test.ts` |
| AC-20 | FR-06 | Open-attempt notice | A trial shop with an open card attempt that expires at 15:05 | The Manager opens `/subscription` | The notice reads "Você tem um pagamento em aberto" and "Você começou a assinar com cartão de crédito. O link do Asaas vale até 15:05; depois disso, nada é cobrado. Se pagar com Pix Automático, esse link deixa de valer." `Continuar pagamento` navigates to the stored address in the same tab, `Pagar com Pix Automático` opens the summary with Pix selected, and the view's own `Assinar agora` is absent | `subscription.page.test.ts` |
| AC-21 | FR-06, FR-12 | Latest attempt in the summary | A shop whose latest attempt is `open`, then `cancelled` | A Manager calls `GET /subscriptions/current` | It returns `latestCheckout: { status, paymentMethod, expiresAt, url }` with `url` only while `open`; with a `cancelled` attempt, the page shows no notice | `get-subscription-summary-use-case.test.ts`; `get-current-subscription.controller.test.ts`; `subscription.page.test.ts` |
| AC-22 | FR-07, FR-17 | Webhook token | Any body | `POST /billing/webhooks/asaas` arrives without `asaas-access-token`, with a wrong token of the same length, and with a shorter one | 401 each time; no provider event and no outbox row | `receive-asaas-webhook.controller.test.ts` |
| AC-23 | FR-07 | Webhook structure | The correct token | The body lacks `id` or `event`, or `event` is not a string | 422; nothing stored | `receive-asaas-webhook.controller.test.ts` |
| AC-24 | FR-07 | Known event is stored without personal data | The correct token and a `PAYMENT_CONFIRMED` body whose payment carries the attempt id as reference, plus customer name and email | The webhook arrives | 200. One provider-event row holds the Asaas event id, type, time, the Asaas payment, subscription and customer ids and the resolved shop, and no name, email or payload. The outbox holds one `billing/provider-event.received` with ids only. The stub receives no call | `receive-billing-provider-event-use-case.test.ts`; `receive-asaas-webhook.controller.test.ts` |
| AC-25 | FR-07 | Duplicate delivery | AC-24's event already stored | The same Asaas event id arrives again | 200; still one row and one outbox event | `receive-billing-provider-event-use-case.test.ts`; `receive-asaas-webhook.controller.test.ts` |
| AC-26 | FR-07 | Unknown and unresolved events | The correct token | A `PAYMENT_CREATED` event arrives; then a `PAYMENT_CONFIRMED` whose identifiers match no attempt or subscription; then a `PAYMENT_CONFIRMED` whose `externalReference` is `pedido-123`, not a UUID | The first answers 200 and stores nothing. The second and the third answer 200 and are stored without a shop and without an outbox event; the non-UUID reference never reaches a database lookup | `receive-billing-provider-event-use-case.test.ts`; `receive-asaas-webhook.controller.test.ts` |
| AC-27 | FR-08 | Card activation from trial | A trial shop with an open card attempt, and a `billing/provider-event.received` for `CHECKOUT_PAID` | The job runs and the read-back answers confirmed on 2026-06-05 with next due date 2026-07-05 and card `VISA •••• 4242`, valid until 08/2029 | The subscription is `active` with the Asaas customer and subscription ids, period 2026-06-05 → 2026-07-05, payment method `{ card, active, VISA, 4242, 8, 2029 }` and unchanged trial dates; the attempt is `paid` with the Asaas payment id; the outbox holds `billing/subscription.activated` | `apply-billing-provider-event-use-case.test.ts`; `apply-billing-provider-event-job.test.ts` |
| AC-28 | FR-08, FR-13 | Pix reactivation from blocked | A blocked shop with an open Pix attempt whose authorization is still pending at Asaas and a `PAYMENT_RECEIVED` event | The job runs and the read-back answers confirmed | The subscription is `active` with payment method `{ automatic-pix, pending }`, the outbox holds `billing/subscription.reactivated`, and the shop's billing access moves from restricted to full, so `GET /products` answers 200 instead of 402 (the job test evaluates the real access use case that `BillingAccessGuard` runs, because the job fixture has no MRP module; MV-02 proves the HTTP answer) | `apply-billing-provider-event-use-case.test.ts`; `apply-billing-provider-event-job.test.ts`; MV-02 |
| AC-29 | FR-08, FR-13 | Risk analysis | A trial shop and a blocked shop, each with an open card attempt | `PAYMENT_AWAITING_RISK_ANALYSIS` arrives and the read-back answers awaiting analysis; later `PAYMENT_CONFIRMED` arrives and the read-back answers confirmed | Both become `initial-payment-pending` with their attempts still `open`; access is `full` for the trial shop until 15 June and `restricted` for the blocked shop. The later confirmation activates both as in AC-27 and AC-28 | `apply-billing-provider-event-use-case.test.ts`; `get-billing-access-use-case.test.ts`; `apply-billing-provider-event-job.test.ts` |
| AC-30 | FR-08 | Decline restores the previous status | A shop in `initial-payment-pending` whose attempt opened while it was `trial`, and a blocked shop with an open Pix attempt | `PAYMENT_REPROVED_BY_RISK_ANALYSIS` and `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED` arrive with a declined read-back | Each attempt is `declined`; the subscriptions are `trial` (same trial dates) and `blocked`; the stub receives the deletion of the Pix subscription | `apply-billing-provider-event-use-case.test.ts`; `apply-billing-provider-event-job.test.ts` |
| AC-31 | FR-08 | Checkout cancelled or expired at Asaas | An open card attempt | `CHECKOUT_CANCELED`, then for another attempt `CHECKOUT_EXPIRED`, arrive with an unpaid read-back; and a `CHECKOUT_EXPIRED` whose read-back is confirmed | The first two attempts become `cancelled` and `expired` with the subscription unchanged; the third activates as in AC-27 | `apply-billing-provider-event-use-case.test.ts` |
| AC-32 | FR-08, FR-12 | Automatic Pix authorization | An active Pix subscription with payment method status `pending`; and an open Automatic Pix attempt whose authorization is already `active` at Asaas | `PIX_AUTOMATIC_RECURRING_AUTHORIZATION_ACTIVATED`, `_CANCELLED`, `_EXPIRED`, `_REFUSED` and `_CREATED` arrive, each confirmed by the payment-method read-back; and the first payment is then confirmed | The payment method status becomes `active`, `cancelled`, `cancelled`, `failed` and `pending`; the subscription status never changes; the activated attempt shows `active` at once, with no later event | `apply-billing-provider-event-use-case.test.ts`; `apply-billing-provider-event-job.test.ts` |
| AC-33 | FR-08 | Events that change nothing | A paid attempt; an active subscription with no open attempt; an open attempt | `PAYMENT_CONFIRMED` arrives for the paid attempt, for a renewal charge, and for the open attempt with a read-back that is still pending | Nothing changes, no outbox event is added and the job succeeds | `apply-billing-provider-event-use-case.test.ts`; `apply-billing-provider-event-job.test.ts` |
| AC-34 | FR-08, FR-17 | Asaas failures during apply | An open attempt and a confirmation event | The read-back answers 503, then succeeds on retry; separately, the read-back answers 400 | The first run fails with no change; the retry activates exactly once and adds one activation event. Runs for the same shop never overlap. The 400 ends the run without a retry: `onFailure` records the terminal failure and nothing changes | `apply-billing-provider-event-use-case.test.ts`; `apply-billing-provider-event-job.test.ts` |
| AC-35 | FR-09 | Deadline check | Open attempts at their `expiresAt`: a card attempt with an unpaid read-back, a Pix attempt with an unpaid read-back, one with a confirmed read-back, one under analysis, one without Asaas ids, one already `paid`, one whose read-back answers 404 and one whose read-back answers 400 | The expiry job runs for each | The first two become `expired` and the stub receives the Checkout cancellation and the subscription deletion; the third activates; the fourth moves the shop to `initial-payment-pending` and asks for another check one hour later, and when the payment is still under analysis at the final check (24 hours after the first) it expires like an unpaid attempt and restores the shop; the fifth expires with no Asaas call; the sixth is unchanged; the seventh expires like an unpaid attempt, because Asaas no longer holds its payment; the eighth ends the run without a retry: the job makes one more read-back in an extra step (a payment still under analysis then stays open until the 24-hour window ends), and when that also fails `onFailure` records the terminal failure and the attempt is unchanged; when the extra read-back succeeds the attempt is settled like the cases above and the run still ends as failed | `expire-billing-checkout-use-case.test.ts`; `expire-billing-checkout-job.test.ts` |
| AC-36 | FR-10, FR-15 | Return after paying | A trial shop | The Manager arrives at `/subscription?checkout=success`, and the summary moves from `trial` to `active` on the third refresh | The address loses `checkout` without a history entry. `Processing payment` ("Estamos processando seu pagamento") appears, receives focus and is announced; refreshes run every 3 s; then `Payment confirmed` reads "Sua assinatura do Scoops Completo está ativa. A próxima cobrança será em 5 de julho de 2026, no cartão •••• 4242." and the Active view shows. With no change, refreshing stops after 2 minutes and `Atualizar status` still refreshes. A `declined` latest attempt shows `Payment declined`; `initial-payment-pending` shows the Pending screen instead | `use-checkout-return-message.test.ts`; `checkout-return-message.test.tsx`; `subscription.page.test.ts` |
| AC-37 | FR-10 | Cancelled and expired returns | A trial shop, and a blocked shop | The Manager arrives with `checkout=cancelled` and with `checkout=expired` | `Checkout cancelled` ("Pagamento não concluído") and `Checkout expired` ("O link de pagamento expirou") show their copy; the trial sentence "Seu teste continua valendo até 15 de junho de 2026." appears only for the trial shop; `Assinar agora` and `Iniciar novamente` open the summary; `X` dismisses | `checkout-return-message.test.tsx`; `subscription.page.test.ts` |
| AC-38 | FR-10 | Invalid search values | Any shop | The Manager opens `/subscription?checkout=paid` | The page renders as without the parameter and removes it | `subscription.page.test.ts` |
| AC-39 | FR-11 | Pending initial payment screen | Shops in `initial-payment-pending` from a valid trial and from `blocked`, both with an open card attempt | The Manager opens `/subscription` and activates `Atualizar status` at 14:32 | The pill reads `Aguardando confirmação`; the banner "O Asaas está analisando seu pagamento" names R$ 99,90 and the credit card and reads "Consultado às 14:32" after the refresh; the access panel reads "Acesso completo mantido" for the trial shop and "Acesso liberado após a confirmação" for the other; the payment card shows the `Em análise` chip; the billing-data card has `Editar`; there is no `Assinar agora` and no open-attempt notice | `pending-payment-view` covered by `subscription-page.test.tsx`; `subscription.page.test.ts` |
| AC-40 | FR-12 | Active screen | Active subscriptions paid by card, by Pix with authorization `active`, and by Pix with authorization `pending` | The Manager opens `/subscription` | The pill reads `Assinatura ativa`; the plan card reads "Pago em 5 jun" and "Renova em 5 jul"; the next-charge panel shows 5 de julho de 2026 with "R$ 99,90 no cartão •••• 4242" or "R$ 99,90 no Pix Automático"; the payment card shows the card with "Válido até 08/29", "Débito mensal autorizado no app do banco.", or "Pix Automático – Autorização pendente" with the hint. No `Alterar`, `Cancelar assinatura`, `Mudar para Fiscal` or charge history appears | `subscription-page.test.tsx`; `subscription.page.test.ts` |
| AC-41 | FR-13 | Access follows the new states | A blocked shop's Manager on `/subscription` with the blocked-module links | The page sees `active` after a confirmation | `/subscriptions/access` reports `full`, and the Products link opens `/products` without a reload | `get-billing-access-use-case.test.ts`; `subscription.page.test.ts` |
| AC-42 | FR-14 | Manager-only and scoped | Shops A and B, each with billing data and an attempt | An Operator and an anonymous caller call `GET /billing-profile`, `PUT /billing-profile` and `POST /subscriptions/checkout`; B's Manager reads its profile and summary | 403 for the Operator and 401 for anonymous on all three routes; B's Manager sees only B's data; a webhook resolved to A changes nothing in B | Each new controller test; `apply-billing-provider-event-job.test.ts` |
| AC-43 | FR-15 | Responsive layout and keyboard | The summary, both Billing Details variants, the notice, the five return messages, the Pending and Active screens | Rendered at 320 px, 390 px and 1440 × 700, and walked by keyboard | No horizontal scroll; on mobile the dialogs are bottom sheets; at 1440 × 700 the dialog body scrolls while its header and footer stay visible; focus is trapped in the dialog, `Esc` closes it except while "Abrindo o Asaas…" shows, and focus returns to the opener; every action shows a visible focus ring | `subscription.page.test.ts` at 320 px and 1440 × 700; MV-03; MV-04 |
| AC-44 | FR-16 | Legal text and versions | An anonymous visitor | Opens `/terms-of-use` and `/privacy-policy` | Terms §3 and Privacy §2 and §4 show the approved wording, and the version lines read "Versão 0.3 — minuta" and "Versão 0.2 — minuta" with the delivery date, from the same constant AC-12 records | `legal-document.page.test.ts`; `start-billing-checkout-use-case.test.ts` |
| AC-45 | FR-17 | The deploy check refuses a wrong Asaas URL by name | Server env files as the CD workflow writes them: without `ASAAS_API_URL`, with a local URL in `stg`, with the production URL in `stg`, with the Sandbox URL in `prod`, and with a 31-character `ASAAS_WEBHOOK_TOKEN` added by mistake | The deploy check validates them | Each is refused with the variable's name; the valid staging and production files, which carry no Asaas secret, pass | `scripts/tests/validate-deploy-env.test.mjs` |
| AC-46 | FR-04, FR-17 | Trust proxy | The HTTP app as `App` configures it with the default trusted proxies | A request arrives with `X-Forwarded-For: 198.51.100.9, 203.0.113.7, 10.0.0.2` (two trusted private proxies), then one with `X-Forwarded-For: 10.0.0.9, 198.51.100.9, 192.0.2.50` (an earlier trusted-looking entry and an earlier untrusted one are both forged), then one without the header | `request.ip` is `203.0.113.7` in the first case, `192.0.2.50` in the second, so every entry before the last untrusted address is ignored whatever the number of proxies, and the socket address in the third | `start-billing-checkout.controller.test.ts` (through AC-12's acceptance row); `scripts/tests/validate-deploy-env.test.mjs` (the setting's validation); MV-05 on staging; MV-06 (startup refusal) |
| AC-47 | FR-17 | Startup refuses missing Asaas secrets | A local server environment without `ASAAS_API_KEY`, then without `ASAAS_WEBHOOK_TOKEN`, then with a 31-character token | The server starts | Each start fails before the server listens, naming the variable and never printing a value | MV-06 |
| AC-48 | FR-18 | Address autocomplete by CEP | The Billing Details dialog, empty and filled | The Manager types an eight-digit CEP the service knows; then one it does not know; then the service fails; then types a street first and a CEP after | The known CEP fills the empty address fields and moves focus to `Número` only while `CEP` is focused; an unknown CEP and a failure change nothing and show no message; typed values are never overwritten, while values an earlier lookup wrote are replaced when the CEP is corrected; the same CEP is not asked twice in a row; a late answer for a changed CEP is discarded | `use-billing-address-section.test.ts`; `billing-details-dialog.test.tsx`; the browser check recorded in evaluation.md |
| AC-49 | FR-05 | Back from Asaas | The summary dialog after a successful start, with the browser at the Asaas address | The Manager returns with the browser's Back button and the page is restored without a reload | The dialog is usable again: `Ir para pagamento`, `Editar`, the radios, the checkbox and `X` are enabled and `Esc` closes it | `subscription.page.test.ts` |

**Cross-cutting restrictions:**

| Concern | Contract |
| --- | --- |
| Tenant isolation | Every billing-data, checkout and summary read or write uses the session's `establishmentId`. No route takes a shop identifier. The webhook resolves the shop only from Asaas identifiers Scoops stored or sent as references. |
| Source of truth | Only Asaas's read-back, never the event type or the return address, decides activation, pending, decline and expiry. |
| Idempotence | A repeated Asaas event id, a repeated job run or a replayed outbox event never applies an effect twice: settled attempts are final, and every effect is conditional on the attempt still being `open`. |
| Ordering | Apply and expiry jobs run one at a time per shop. |
| Secrets and privacy | `ASAAS_API_KEY` and `ASAAS_WEBHOOK_TOKEN` never appear in responses, logs, stored events or outbox payloads. Stored provider events and outbox payloads carry identifiers only. Card numbers and bank credentials never reach Scoops. |
| Failure | Asaas unavailability answers 503 on routes and fails the job step for a retry; it never leaves a half-applied state. A deterministic refusal, such as an Asaas 4xx, ends the job run without a retry. |
| Observability | Every Asaas call records the dependency `billing-provider`, the port operation from a closed list, the outcome, the duration and, on failure, the error class (architecture §16). No URL, identifier or body is recorded. |
| No 402 | Billing-data, checkout, summary and webhook routes carry no `RequiresBillingAccess`, so a blocked shop can always pay. |

### Design Contract

**Source:** the Doop canvas `Scoops` (`ams11lLQ8a`), page `💳 Billing`, sections
`Section / Billing / Subscription` and `Section / Billing / Components`. `/design` drew or
changed the dialog, Pending and notice frames for this Spec (Q15A); the independent Design
Reviewer closed with no P0 or P1 finding after two rounds. Every frame below was inspected with
`get_frame` and `get_frame_screenshot`. Frame names are abbreviated after the first row as
`… /` for `Billing / Subscription /`.

| Frame (page / name) | Route/surface/state | Viewport | Required visible inventory | Interaction/state coverage | Ambiguities or exclusions | Tokens/components | Validation target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `💳 Billing / Billing / Subscription / Dialog / Checkout summary / Desktop` | Summary dialog over `/subscription`, trial | 520 × 836 | Title "Confirme sua assinatura", subtitle "Escolha como pagar e revise os dados.", `X`. Plan box: `Scoops Completo`, "Mensal · impostos inclusos · sem outras taxas", `R$ 99,90 /mês`; rows `Cobrança hoje R$ 99,90`, `Próxima cobrança 5 jul · R$ 99,90`, `Teste gratuito Termina hoje (faltavam 10 dias)`. Radio group "Forma de pagamento": `Cartão de crédito` ("Cobrança automática a cada renovação.") and `Pix Automático` ("Autorize uma vez no seu banco."). Billing-data card with `Editar`. Shield note "O pagamento é feito na página segura do Asaas. O Scoops não recebe dados de cartão nem credenciais bancárias." Checkbox "Li e aceito os Termos de Uso e a Política de Privacidade do Scoops." with both links. `Voltar` and primary `Ir para pagamento` | Method change, Pix note (copy in FR-03), `Editar` replaces the dialog, busy state "Abrindo o Asaas…", 409/400/503 messages above the actions | **Spec-defined:** the Pix note follows the Pix option; the busy label and the error messages are not drawn; the blocked shop hides the `Teste gratuito` row. The CTA keeps the PRD label `Ir para pagamento` | `Dialog`, `Radio`, `Checkbox`, `Button`; `--color-primary*`, `--color-info*`, `--color-danger*` | AC-08–AC-10, AC-16, MV-03 |
| `… / Dialog / Checkout summary / Acceptance missing / Desktop` | Same, after `Ir para pagamento` unchecked | 520 × 946 | Same plus the danger error row "Aceite os Termos de Uso e a Política de Privacidade para continuar." under the checkbox, the checkbox in its invalid style | Focus moves to the checkbox | — | `--color-danger*` | AC-10 |
| `… / Dialog / Checkout summary / Mobile` | Same as a bottom sheet | 390 × 844 | Same content stacked; pinned header and footer; full-width 48 px `Ir para pagamento` above `Voltar` | Body scrolls | The inline legal links get the largest tap area that never overlaps the other link, at least 35 px high where they stack (Spec-defined) | `Mobile Top Bar` hidden behind the sheet | AC-43, MV-04 |
| `… / Dialog / Billing details / First entry / Desktop` | Billing Details, no saved data | 520 × 873 | Title "Dados de faturamento", subtitle "Informe o titular da assinatura. Você revisa tudo antes de pagar.". `Tipo de titular` segmented radio (`Pessoa física`, `Pessoa jurídica` selected). "Titular e contato": `Razão social`, `CNPJ`, `E-mail de faturamento` with hint "Recebe cobranças e comprovantes. Não dá acesso ao Scoops.", `Telefone`. "Endereço fiscal": `CEP`, `Endereço`, `Número` (placeholder "123 ou S/N"), `Complemento (opcional)`, `Bairro`, `Cidade`, `UF`. Info note "Esses dados identificam o titular nas cobranças do Asaas e nas notas fiscais do Scoops." `Cancelar` and `Continuar` | Holder switch relabels to `Nome completo` and `CPF` (as `Dialog Billing Details Individual`) | **Excluded (Q24A):** CEP address lookup | `Dialog`, `Input`, `Select`; input radius follows the component (12 px) | AC-01–AC-05 |
| `… / Dialog / Billing details / First entry / Mobile` | Same as a bottom sheet | 390 × 800 | Same fields stacked one per row; pinned header and footer; full-width 48 px actions | Body scrolls | — | — | AC-43, MV-04 |
| `… / Dialog / Billing details / Invalid data / Desktop` | Same with errors | 520 × 930 | `Telefone` in its invalid style with "Informe o DDD e o número completo." under it | `aria-invalid`, `aria-describedby`, focus on the first invalid field | Other field messages follow the shared schema's wording | `--color-danger*` | AC-02 |
| `💳 Billing / Dialog Billing Details` and `/ Dialog Billing Details Individual` (`Section / Billing / Components`) | Billing Details for editing, company and individual | 520 wide | Subtitle "Atualize o titular e o endereço fiscal.", the note "As alterações valem para cobranças e notas futuras. Documentos já emitidos não serão alterados.", `Cancelar` and `Salvar alterações` with a check icon | Opened by `Editar` (FR-02); 400/503 messages above the actions | **No component change:** the first-entry state is a sibling frame, not a component variant, because changing a library component needs the owner's ask | `Dialog` | AC-06, AC-07 |
| `… / Pending initial payment / Desktop` | `/subscription`, `initial-payment-pending` after a trial | 1481 × 1050 | Pill `Aguardando confirmação` (info). Banner "O Asaas está analisando seu pagamento" with "O pagamento de R$ 99,90 no cartão de crédito foi feito e passa por uma análise de segurança. A assinatura fica ativa assim que o Asaas confirmar. Não pague de novo.", `Atualizar status` and "Consultado às 14:32". Plan card with the trial progress. Panel "Acesso completo mantido" with "Enquanto o Asaas analisa, a loja segue liberada até o fim do teste, em 15 de junho. Com a confirmação, os dias restantes terminam e o ciclo mensal começa." `Forma de pagamento`: `Cartão de crédito`, "Os dados do cartão aparecem aqui depois da confirmação.", neutral chip `Em análise`. `Dados de faturamento` with `Editar` | `Atualizar status` refreshes and updates the time | **Spec-defined variant** for a shop that came from `blocked`: the panel reads "Acesso liberado após a confirmação" with "A loja continua bloqueada até o Asaas confirmar. Com a confirmação, todos os módulos voltam a abrir.", and the plan card shows no trial progress | `Sidebar`, `Header`; `--color-info*` | AC-39, MV-03 |
| `… / Pending initial payment / Mobile` | Same | 390 × 1044 | Same content stacked; full-width 48 px `Atualizar status` | Same | Same variant | `Mobile Top Bar` | AC-39, AC-43 |
| `… / Open checkout notice / Desktop` | Notice above the Trial and Blocked content while an attempt is open | 1214 × 102 | Icon, "Você tem um pagamento em aberto", the sentence of AC-20, outline `Pagar com Pix Automático` (qr-code icon) and primary `Continuar pagamento` (arrow-up-right icon) | Both actions (FR-06) | **Spec-defined:** for an open Pix attempt the sentence names Pix Automático and the outline action is `Pagar com cartão de crédito` (credit-card icon); the view's own `Assinar agora` is hidden | `--color-info*` | AC-20 |
| `… / Open checkout notice / Mobile` | Same | 390 × 288 | Same text wrapped; actions stacked at full width, 48 px | Same | Same | — | AC-20, AC-43 |
| `… / Active / Desktop` | `/subscription`, `active` | 1481 × 1050 | Pill `Assinatura ativa`. Plan card "Todos os recursos · usuários e operações ilimitados" with "Pago em 15 jun" / "Renova em 15 jul" and progress. Panel `PRÓXIMA COBRANÇA` "15 de julho de 2026", "R$ 99,90 no cartão •••• 4242", "Renovação automática". Card "Cartão de crédito •••• 4242", "Válido até 08/29". `Dados de faturamento` with `Editar` | `Editar` (FR-02) | **Deviation (exclusions):** `Mudar para Fiscal`, `Cancelar assinatura`, `Alterar` and `Histórico de cobranças` are not built. **Spec-defined:** the Pix variants of FR-12 | `Sidebar`, `Header`; `--color-success*` | AC-40, MV-03 |
| `… / Active / Mobile` | Same | 390 × 1061 | Same stacked | Same | Same deviation | `Mobile Top Bar` | AC-40, AC-43 |
| `… / Checkout return / Payment confirmed / Desktop` | Return message, success | 1214 × 102 | "Pagamento confirmado", "Sua assinatura do Scoops Completo está ativa. A próxima cobrança será em 15 de julho de 2026, no cartão •••• 4242.", `X` | Focus on appearance, `role="status"` | **Spec-defined:** for Pix the sentence ends "no Pix Automático." | `--color-success*` | AC-36 |
| `… / Checkout return / Processing payment / Desktop` | Return message, info | 1214 × 102 | "Estamos processando seu pagamento", "O Asaas ainda está confirmando o pagamento. Não é preciso pagar de novo. Seu teste continua valendo até 15 de junho de 2026.", `Atualizar status`, `X` | Polling (FR-10) | The trial sentence only while the trial is valid | `--color-info*` | AC-36 |
| `… / Checkout return / Payment declined / Desktop` | Return message, danger | 1214 × 102 | "Pagamento recusado", "Nenhum valor foi cobrado. Confira os dados do cartão ou escolha o Pix Automático. Seu teste continua valendo até …", `Tentar novamente` | `role="alert"` | Same trial-sentence rule | `--color-danger*` | AC-36 |
| `… / Checkout return / Checkout cancelled / Desktop` | Return message, neutral | 1214 × 102 | "Pagamento não concluído", "Você saiu do pagamento antes de concluir e nada foi cobrado. Seu teste continua valendo até …", `Assinar agora` | `role="status"` | Same | Neutral tokens | AC-37 |
| `… / Checkout return / Checkout expired / Desktop` | Return message, warning | 1214 × 102 | "O link de pagamento expirou", "A sessão de pagamento ficou aberta por tempo demais e nada foi cobrado. Inicie de novo para escolher cartão de crédito ou Pix Automático.", `Iniciar novamente` | `role="status"` | — | `--color-warning*` | AC-37 |
| `… / Trial / Desktop` and `/ Mobile`, `… / Trial ending / …`, `… / Blocked / …` | Existing views that host the notice and the return messages | 1481 × 1050; 390 wide | As implemented by the trial delivery | `Assinar agora` opens FR-01 or FR-03 | Return messages and the notice sit between the header and the page content; on mobile they are full width (Spec-defined, no frame) | As implemented | AC-11, AC-20, AC-37 |

**Provenance (`updatedAt`):** the frames as reviewed. A later frame change is a Design Contract
change.

| Frame | Doop id | `updatedAt` |
| --- | --- | --- |
| `Billing / Subscription / Dialog / Checkout summary / Desktop` | dSvzaWuTwC | 2026-12-07T16:33:17.052Z |
| `Billing / Subscription / Dialog / Checkout summary / Acceptance missing / Desktop` | UzJJ8CQueA | 2026-12-07T16:33:18.272Z |
| `Billing / Subscription / Dialog / Checkout summary / Mobile` | PdbNpTUIQT | 2026-12-07T16:21:57.734Z |
| `Billing / Subscription / Dialog / Billing details / First entry / Desktop` | doiMeRJcfh | 2026-12-07T16:33:18.836Z |
| `Billing / Subscription / Dialog / Billing details / First entry / Mobile` | jdyGmmdktt | 2026-12-07T16:26:51.355Z |
| `Billing / Subscription / Dialog / Billing details / Invalid data / Desktop` | SK_hZuwW7L | 2026-12-07T16:33:19.491Z |
| `Dialog Billing Details` | ij1CCGhmXt | 2026-12-04T16:09:26.851Z |
| `Dialog Billing Details Individual` | Qf4jWNtOQF | 2026-12-04T16:09:27.428Z |
| `Billing / Subscription / Pending initial payment / Desktop` | Zk8_h8UrJo | 2026-12-07T16:33:20.085Z |
| `Billing / Subscription / Pending initial payment / Mobile` | YC_qhPkz8G | 2026-12-07T16:33:20.714Z |
| `Billing / Subscription / Open checkout notice / Desktop` | Q20tJW-EYt | 2026-12-07T16:33:40.385Z |
| `Billing / Subscription / Open checkout notice / Mobile` | pGK6Ik0dZL | 2026-12-07T16:33:34.594Z |
| `Billing / Subscription / Active / Desktop` | aXl81aBlKe | 2026-11-30T16:19:01.665Z |
| `Billing / Subscription / Active / Mobile` | TzPf_O_m3V | 2026-12-04T19:49:21.825Z |
| `Billing / Subscription / Checkout return / Payment confirmed / Desktop` | T9kdKDf73x | 2026-12-04T16:06:23.559Z |
| `Billing / Subscription / Checkout return / Processing payment / Desktop` | AEMx5LYfUC | 2026-12-04T16:06:28.028Z |
| `Billing / Subscription / Checkout return / Payment declined / Desktop` | hth8QB9AK4 | 2026-12-04T16:06:31.640Z |
| `Billing / Subscription / Checkout return / Checkout cancelled / Desktop` | Yp0Yzhpk79 | 2026-12-04T16:06:35.213Z |
| `Billing / Subscription / Checkout return / Checkout expired / Desktop` | JAlp5Oe8Bp | 2026-12-04T16:06:43.310Z |
| `Billing / Subscription / Trial / Desktop` | 9Xv14KI5DJ | 2026-12-04T16:16:16.556Z |
| `Billing / Subscription / Trial / Mobile` | ofATcaldhq | 2026-12-04T20:00:09.707Z |
| `Billing / Subscription / Trial ending / Desktop` | 2ZXcpVpNlb | 2026-12-04T16:16:15.999Z |
| `Billing / Subscription / Trial ending / Mobile` | hik6VuBoXx | 2026-12-04T19:49:22.375Z |
| `Billing / Subscription / Blocked / Desktop` | I4T4u0ExqI | 2026-12-04T20:03:18.789Z |
| `Billing / Subscription / Blocked / Mobile` | mEdVsZ9WI8 | 2026-12-04T20:03:27.722Z |

**Responsive behavior and accessibility (FR-15):**
- Desktop is 1440 px and wider. Mobile starts at 320 px and follows the 390 px frames.
- Desktop dialogs are centered with `max-height: calc(100vh - 48px)`; the header and the action
  footer stay pinned and the body scrolls. On mobile they are bottom sheets with the same pinned
  header and footer and a scrolling body.
- Return messages and the notice sit in flow between the page header and the content. On mobile
  they are full width, with actions stacked at full width and 48 px tall.
- Focus is visible on every control with the `$ring` treatment from `design.md`; radio groups
  move with the arrow keys; dialogs trap focus and return it to their opener.
- Copy and status are text, never colour or icon alone.

**Adjacent note:** `design.md` lists `$primary` as `#6D28F5`, while the canvas and the built
app use `#6D28D9`. This Spec uses the token, not the hex, and does not change `design.md`.

## 3. Technical Contract

### packages/core

#### Domain

**Entity `BillingCheckout`** (`billing/domain/entities/billing-checkout.ts`), one checkout attempt:

```ts
// Partial and illustrative.
export type BillingCheckout = Entity & {
  establishmentId: string
  paymentMethod: PaymentMethodType
  status: BillingCheckoutStatus
  previousSubscriptionStatus: typeof SubscriptionStatus.Trial | typeof SubscriptionStatus.Blocked
  providerCheckoutId?: string
  providerSubscriptionId?: string
  providerPaymentId?: string
  url?: string
  expiresAt: Date
  settledAt?: Date
  createdAt: Date
  updatedAt: Date
}
```

`previousSubscriptionStatus` is the stored status when the attempt opened, restored by a decline
or an expiry. An attempt without `url` is still being prepared. `paid`, `declined`, `cancelled`
and `expired` are final.

**Structures:**
- New `BillingCheckoutStatus` (`open`, `paid`, `declined`, `cancelled`, `expired`).
- New `BrazilianState`, the 27 UF codes as a runtime constant.
- New `BillingLegalDocumentVersions = { termsOfUse: '0.3 — minuta', privacyPolicy: '0.2 — minuta' }`,
  read by `StartBillingCheckoutUseCase` and by the web legal pages (FR-16).
- New `BillingProviderEventType`, the neutral event vocabulary: `checkout-paid`,
  `checkout-cancelled`, `checkout-expired`, `payment-confirmed`, `payment-under-risk-analysis`,
  `payment-declined` and `pix-authorization-changed`. Asaas names stay in the adapter.
- New `BillingProviderPayment`: `{ status: 'confirmed' | 'under-risk-analysis' | 'declined' | 'pending'; providerPaymentId?; providerSubscriptionId?; confirmedAt?; nextDueDate?; paymentMethod?: PaymentMethodSnapshot }`.
- `BillingAddress.state` becomes `BrazilianState`; `number` holds digits or `S/N`.
- `BillingCheckoutRequest` becomes the provider request: `{ checkoutId; paymentMethod; providerCustomerId; amount; firstDueDate; minutesToExpire; returnUrls: { success; cancelled; expired } }`.
- `CheckoutSession` becomes `{ url; providerCheckoutId?; providerSubscriptionId?; providerPaymentId? }`.
- `BillingProviderCustomer` gains `establishmentId`, sent as the customer's reference.
- `BillingProviderEvent` becomes `{ providerEventId; type: BillingProviderEventType; providerEventType: string; occurredAt; checkoutReference?; providerCheckoutId?; providerPaymentId?; providerSubscriptionId?; providerCustomerId? }`, with no payload.
- `SubscriptionSummary` gains `currentPeriodStartedAt?`, `currentPeriodEndsAt?`,
  `paymentMethod?: PaymentMethodSnapshot` and
  `latestCheckout?: { status; paymentMethod; expiresAt; url? }`, with `url` only while `open`.

**Events:**
- `BillingCheckoutStartedEvent` (`billing/checkout.started`):
  `{ checkoutId, establishmentId, expiresAt }`.
- `BillingProviderEventReceivedEvent` (`billing/provider-event.received`):
  `{ establishmentId, providerEventId, type, checkoutId?, providerSubscriptionId? }`.
- The existing `SubscriptionActivatedEvent` and `SubscriptionReactivatedEvent` are published on
  activation.

**Strategy `BillingCheckoutSettlementStrategy`** (`BusinessRuleStrategy`) decides what an
Asaas read-back means for one open attempt. Input:
`{ checkout, subscription, payment: BillingProviderPayment, cause: 'event' | 'checkout-closed' | 'deadline', closedAs?: 'cancelled' | 'expired', now }`.
Output: the attempt changes, the subscription changes, the domain event to add, and whether
the attempt must be cancelled at Asaas first.

| Read-back | Attempt | Subscription | Event | Cancel at Asaas |
| --- | --- | --- | --- | --- |
| `confirmed` | `paid`, Asaas payment and subscription ids, `settledAt` | `active`, Asaas subscription id, period from `confirmedAt` to `nextDueDate`, `paymentMethod`; trial dates kept | `SubscriptionReactivatedEvent` when `BillingAccessStrategy` gave less than `full` access just before, otherwise `SubscriptionActivatedEvent` | No |
| `under-risk-analysis` | Stays `open`, Asaas ids recorded | `initial-payment-pending` | None | No |
| `declined` | `declined`, `settledAt` | `previousSubscriptionStatus` | None | Pix only |
| `pending` with cause `checkout-closed` | `closedAs`, `settledAt` | `previousSubscriptionStatus` when it is `initial-payment-pending` | None | No |
| `pending` with cause `deadline` | `expired`, `settledAt` | Same | None | Yes |
| `pending` with cause `event` | Unchanged | Unchanged | None | No |

It is consumed by `ApplyBillingProviderEventUseCase` and `ExpireBillingCheckoutUseCase` and
tested through them.

**Fakers:** `BillingCheckoutFaker` and `BillingProfileFaker`, exported from
`@scoops/core/billing/domain/entities/fakers`.

#### Interfaces

| Interface | Change |
| --- | --- |
| `BillingCheckoutsRepository` | New: `add` (throws `ConflictError` when the shop already has an open attempt), `findById`, `findOpenByEstablishmentId`, `findLatestByEstablishmentId`, `findByProviderCheckoutId`, `findByProviderSubscriptionId`, `replace`, `removeAll`. |
| `BillingProvider` | `saveCustomer(customer, providerCustomerId?): Promise<string>`; `createCheckout(request): Promise<CheckoutSession>`; `cancelCheckout(checkout): Promise<void>`; `findCheckoutPayment(checkout): Promise<BillingProviderPayment>`; `findPaymentMethod(providerSubscriptionId): Promise<PaymentMethodSnapshot \| undefined>`; `parseEvent(payload: unknown): BillingProviderEvent \| undefined`. `verifyWebhook` is removed; `changePaymentMethod`, `cancelSubscription`, `resumeSubscription`, `refundCharge` and `createPaymentLink` are unchanged. |
| `BillingProviderEventsRepository` | Becomes `add(event & { establishmentId? }): Promise<boolean>`, `false` for an already stored Asaas event id, and `removeAll`. |
| `BillingProfilesRepository`, `BillingAcceptancesRepository` | Gain `removeAll`, for the seeder. |
| `SubscriptionsRepository` | Gains `findByProviderCustomerId`. |
| `BillingDatabaseRepositories` | Gains `billingCheckoutsRepository`. |
| `BillingService` (web) | Gains `getBillingProfile()`, `saveBillingProfile(profile)` and `startCheckout({ paymentMethod, termsAccepted })`. |
| `TelemetryProvider` (shared) | Gains `recordProviderCall({ dependency, operation, outcome, durationMs, errorClass? })`, with the non-exported helper unions `OperationalDependency = 'billing-provider'` and `OperationalProviderOperation` (`saveCustomer`, `createCheckout`, `cancelCheckout`, `findCheckoutPayment`, `findPaymentMethod`), for the provider-call signal architecture §16 requires. Core names no vendor, and Sentry receives only bounded values. |

Provider errors are core errors: `ServiceUnavailableError` for Asaas 5xx, network failures and
timeouts, and `BadRequestError` with a generic message for an Asaas 4xx caused by the data.

#### Use cases

Each new use case has a test under `billing/use-cases/tests/` with `vitest-mock-extended`
mocks and the new fakers.

**`GetBillingProfileUseCase(billingProfilesRepository)`:** `{ establishmentId }` → the profile,
or `NotFoundError`.

**`SaveBillingProfileUseCase(database, billingProvider)`:** `{ establishmentId, holderType, holderName, taxId, billingEmail, phone, address }`.
When the shop's subscription has `providerCustomerId`, it calls `saveCustomer` with that id first,
so an Asaas failure changes nothing. It then adds or replaces the profile in `database.run`.

**`StartBillingCheckoutUseCase(database, billingProvider, datetimeProvider)`:**
`{ establishmentId, userId, ipAddress, paymentMethod, termsAccepted: true, returnUrls }`.
1. Without a profile, or unless `BillingAccessStrategy` gives `trial` or `blocked`, it throws
   `ConflictError('Esta loja não pode iniciar uma assinatura agora.')`.
2. With an open attempt: an attempt without `url` throws
   `ConflictError('Um pagamento já está sendo preparado. Tente novamente em instantes.')`; one with
   the same method and a future `expiresAt` returns its `url` after recording the acceptance.
   Otherwise it reads the payment back: `confirmed` or `under-risk-analysis` throws
   `ConflictError('Seu pagamento anterior já está sendo processado. Aguarde a confirmação.')`;
   anything else calls `cancelCheckout` and closes the attempt as `cancelled`.
3. Transaction 1 adds the acceptance (`BillingLegalDocumentVersions`, `ipAddress`, `now`), the
   `open` attempt (`expiresAt = now + 60 min`, `previousSubscriptionStatus` = stored status) and
   `BillingCheckoutStartedEvent`. A `ConflictError` from this transaction, whether the
   partial-index violation or the database's exhausted serializable retry, is rethrown with the
   preparing message, so a concurrent request never shows the database message.
4. It calls `saveCustomer` with the stored `providerCustomerId`, then `createCheckout` with the
   attempt id, `ScoopsCompletePlan.monthlyPrice`, `firstDueDate = now` and 60 minutes. On any
   provider error, it closes the attempt as `cancelled` and rethrows.
5. Transaction 2 stores the Asaas ids and the address on the attempt and `providerCustomerId` on
   the subscription, and returns `{ checkoutUrl }`. When it fails after Asaas created the session,
   the attempt is closed as `cancelled`, the Asaas checkout or subscription is cancelled with the
   session's ids, a failure of either step is swallowed, and the original error is rethrown, so a
   retry opens a new attempt instead of meeting a half-prepared one (409).

The REST error body carries each `ConflictError` message, and the summary dialog shows it for 409.

**`ReceiveBillingProviderEventUseCase(database, billingProvider)`:** `{ payload }`.
`parseEvent` returns `undefined` for an unlisted type, and the use case stores nothing. Otherwise,
in one transaction, it resolves the attempt and shop: the attempt by `checkoutReference` (always a UUID, see
`parseEvent`), then
by Asaas checkout id, then by Asaas subscription id; else the subscription by Asaas subscription
id, then by Asaas customer id. It stores the event and, when a shop was found and `add` returned
`true`, adds `BillingProviderEventReceivedEvent`.

**`ApplyBillingProviderEventUseCase(database, billingProvider, datetimeProvider)`:** the event
payload.
- `pix-authorization-changed`: for an `active` subscription paid by Automatic Pix with that
  Asaas subscription id, it replaces `paymentMethod` with `findPaymentMethod`; otherwise nothing.
- For an Automatic Pix activation it also calls `findPaymentMethod` outside the transaction, after the payment read-back: no authorization or a deterministic 4xx keeps `pending` and the activation proceeds, and an unavailable Asaas fails the run so it is retried.
- Other types: it loads the attempt (by `checkoutId`, else the shop's open attempt); when none is
  open, nothing happens. It reads the payment back outside any transaction, runs the strategy
  (cause `checkout-closed` with `closedAs` for `checkout-cancelled` and `checkout-expired`,
  otherwise `event`), cancels at Asaas when told to, then applies the changes in one transaction
  that re-reads the attempt and does nothing if it is no longer `open`.

**`ExpireBillingCheckoutUseCase(database, billingProvider, datetimeProvider)`:** `{ checkoutId, isFinalCheck? }`, answering `{ shouldRecheck }`. `shouldRecheck` is true only when the payment read back is under risk analysis and the call is not the final check. At the final check a payment still under analysis is settled like an unpaid one.
Nothing happens unless the attempt is `open`. An attempt without Asaas ids becomes `expired`
without a call. Otherwise it reads the payment back and runs the strategy with cause `deadline`,
in the same order as above, including the read of the Automatic Pix authorization when it activates a Pix attempt.

**`GetSubscriptionSummaryUseCase(subscriptionsRepository, billingCheckoutsRepository, datetimeProvider)`:**
adds the period, the payment method and the latest attempt to the summary.

**Removed:** `CreateBillingCheckoutUseCase` and `ProcessBillingWebhookUseCase`, replaced by the
start, receive and apply use cases; nothing imports them.

### packages/validation

**Billing schemas** (`billing/`), each composing core structures:
- `cpfSchema` and `cnpjSchema` strip punctuation, upper-case the CNPJ and check the digits; the
  CNPJ check maps each character to its code point minus 48, so numeric and alphanumeric CNPJs
  share the algorithm.
- `brazilianPhoneSchema` (area code 11–99 and 10 or 11 digits), `postalCodeSchema` (8 digits),
  `brazilianStateSchema` (`z.enum(BrazilianState)`) and `billingAddressSchema` (street up to 120
  characters, number digits or `S/N`, complement up to 60, neighbourhood and city up to 60).
- `saveBillingProfileSchema` is discriminated by `holderType`: individual with `cpfSchema`,
  company with `cnpjSchema`; `holderName` 2–100 characters; `billingEmail` uses `emailSchema`.
- `startBillingCheckoutSchema`: `{ paymentMethod: z.enum(PaymentMethodType), termsAccepted: z.literal(true) }`;
  unknown keys are dropped.
- `asaasWebhookPayloadSchema` validates only the envelope: `id` and `event` non-empty strings,
  `dateCreated` optional, and optional `payment`, `checkout`, `subscription` and
  `pixAutomaticAuthorization` objects whose `id` and `externalReference` are strings when present
  and whose `subscription` and `customer` are strings or objects (Asaas's `checkout.subscription` is an
  object), so a real checkout event is never answered 422; the adapter reads only strings.
- `billingProfileResponseSchema`, `billingCheckoutResponseSchema` and the extended
  `subscriptionSummaryResponseSchema` validate responses in the web mappers.
- `billingCheckoutStartedEventSchema` and `billingProviderEventReceivedEventSchema` trigger the
  jobs.

**Web schemas** (`web/`): `billingDetailsFormSchema` composes the same primitives with the PT-BR
messages of the frames, as `userInviteFormSchema` does; `subscriptionSearchSchema` accepts
`checkout` in `start`, `success`, `cancelled` and `expired` with `.catch(undefined)`.

**Environment:** `serverEnvSchema` requires `ASAAS_API_URL`, `ASAAS_API_KEY` and
`ASAAS_WEBHOOK_TOKEN` (at least 32 characters). Its `superRefine` requires
`https://api-sandbox.asaas.com/v3` in `dev` and `stg` and `https://api.asaas.com/v3` in `prod`,
naming the variable.

`index.ts` exports every new schema.

### apps/server

#### REST

| Route | Decorator and profiles | Body | Response | Errors |
| --- | --- | --- | --- | --- |
| `GET /billing-profile` | `BillingProfileController()`, Manager | — | 200 `BillingProfileResponseDto` | 401, 403, 404 |
| `PUT /billing-profile` | Same | `saveBillingProfileSchema` | 200 `BillingProfileResponseDto` | 400, 401, 403, 422, 503 |
| `POST /subscriptions/checkout` | `SubscriptionsController()`, Manager | `startBillingCheckoutSchema` | 201 `BillingCheckoutResponseDto` | 400, 401, 403, 409, 422, 503 |
| `POST /billing/webhooks/asaas` | `BillingWebhooksController()` (public, token guard) | `asaasWebhookPayloadSchema` | 200, no body | 401, 422 |
| `GET /subscriptions/current` | Unchanged | — | Extended `SubscriptionSummaryResponseDto` | Unchanged |

- Controllers follow the existing pattern: they build their use case in the constructor from
  injected tokens, take `@CurrentAccount()` for the shop and user, derive `RequestBody` from the
  use case, parse the body with `ZodValidationPipe`, document every status with `@ApiResponse`
  and stay comment-free.
- `StartBillingCheckoutController` passes `request.ip` and builds the return addresses from
  `SCOOPS_WEB_APP_URL` (`/subscription?checkout=success|cancelled|expired`).
- `BillingWebhooksController()` composes `Controller('billing/webhooks')`, `PublicRoute()` and
  `UseGuards(AsaasWebhookTokenGuard)`. The guard compares the SHA-256 digests of the
  `asaas-access-token` header and `ASAAS_WEBHOOK_TOKEN` with `timingSafeEqual`, so a missing or
  shorter token is refused in constant time, and throws `AuthorizationError` mapped to 401.
- None of these routes carries `RequiresBillingAccess`.
- New response DTOs, one per file: `BillingProfileResponseDto`, `BillingAddressResponseDto`,
  `BillingCheckoutResponseDto`, `PaymentMethodResponseDto` and
  `LatestBillingCheckoutResponseDto`; `SubscriptionSummaryResponseDto` references the last two.
- `rest-client/billing` gains `billing-profile.rest` and `billing-webhooks.rest`, and
  `subscriptions.rest` gains the checkout request.

**Trust proxy:** `App` gains `configureTrustProxy(trustedProxies)`, which sets Express `trust proxy` to
the list it receives. `serverEnvSchema` gains `SCOOPS_SERVER_TRUSTED_PROXIES`, a comma-separated
list where each entry is an IPv4 or IPv6 address, a CIDR range or one of the Express presets
`loopback`, `linklocal` and `uniquelocal`; it defaults to `loopback, linklocal, uniquelocal`, an
entry that is none of those is refused at startup, and an empty list is refused. `HttpAuthBootstrapOptions`
gains `trustedProxies`, `main.ts` reads it through `EnvProvider` and `configureHttpApp` passes it to
`configureTrustProxy`. `RestFixture` calls `configureTrustProxy` with the same default so controller
tests see the same `request.ip`. The list is validated with zod's IP and CIDR validators as a private refinement inside `server-env-schema.ts` (no new schema file, no `node:net`, preset names as literals, entries trimmed, empty entries refused), because the package may depend only on zod and core and is bundled by the web app. `RestFixture` reads the value through `moduleRef.get(EnvProvider).get('SCOOPS_SERVER_TRUSTED_PROXIES')`, so the schema default is its only definition. `.env.example` carries the default as a commented line, never an empty assignment. Staging and production keep the default while their proxies sit on
private addresses; MV-05 proves it. A different list is a non-secret setting, so it goes into the workflow's `RUNTIME_SETTINGS` and its step `env` in `server-app-cd.yml` and the deploy check validates it; it is not set only in Coolify.

#### Database

**Migration `0033_billing_checkout`,** generated by
`pnpm --filter server db:migration:generate --name billing_checkout`:

| Table | Columns | Constraints and indexes |
| --- | --- | --- |
| `billing_profiles` | `id`, `establishment_id`, `holder_type` (enum), `holder_name`, `tax_id`, `billing_email`, `phone`, `address` (jsonb `BillingAddress`), `created_at`, `updated_at` | Unique `establishment_id` |
| `billing_acceptances` | `id`, `establishment_id`, `user_id`, `terms_version`, `privacy_version`, `ip_address`, `accepted_at` | Index on (`establishment_id`, `accepted_at`) |
| `billing_checkouts` | `id`, `establishment_id`, `payment_method` (enum), `status` (enum), `previous_subscription_status` (subscription status enum), `provider_checkout_id`, `provider_subscription_id`, `provider_payment_id`, `url`, `expires_at`, `settled_at`, `created_at`, `updated_at` | Partial unique `establishment_id` where `status = 'open'`; unique `provider_checkout_id`; index on `provider_subscription_id`; index on (`establishment_id`, `created_at`) |
| `billing_provider_events` | `id`, `provider_event_id`, `provider_event_type`, `type` (enum), `establishment_id` (nullable), `provider_checkout_id`, `provider_payment_id`, `provider_subscription_id`, `provider_customer_id`, `occurred_at`, `received_at` | Unique `provider_event_id` |
| `billing_subscriptions` | Unchanged columns | New unique index on `provider_customer_id` |

No table is foreign-keyed to Identity, following `billing_subscriptions`. New pg enums:
`billing_holder_type`, `billing_payment_method_type`, `billing_checkout_status` and
`billing_provider_event_type`.

**Repositories:** `DrizzleBillingProfilesRepository`, `DrizzleBillingAcceptancesRepository`,
`DrizzleBillingCheckoutsRepository` (maps the partial-index violation to `ConflictError`) and
`DrizzleBillingProviderEventsRepository` (`insert … on conflict do nothing returning`), each with
its mapper and Drizzle entity type. `DrizzleSubscriptionsRepository` gains
`findByProviderCustomerId`. `DrizzleBillingDatabase` wires the four new repositories, and
`unavailable-billing-repositories.ts` keeps only the charges and fiscal-documents classes, with its
comment updated to name #86 and PRQ-10/11. `BILLING_REPOSITORIES` gains `checkouts`; its
`profiles`, `acceptances` and `providerEvents` tokens already exist but are bound nowhere.
`BillingDatabaseModule` registers the four new Drizzle repositories, binds `profiles`,
`acceptances`, `providerEvents` and `checkouts` with `useExisting`, and exports them, so
controllers build `GetBillingProfileUseCase` and `GetSubscriptionSummaryUseCase` from them and
fixtures assert their rows. `BillingSeeder` injects the four contracts and calls their
`removeAll()` before clearing subscriptions.

#### Messaging

| Job | Trigger | Steps | Concurrency |
| --- | --- | --- | --- |
| `ApplyBillingProviderEventJob` (`billing/apply-provider-event`) | `billing/provider-event.received` | One `step.run` with `ApplyBillingProviderEventUseCase` | `BILLING_CHECKOUT_CONCURRENCY`: `{ limit: 1, key: '"billing-checkout:" + event.data.establishmentId', scope: 'env' }` |
| `ExpireBillingCheckoutJob` (`billing/expire-checkout`) | `billing/checkout.started` | `step.sleepUntil('wait-for-deadline', expiresAt)`, then up to 25 `step.run('expire-checkout-<n>')` calls with `ExpireBillingCheckoutUseCase`, separated by `step.sleep('wait-for-analysis-<n>', '1h')` while the answer is `shouldRecheck`; the 25th call has `isFinalCheck`. When a call fails for good, one more step `expire-checkout-after-failure` runs the same use case (final only at the 25th check), and the original error is then rethrown | The same constant, so both jobs run one at a time per shop |

Both follow `StartTrialJob`: `eventType` with the validation schema, `onFailure` with
`recordTerminalFailure`, and `recordSuccessfulRun`. Inside the step, `BadRequestError` and
`NotFoundError`, which cannot succeed without a new event, become `NonRetriableError` with the
original error as `cause`, as `jobs-testing-rules.md` requires; `ServiceUnavailableError`,
`ConflictError` and unexpected errors stay retriable. `BILLING_CHECKOUT_CONCURRENCY` lives in
`billing/constants`, so the two jobs cannot drift apart: an env-scoped limit is shared only by
identical keys. They are registered in `BillingMessagingModule` and in the `InngestModule.forRoot`
functions list of `app.module.ts`.

#### Provision

**`AsaasBillingProvider`** implements `BillingProvider` and is bound to
`BILLING_PROVIDERS.billing` by `BillingProvisionModule` with `useFactory`, injecting `EnvProvider`
and `TELEMETRY` and passing a 10 000 ms timeout, as `CommunicationProvisionModule` binds email.
The timeout is a constructor number, so a class binding with `useExisting` cannot carry it. It reads `ASAAS_API_URL` and
`ASAAS_API_KEY` through `EnvProvider`, sends the key in the `access_token` header and uses
`fetch` with `AbortSignal.timeout` set to the timeout it is built with. Asaas 4xx answers become `BadRequestError("O Asaas
não aceitou esses dados. Confira e tente novamente.")`, except a 404 on a cancellation, which
counts as done, and a 404 on `findCheckoutPayment`, which returns a `pending` payment because
Asaas no longer holds one; 5xx, network errors and timeouts become `ServiceUnavailableError`. Logs never
include the key, the token or request bodies. Every call ends with
`recordProviderCall({ dependency: 'billing-provider', operation, outcome, durationMs, errorClass })`,
where `operation` is the port method from that closed union and `errorClass` the thrown core
error's class name. `SentryTelemetry.recordProviderCall` counts `scoops.provider.call.outcome` and records
`scoops.provider.call.duration` with the `dependency`, `operation`, `outcome` and `error_class`
attributes, as `recordJobRun` does.

| Operation | Asaas calls |
| --- | --- |
| `saveCustomer` | With an id, `PUT /customers/{id}`; a 404 there falls back to the lookup below and then to `POST /customers`, and the id that comes back replaces the stored one. Without an id, `GET /customers?externalReference=<shop id>` and update the match, or `POST /customers` with `externalReference` = shop id |
| `createCheckout`, card | `POST /checkouts` with `billingTypes: ['CREDIT_CARD']`, `chargeTypes: ['RECURRENT']`, `minutesToExpire: 60`, `callback` (success, cancel, expired), one item `Scoops Completo` at `amount`, `subscription: { cycle: 'MONTHLY', nextDueDate }`, the customer and `externalReference` = attempt id |
| `createCheckout`, Automatic Pix | `POST /subscriptions` with `billingType: 'PIX'`, `cycle: 'MONTHLY'`, `value`, `nextDueDate`, the customer and `externalReference`; then the subscription's first payment; then `PUT /payments/{id}` with `callback: { successUrl, autoRedirect: true }`, whose 400 (Asaas refuses it for an account without a registered website) is tolerated; returns its `invoiceUrl`. After a timeout or an Asaas outage on `POST /subscriptions`, the adapter looks the subscription up by `externalReference` and deletes it before it rethrows, and a failed cleanup is recorded as a provider-call failure (operation `cancelCheckout`) |
| `cancelCheckout` | Card: `POST /checkouts/{id}/cancel`. Pix: `DELETE /subscriptions/{id}` |
| `findCheckoutPayment` | The first payment of the Asaas subscription created for the attempt (found by the stored id, or for a card checkout through the subscription Asaas created for it, found by reading `GET /subscriptions` (100 per page, up to 5 pages) and keeping the one whose `checkoutSession` equals the provider checkout id, because Asaas ignores that filter), mapped to `BillingProviderPayment`; the card snapshot comes from the payment's credit-card data. The Sandbox confirmed the card lookup (MV-01): the hosted Checkout leaves `externalReference` empty on its subscription and payment |
| `findPaymentMethod` | The Automatic Pix authorization of the subscription, mapped to `PaymentMethodStatus` (FR-08) |
| `parseEvent` | Maps the listed Asaas types (`CHECKOUT_PAID`, `CHECKOUT_CANCELED`, `CHECKOUT_EXPIRED`, `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_AWAITING_RISK_ANALYSIS`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`, `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CREATED`, `_ACTIVATED`, `_CANCELLED`, `_EXPIRED`, `_REFUSED`) to `BillingProviderEventType` and extracts the identifiers; any other type gives `undefined`. `checkoutReference` is the `externalReference` only when it is a UUID; any other value is dropped, so a foreign reference never reaches a `uuid` lookup |

Following the provision Rules, the adapter has no test file of its own: controller and job tests
run it against `AsaasStubServer`.

**Test fixture `AsaasStubServer`** (`billing/fixtures/asaas-stub-server.ts`) is a `node:http`
server on a random local port that records every request (method, path, headers, body) and
answers from per-test scripted responses, including a hanging response.
`BillingModuleFixture` starts it before applying its environment, so `ASAAS_API_URL` carries the
stub's port, and applies test values for `ASAAS_API_KEY` and `ASAAS_WEBHOOK_TOKEN`. It overrides
`BILLING_PROVIDERS.billing` with the same adapter built with a 200 ms timeout in both its REST
and its Inngest registration paths, so the hanging case finishes quickly, exposes the stub and
`TELEMETRY` to the tests, and stops the stub on close. This is the project-approved test service for Asaas (Q21A).

**Configuration:** `.env.example` documents the three Asaas variables and the trusted-proxies default; `server-app-ci.yml` sets test
values; `server-app-cd.yml` adds `ASAAS_API_URL` to `RUNTIME_SETTINGS` per environment;
`scripts/validate-deploy-env.mjs` adds `ASAAS_API_URL` to the server's required settings and
validates it through `serverEnvSchema`, so a missing or wrong URL fails by name. The two secrets
live only in Coolify, as `infrastructure.md` states. The deploy check drops schema issues for
names absent from the env file, so it does not judge an absent secret, which server startup
refuses instead (AC-47); a secret put in the env file by mistake is still validated by name.

### apps/web

#### Postal code lookup (FR-18)

`PostalCodeService` (core interface `findAddress(postalCode)`, answering `PostalCodeAddress` with `street`, `neighborhood`, `city` and `state`) is implemented in `rest/services/postal-code-service.ts` over a second `AxiosRestClient` whose base URL is `https://viacep.com.br/ws` and whose `withCredentials` is false, because the service answers `Access-Control-Allow-Origin: *`. `AxiosRestClient` takes an options argument for that flag. `postalCodeAddressMapper` parses the answer with `postalCodeLookupResponseSchema` (validation package) and treats `erro`, a missing city or an invalid state as not found, which the service turns into a 404 `RestResponse`. The context exposes `postalCodeService`. `useBillingAddressSection` runs the lookup as FR-18 describes and swallows every failure; the application's own telemetry carries no CEP, because the request duration records only method and status. Sentry Replay (1% of sessions, every error session) records the URL, method and status of every request by default, so a replay can contain the CEP in the ViaCEP URL, as it already contains the identifiers in the server URLs; the Spec accepts that and adds no filter.

#### UI

**Subscription page** (`ui/billing/widgets/pages/subscription-page`):
- `use-subscription-page.ts` selects the view: `loading`, `error`, `preparing`, `trial`,
  `blocked`, `pending-payment` and `active`. It owns the dialog state (`details`, `summary`,
  `closed`, with the method preselected by the notice) and removes the `checkout` search value
  with `navigate({ replace: true })`.
- New `active-view`, `pending-payment-view`, `open-checkout-notice` and `checkout-return-message`
  (with `use-checkout-return-message.ts`, which selects the message from the search value and the
  summary, refreshes every 3 s for 2 minutes and moves focus to the message).
- `trial-view` and `blocked-view` render the notice and hide `subscribe-action` while an attempt
  is open; `subscription-status-pill` and `plan-card` gain the pending and active states.
- `CHECKOUT_NOTICE` and its placeholder message are removed from `use-subscription-page.ts` and
  from `subscription.page.test.ts`; `billing-copy.ts` gains the new copy, and `payment-method-presentation.ts` maps methods and authorization
  states to labels and icons.

**Components** (`ui/billing/widgets/components`):
- `billing-details-dialog`: React Hook Form with `billingDetailsFormSchema`, input masks, the
  first-entry and edit variants, and the 400/503 messages.
- `checkout-summary-dialog`: the summary, the method radio group, the acceptance and the busy,
  409, 400 and 503 states. For 409 it shows the response's message (`response.errorMessage`, as
  `use-new-sale-page.ts` does), which carries the FR-05 or FR-06 sentence; for 400 and 503 it
  shows its own copy.
- `billing-data-card` and `payment-method-card`, shared by the summary, Pending and Active views.
- `trial-banner` links to `/subscription?checkout=start`.

**Hooks** (`ui/billing/hooks`): `use-billing-profile-query`, `use-save-billing-profile-action`
and `use-start-billing-checkout-action`, which opens `checkoutUrl` in the same tab through
`useNavigation`. `use-subscription-summary-query` accepts the polling interval; activation
invalidates the access query (FR-13).

**Shared:** `Anchor` accepts `search`; `use-navigation.ts` gains `useExternalNavigation`, which assigns
`window.location` (a separate hook, because adding a member to `useNavigation` would break the existing tests that mock it); the icon set gains `arrow-up-right`, `building-2` and `file-text`, which the frames use and
`icon-name.ts` lacks.

**Legal:** `terms-of-use.ts` and `privacy-policy.ts` take their `version` from
`BillingLegalDocumentVersions` and carry the approved wording (Q27A) with the delivery date.
The approved wording, recorded here from the Q27A answer (the Terms' §4 on cancellation and
refund stays "previsto"):
- **Terms §3 "Teste, plano e cobrança"**, four paragraphs replacing the current three:
  1. "O plano Scoops Completo custa R$ 99,90 por mês, com impostos inclusos e sem outras taxas, e inclui usuários, produtos, pedidos e movimentações ilimitados. O teste gratuito dura 14 dias e não exige cartão de crédito. Esses limites comerciais não dispensam o uso regular da plataforma."
  2. "Um Gerente contrata o plano na página Assinatura. Antes do pagamento, o resumo mostra o plano, o preço, a cobrança do dia, a recorrência mensal e os dados de faturamento, e pede o aceite destes Termos e da Política de Privacidade. O pagamento é feito por cartão de crédito ou Pix Automático em página segura do Asaas; o Scoops não recebe números de cartão, códigos de segurança nem credenciais bancárias."
  3. "Contratar durante o teste cobra a primeira mensalidade no mesmo dia. A assinatura só é ativada quando o Asaas confirma o pagamento; a partir daí, os dias restantes do teste terminam e o ciclo mensal começa. As mensalidades seguintes vencem todo mês no mesmo dia: no cartão, são cobradas automaticamente; no Pix Automático, são debitadas conforme a autorização dada no aplicativo do banco e, sem essa autorização, chegam como Pix comum para pagamento a cada mês. Alterações de preço serão comunicadas previamente, respeitando a oferta contratada e a legislação aplicável."
  4. "Recursos de assinatura ainda em implementação, como cancelamento e reembolso pela interface, não devem ser considerados disponíveis apenas por constarem nesta minuta."
- **Privacy Policy §2, last item:** "Contratação paga: titular, CPF/CNPJ, telefone, endereço, e-mail financeiro, referências do Asaas (cliente, assinatura, cobrança e forma de pagamento, como bandeira e últimos quatro dígitos do cartão) e evidências de aceite, incluindo versão dos documentos, usuário, data, horário e IP." It drops "documentos fiscais da assinatura".
- **Privacy Policy §4, second paragraph:** "O Asaas processa a cobrança da assinatura do Scoops. Para isso, recebe do Scoops os dados de faturamento do titular e coleta diretamente, em sua página segura, os dados do cartão ou a autorização do Pix Automático, que o Scoops não recebe. O Asaas também pode enviar ao e-mail financeiro avisos e comprovantes das cobranças. Não há processamento de pagamentos dos consumidores da loja pelo Scoops."
- **Privacy Policy §4, new paragraph (review thread `discussion_r4847680130`):** "Ao preencher o CEP do endereço de faturamento, o navegador consulta o serviço ViaCEP (viacep.com.br), que recebe o CEP digitado e o endereço IP do usuário para sugerir o endereço. Nenhum outro dado de faturamento é enviado ao ViaCEP." The Privacy version stays `0.2 — minuta`, because that bump belongs to this unreleased delivery; the page keeps the delivery date.

**Widget tests:** colocated tests for each new component and hook with substantial logic, per
`widget-testing-rules.md`.

#### Routes

`routes/_authenticated/subscription/index.tsx` validates its search with
`subscriptionSearchSchema` and keeps `requireManagerMiddleware`.

#### REST

`BillingService` gains `getBillingProfile` (`GET /billing-profile`, 404 mapped to no profile),
`saveBillingProfile` (`PUT /billing-profile`) and `startCheckout`
(`POST /subscriptions/checkout`). New `billing-profile-mapper.ts` and `billing-checkout-mapper.ts`
and the extended `subscription-summary-mapper.ts` validate responses with the shared schemas;
the service only maps operations to paths and passes each body through its mapper.

**Playwright:** `tests/fixtures/billing-module-fixture.ts` mocks the three new routes and the
extended summary, and `tests/billing/pages/subscription.page.test.ts`,
`tests/billing/layouts/trial-banner.layout.test.ts` and
`tests/identity/pages/legal-document.page.test.ts` cover the ACs named in section 2.

### Path map

Paths are relative to the repository root. Internal names may be adjusted under the Rules,
with this table updated in the same change.

#### packages/core

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `packages/core/src/billing/domain/entities/billing-checkout.ts` | Create | FR-05, FR-06, AC-13, AC-17 | Checkout attempt entity |
| `packages/core/src/billing/domain/entities/index.ts` | Modify | FR-05, AC-13 | Export |
| `packages/core/src/billing/domain/entities/fakers/billing-checkout-faker.ts` | Create | FR-06, FR-08, AC-17, AC-27 | Test data |
| `packages/core/src/billing/domain/entities/fakers/billing-profile-faker.ts` | Create | FR-01, FR-02, AC-07 | Test data |
| `packages/core/src/billing/domain/entities/fakers/index.ts` | Modify | FR-08, AC-27 | Exports |
| `packages/core/src/billing/domain/events/billing-checkout-started-event.ts` | Create | FR-09, AC-13, AC-35 | Starts the deadline job |
| `packages/core/src/billing/domain/events/billing-provider-event-received-event.ts` | Create | FR-07, FR-08, AC-24 | Starts the apply job |
| `packages/core/src/billing/domain/events/index.ts` | Modify | FR-07, AC-24 | Exports |
| `packages/core/src/billing/domain/strategies/billing-checkout-settlement-strategy.ts` | Create | FR-08, FR-09, AC-27–AC-31, AC-35 | Read-back decisions |
| `packages/core/src/billing/domain/strategies/automatic-pix-activation-strategy.ts` | Create | FR-08, FR-09, AC-28, AC-32 | Which Asaas subscription's authorization an activation must read (review FND-43) |
| `packages/core/src/billing/domain/strategies/automatic-pix-authorization-strategy.ts` | Create | FR-08, FR-09, AC-28, AC-32 | Applies the authorization read to the settlement, or asks for a retry |
| `packages/core/src/billing/domain/strategies/index.ts` | Modify | FR-08, FR-09, AC-27, AC-32 | Exports |
| `packages/core/src/billing/domain/structures/billing-checkout-status.ts` | Create | FR-06, AC-17 | Attempt statuses |
| `packages/core/src/billing/domain/structures/brazilian-state.ts` | Create | FR-01, AC-02 | 27 UFs |
| `packages/core/src/billing/domain/structures/billing-legal-document-versions.ts` | Create | FR-04, FR-16, AC-12, AC-44 | Legal versions |
| `packages/core/src/billing/domain/structures/billing-provider-event-type.ts` | Create | FR-07, FR-08, AC-24 | Neutral event vocabulary |
| `packages/core/src/billing/domain/structures/billing-provider-payment.ts` | Create | FR-08, AC-27 | Read-back result |
| `packages/core/src/billing/domain/structures/billing-address.ts` | Modify | FR-01, AC-02 | State and number types |
| `packages/core/src/billing/domain/structures/billing-checkout-request.ts` | Modify | FR-05, AC-13, AC-14 | Provider checkout request |
| `packages/core/src/billing/domain/structures/checkout-session.ts` | Modify | FR-05, AC-13, AC-14 | Provider ids and address |
| `packages/core/src/billing/domain/structures/billing-provider-customer.ts` | Modify | FR-05, AC-13 | Shop reference |
| `packages/core/src/billing/domain/structures/billing-provider-event.ts` | Modify | FR-07, AC-24 | Identifiers only |
| `packages/core/src/billing/domain/structures/subscription-summary.ts` | Modify | FR-06, FR-12, AC-21, AC-40 | Period, method, latest attempt |
| `packages/core/src/billing/domain/structures/index.ts` | Modify | FR-05, AC-13 | Exports |
| `packages/core/src/billing/interfaces/billing-checkouts-repository.ts` | Create | FR-06, AC-17, AC-19 | Attempt persistence |
| `packages/core/src/billing/interfaces/billing-provider.ts` | Modify | FR-05, FR-08, AC-13, AC-27 | Asaas port |
| `packages/core/src/billing/interfaces/billing-database.ts` | Modify | FR-06, AC-17 | Checkouts repository |
| `packages/core/src/billing/interfaces/billing-provider-events-repository.ts` | Modify | FR-07, AC-25 | `add` returning duplicates, `removeAll` |
| `packages/core/src/billing/interfaces/subscriptions-repository.ts` | Modify | FR-07, AC-24 | `findByProviderCustomerId` |
| `packages/core/src/billing/interfaces/billing-profiles-repository.ts` | Modify | FR-01, AC-03 | `removeAll` for the seeder |
| `packages/core/src/billing/interfaces/billing-acceptances-repository.ts` | Modify | FR-04, AC-12 | `removeAll` for the seeder |
| `packages/core/src/billing/interfaces/billing-service.ts` | Modify | FR-01, FR-05, AC-01, AC-13 | Web REST contract |
| `packages/core/src/billing/domain/structures/postal-code-address.ts` | Create | FR-18, AC-48 | Lookup result |
| `packages/core/src/billing/interfaces/postal-code-service.ts` | Create | FR-18, AC-48 | Web lookup contract |
| `packages/core/src/billing/interfaces/index.ts` | Modify | FR-06, AC-17 | Export |
| `packages/core/src/billing/use-cases/get-billing-profile-use-case.ts` | Create | FR-01, FR-02, AC-01, AC-06 | Read billing data |
| `packages/core/src/billing/use-cases/save-billing-profile-use-case.ts` | Create | FR-01, FR-02, AC-03, AC-07 | Save and sync |
| `packages/core/src/billing/use-cases/start-billing-checkout-use-case.ts` | Create | FR-04–FR-06, AC-12–AC-19 | Acceptance and attempt |
| `packages/core/src/billing/use-cases/receive-billing-provider-event-use-case.ts` | Create | FR-07, AC-24–AC-26 | Store and route events |
| `packages/core/src/billing/use-cases/apply-billing-provider-event-use-case.ts` | Create | FR-08, FR-13, AC-27–AC-34 | Apply after read-back |
| `packages/core/src/billing/use-cases/expire-billing-checkout-use-case.ts` | Create | FR-09, AC-35 | Deadline check |
| `packages/core/src/billing/use-cases/get-subscription-summary-use-case.ts` | Modify | FR-06, FR-12, AC-21, AC-40 | Extended summary |
| `packages/core/src/billing/use-cases/create-billing-checkout-use-case.ts` | Remove | FR-05, AC-13 | Replaced |
| `packages/core/src/billing/use-cases/process-billing-webhook-use-case.ts` | Remove | FR-07, FR-08, AC-24 | Replaced |
| `packages/core/src/billing/use-cases/index.ts` | Modify | FR-05, AC-13 | Exports |
| `packages/core/src/billing/use-cases/tests/get-billing-profile-use-case.test.ts` | Create | FR-01, AC-01 | Unit tests |
| `packages/core/src/billing/use-cases/tests/save-billing-profile-use-case.test.ts` | Create | FR-02, AC-07 | Unit tests |
| `packages/core/src/billing/use-cases/tests/start-billing-checkout-use-case.test.ts` | Create | FR-04–FR-06, AC-12–AC-19, AC-44 | Unit tests |
| `packages/core/src/billing/use-cases/tests/receive-billing-provider-event-use-case.test.ts` | Create | FR-07, AC-24–AC-26 | Unit tests |
| `packages/core/src/billing/use-cases/tests/apply-billing-provider-event-use-case.test.ts` | Create | FR-08, AC-27–AC-34 | Unit tests |
| `packages/core/src/billing/use-cases/tests/expire-billing-checkout-use-case.test.ts` | Create | FR-09, AC-35 | Unit tests |
| `packages/core/src/billing/use-cases/tests/get-subscription-summary-use-case.test.ts` | Modify | FR-06, FR-12, AC-21 | Summary cases |
| `packages/core/src/shared/interfaces/telemetry-provider.ts` | Modify | FR-17, AC-16 | Provider-call signal |

#### packages/validation

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `packages/validation/src/billing/cpf-schema.ts` | Create | FR-01, AC-02, AC-03 | CPF check digits |
| `packages/validation/src/billing/cnpj-schema.ts` | Create | FR-01, AC-02, AC-03 | Numeric and alphanumeric CNPJ |
| `packages/validation/src/billing/brazilian-phone-schema.ts` | Create | FR-01, AC-02 | Phone |
| `packages/validation/src/billing/postal-code-schema.ts` | Create | FR-01, AC-02 | CEP |
| `packages/validation/src/billing/brazilian-state-schema.ts` | Create | FR-01, AC-02 | UF |
| `packages/validation/src/billing/billing-address-schema.ts` | Create | FR-01, AC-02 | Address |
| `packages/validation/src/billing/save-billing-profile-schema.ts` | Create | FR-01, FR-02, AC-04 | REST input |
| `packages/validation/src/billing/start-billing-checkout-schema.ts` | Create | FR-04, AC-12 | REST input |
| `packages/validation/src/billing/asaas-webhook-payload-schema.ts` | Create | FR-07, AC-23 | Webhook envelope |
| `packages/validation/src/billing/billing-profile-response-schema.ts` | Create | FR-02, AC-06 | Web response validation |
| `packages/validation/src/billing/http-url-schema.ts` | Create | FR-05, AC-13, AC-20 | `http:` and `https:` only for the Asaas checkout URL |
| `packages/validation/src/billing/billing-checkout-response-schema.ts` | Create | FR-05, AC-13 | Web response validation |
| `packages/validation/src/billing/subscription-summary-response-schema.ts` | Modify | FR-06, FR-12, AC-21 | Extended summary |
| `packages/validation/src/billing/billing-checkout-started-event-schema.ts` | Create | FR-09, AC-35 | Job trigger |
| `packages/validation/src/billing/billing-provider-event-received-event-schema.ts` | Create | FR-08, AC-27 | Job trigger |
| `packages/validation/src/billing/postal-code-lookup-response-schema.ts` | Create | FR-18, AC-48 | ViaCEP answer |
| `packages/validation/src/web/billing-details-form-schema.ts` | Create | FR-01, AC-02 | Form with PT-BR messages |
| `packages/validation/src/web/subscription-search-schema.ts` | Create | FR-10, AC-36, AC-38 | `checkout` search value |
| `packages/validation/src/environment/server-env-schema.ts` | Modify | FR-04, FR-17, AC-45, AC-46 | Asaas variables and trusted proxies |
| `packages/validation/src/index.ts` | Modify | FR-01, AC-02 | Exports |

#### apps/server

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `apps/server/.env.example` | Modify | FR-04, FR-17, AC-45, AC-46 | Asaas variables and trusted proxies |
| `apps/server/rest-client/billing/subscriptions.rest` | Modify | FR-05, AC-13 | Checkout example |
| `apps/server/rest-client/billing/billing-profile.rest` | Create | FR-01, AC-01 | Profile examples |
| `apps/server/rest-client/billing/billing-webhooks.rest` | Create | FR-07, AC-24 | Webhook example |
| `apps/server/src/app.ts` | Modify | FR-04, FR-17, AC-46 | Trust proxy from the setting |
| `apps/server/src/main.ts` | Modify | FR-04, FR-17, AC-46 | Passes the trusted proxies to `App` |
| `apps/server/src/app.module.ts` | Modify | FR-08, FR-09, AC-27, AC-35 | Register both jobs |
| `apps/server/src/shared/rest/tests/rest-fixture.ts` | Modify | FR-04, FR-17, AC-46 | Same trust proxy in tests |
| `apps/server/src/shared/provision/telemetry/sentry-telemetry-provider.ts` | Modify | FR-17, AC-16 | Provider-call metrics |
| `apps/server/src/shared/database/drizzle/migrations/0033_billing_checkout.sql` | Generate | FR-01, FR-06, FR-07, AC-03, AC-19, AC-25 | Tables and indexes |
| `apps/server/src/shared/database/drizzle/migrations/meta/0033_snapshot.json` | Generate | FR-06, AC-19 | Drizzle snapshot |
| `apps/server/src/shared/database/drizzle/migrations/meta/_journal.json` | Generate | FR-06, AC-19 | Drizzle journal |
| `apps/server/src/billing/billing.module.ts` | Modify | FR-01, FR-05, FR-07, AC-01 | New controllers |
| `apps/server/src/billing/constants/billing-repositories.ts` | Modify | FR-06, AC-17 | `checkouts` token |
| `apps/server/src/billing/constants/billing-checkout-concurrency.ts` | Create | FR-08, FR-09, AC-34 | One concurrency setting for both jobs |
| `apps/server/src/billing/constants/index.ts` | Modify | FR-08, AC-34 | Export |
| `apps/server/src/billing/decorators/billing-profile-controller.ts` | Create | FR-01, AC-01 | Route decorator |
| `apps/server/src/billing/decorators/billing-webhooks-controller.ts` | Create | FR-07, AC-22 | Public route decorator with the token guard |
| `apps/server/src/billing/decorators/index.ts` | Modify | FR-07, AC-22 | Exports |
| `apps/server/src/billing/rest/controllers/get-billing-profile.controller.ts` | Create | FR-02, AC-06, AC-42 | `GET /billing-profile` |
| `apps/server/src/billing/rest/controllers/save-billing-profile.controller.ts` | Create | FR-01, FR-02, AC-03, AC-07 | `PUT /billing-profile` |
| `apps/server/src/billing/rest/controllers/start-billing-checkout.controller.ts` | Create | FR-04, FR-05, AC-12–AC-19 | `POST /subscriptions/checkout` |
| `apps/server/src/billing/rest/controllers/receive-asaas-webhook.controller.ts` | Create | FR-07, AC-22–AC-26 | `POST /billing/webhooks/asaas` |
| `apps/server/src/billing/rest/controllers/get-current-subscription.controller.ts` | Modify | FR-06, FR-12, AC-21 | Checkouts dependency |
| `apps/server/src/billing/rest/controllers/index.ts` | Modify | FR-01, AC-01 | Exports |
| `apps/server/src/billing/rest/controllers/tests/get-billing-profile.controller.test.ts` | Create | FR-02, FR-14, AC-06, AC-42 | Controller tests |
| `apps/server/src/billing/rest/controllers/tests/save-billing-profile.controller.test.ts` | Create | FR-01, FR-02, FR-14, AC-03, AC-04, AC-07, AC-42 | Controller tests |
| `apps/server/src/billing/rest/controllers/tests/start-billing-checkout.controller.test.ts` | Create | FR-04–FR-06, FR-14, FR-17, AC-12–AC-19, AC-42, AC-46 | Controller tests |
| `apps/server/src/billing/rest/controllers/tests/receive-asaas-webhook.controller.test.ts` | Create | FR-07, AC-22–AC-26 | Controller tests |
| `apps/server/src/billing/rest/controllers/tests/get-current-subscription.controller.test.ts` | Modify | FR-06, FR-12, AC-21 | Extended summary |
| `apps/server/src/billing/rest/guards/asaas-webhook-token.guard.ts` | Create | FR-07, AC-22 | Constant-time token check |
| `apps/server/src/billing/rest/dtos/billing-profile-response.dto.ts` | Create | FR-02, AC-06 | OpenAPI DTO |
| `apps/server/src/billing/rest/dtos/billing-address-response.dto.ts` | Create | FR-02, AC-06 | Nested DTO |
| `apps/server/src/billing/rest/dtos/billing-checkout-response.dto.ts` | Create | FR-05, AC-13 | OpenAPI DTO |
| `apps/server/src/billing/rest/dtos/payment-method-response.dto.ts` | Create | FR-12, AC-40 | Nested DTO |
| `apps/server/src/billing/rest/dtos/latest-billing-checkout-response.dto.ts` | Create | FR-06, AC-21 | Nested DTO |
| `apps/server/src/billing/rest/dtos/subscription-summary-response.dto.ts` | Modify | FR-06, FR-12, AC-21 | Extended summary |
| `apps/server/src/billing/rest/dtos/index.ts` | Modify | FR-05, AC-13 | Exports |
| `apps/server/src/billing/database/billing-database.module.ts` | Modify | FR-01, FR-06, AC-01, AC-17 | Bind and export `profiles`, `acceptances`, `providerEvents` and `checkouts` |
| `apps/server/src/billing/database/billing-seeder.ts` | Modify | FR-06, AC-17 | Clear the four new tables through their contracts |
| `apps/server/src/billing/database/drizzle/drizzle-billing-database.ts` | Modify | FR-01, FR-06, FR-07, AC-17 | Wire repositories |
| `apps/server/src/billing/database/drizzle/models/billing-profile-model.ts` | Create | FR-01, AC-03 | Table |
| `apps/server/src/billing/database/drizzle/models/billing-acceptance-model.ts` | Create | FR-04, AC-12 | Table |
| `apps/server/src/billing/database/drizzle/models/billing-checkout-model.ts` | Create | FR-06, AC-19 | Table and partial index |
| `apps/server/src/billing/database/drizzle/models/billing-provider-event-model.ts` | Create | FR-07, AC-24, AC-25 | Table |
| `apps/server/src/billing/database/drizzle/models/billing-holder-type-model.ts` | Create | FR-01, AC-03 | Enum |
| `apps/server/src/billing/database/drizzle/models/payment-method-type-model.ts` | Create | FR-05, AC-13 | Enum |
| `apps/server/src/billing/database/drizzle/models/billing-checkout-status-model.ts` | Create | FR-06, AC-17 | Enum |
| `apps/server/src/billing/database/drizzle/models/billing-provider-event-type-model.ts` | Create | FR-07, AC-24 | Enum |
| `apps/server/src/billing/database/drizzle/models/subscription-model.ts` | Modify | FR-07, AC-24 | Unique customer index |
| `apps/server/src/billing/database/drizzle/models/index.ts` | Modify | FR-06, AC-17 | Exports |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-billing-profile-mapper.ts` | Create | FR-01, AC-03 | Mapper |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-billing-acceptance-mapper.ts` | Create | FR-04, AC-12 | Mapper |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-billing-checkout-mapper.ts` | Create | FR-06, AC-17 | Mapper |
| `apps/server/src/billing/database/drizzle/mappers/drizzle-billing-provider-event-mapper.ts` | Create | FR-07, AC-24 | Mapper |
| `apps/server/src/billing/database/drizzle/mappers/index.ts` | Modify | FR-06, AC-17 | Exports |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-billing-profiles-repository.ts` | Create | FR-01, AC-03 | Repository |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-billing-acceptances-repository.ts` | Create | FR-04, AC-12 | Repository |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-billing-checkouts-repository.ts` | Create | FR-06, AC-19 | Repository |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-billing-provider-events-repository.ts` | Create | FR-07, AC-25 | Repository |
| `apps/server/src/billing/database/drizzle/repositories/drizzle-subscriptions-repository.ts` | Modify | FR-07, AC-24 | `findByProviderCustomerId` |
| `apps/server/src/billing/database/drizzle/repositories/unavailable-billing-repositories.ts` | Modify | FR-01, FR-07, AC-01 | Keep charges and fiscal documents only |
| `apps/server/src/billing/database/drizzle/repositories/index.ts` | Modify | FR-06, AC-17 | Exports |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-billing-profile.ts` | Create | FR-01, AC-03 | Row type |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-billing-acceptance.ts` | Create | FR-04, AC-12 | Row type |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-billing-checkout.ts` | Create | FR-06, AC-17 | Row type |
| `apps/server/src/billing/database/drizzle/types/entities/drizzle-billing-provider-event.ts` | Create | FR-07, AC-24 | Row type |
| `apps/server/src/billing/database/drizzle/types/entities/index.ts` | Modify | FR-06, AC-17 | Exports |
| `apps/server/src/billing/messaging/billing-messaging.module.ts` | Modify | FR-08, FR-09, AC-27, AC-35 | Register jobs |
| `apps/server/src/billing/messaging/inngest/jobs/apply-billing-provider-event-job.ts` | Create | FR-08, AC-27–AC-34 | Apply job |
| `apps/server/src/billing/messaging/inngest/jobs/expire-billing-checkout-job.ts` | Create | FR-09, AC-35 | Deadline job |
| `apps/server/src/billing/messaging/inngest/jobs/index.ts` | Modify | FR-08, AC-27 | Exports |
| `apps/server/src/billing/messaging/inngest/jobs/tests/apply-billing-provider-event-job.test.ts` | Create | FR-08, FR-13, FR-14, AC-27–AC-30, AC-33, AC-34, AC-42 | Job tests |
| `apps/server/src/billing/messaging/inngest/jobs/tests/expire-billing-checkout-job.test.ts` | Create | FR-09, AC-35 | Job tests |
| `apps/server/src/billing/provision/asaas-billing-provider.ts` | Create | FR-05, FR-08, FR-17, AC-13, AC-16, AC-27 | Asaas adapter |
| `apps/server/src/billing/provision/billing-provision.module.ts` | Modify | FR-05, AC-13 | Register the adapter |
| `apps/server/src/billing/fixtures/asaas-stub-server.ts` | Create | FR-05, FR-08, AC-13, AC-27 | Local Asaas stub |
| `apps/server/src/billing/fixtures/billing-module-fixture.ts` | Modify | FR-05, FR-08, AC-13, AC-27 | Stub, Asaas environment, timeout override |

#### apps/web

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `apps/web/src/routes/_authenticated/subscription/index.tsx` | Modify | FR-10, AC-38 | Search validation |
| `apps/web/src/rest/services/billing-service.ts` | Modify | FR-01, FR-05, AC-01, AC-13 | Three calls |
| `apps/web/src/rest/axios/axios-rest-client.ts` | Modify | FR-18, AC-48 | Option to send no credentials |
| `apps/web/src/rest/services/postal-code-service.ts` | Create | FR-18, AC-48 | ViaCEP lookup |
| `apps/web/src/rest/mappers/billing/postal-code-address-mapper.ts` | Create | FR-18, AC-48 | ViaCEP answer to address |
| `apps/web/src/ui/shared/contexts/rest-context/types/rest-context-value.ts` | Modify | FR-18, AC-48 | `postalCodeService` |
| `apps/web/src/ui/shared/contexts/rest-context/use-rest-context-provider.ts` | Modify | FR-18, AC-48 | Second client and service |
| `apps/web/src/rest/mappers/billing/billing-profile-mapper.ts` | Create | FR-02, AC-06 | Response mapper |
| `apps/web/src/rest/mappers/billing/billing-checkout-mapper.ts` | Create | FR-05, AC-13 | Response mapper |
| `apps/web/src/rest/mappers/billing/subscription-summary-mapper.ts` | Modify | FR-06, FR-12, AC-21 | Extended summary |
| `apps/web/src/rest/mappers/billing/index.ts` | Modify | FR-02, AC-06 | Export |
| `apps/web/src/ui/billing/hooks/use-billing-profile-query.ts` | Create | FR-01, FR-02, AC-01 | Profile query |
| `apps/web/src/ui/billing/hooks/use-save-billing-profile-action.ts` | Create | FR-01, FR-02, AC-07 | Save action |
| `apps/web/src/ui/billing/hooks/use-start-billing-checkout-action.ts` | Create | FR-05, AC-13, AC-16, AC-49 | Checkout action |
| `apps/web/src/ui/billing/hooks/ensure-billing-response.ts` | Create | FR-05, AC-16 | Maps a failed `RestResponse` to the core error the dialogs translate, including 503 |
| `apps/web/src/ui/billing/hooks/use-subscription-summary-query.ts` | Modify | FR-10, AC-36 | Polling interval |
| `apps/web/src/ui/billing/constants/billing-copy.ts` | Modify | FR-03, FR-10, AC-08, AC-36 | Copy |
| `apps/web/src/ui/billing/constants/payment-method-presentation.ts` | Create | FR-12, AC-40 | Method labels |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/index.tsx` | Create | FR-01, FR-02, AC-01, AC-02 | Dialog |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/use-billing-details-dialog.ts` | Create | FR-01, AC-02, AC-03 | Form logic |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/tests/billing-details-dialog.test.tsx` | Create | FR-01, FR-02, AC-02, AC-05 | Widget test |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/tests/use-billing-details-dialog.test.ts` | Create | FR-01, AC-02 | Hook test |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/index.tsx` | Create | FR-03, AC-08–AC-10 | Dialog |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/use-checkout-summary-dialog.ts` | Create | FR-03, FR-05, AC-10, AC-16 | Dialog logic |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/tests/checkout-summary-dialog.test.tsx` | Create | FR-03, AC-06, AC-08–AC-10, AC-16 | Widget test |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/tests/use-checkout-summary-dialog.test.ts` | Create | FR-03, FR-05, AC-10, AC-16 | Hook test |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/index.tsx` | Create | FR-02, AC-06 | Shared card |
| `apps/web/src/ui/billing/widgets/components/payment-method-card/index.tsx` | Create | FR-11, FR-12, AC-39, AC-40 | Shared card |
| `apps/web/src/ui/billing/utils/billing-input-masks.ts` | Create | FR-01, AC-02, AC-03 | CPF, CNPJ, phone and CEP input masks |
| `apps/web/src/ui/billing/utils/billing-details-form.ts` | Create | FR-01, AC-02 | Form types, defaults and first-invalid-field order |
| `apps/web/src/ui/billing/widgets/components/billing-dialog-layout/index.tsx` | Create | FR-01, FR-03, AC-43 | Shared sheet and dialog layout |
| `apps/web/src/ui/billing/widgets/components/billing-dialog-actions/index.tsx` | Create | FR-01, FR-03, AC-43 | Shared cancel and submit buttons |
| `apps/web/src/ui/billing/widgets/components/billing-inline-alert/index.tsx` | Create | FR-01, FR-03, AC-05 | Shared danger alert row |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-text-field/index.tsx` | Create | FR-01, AC-02 | Text field with error row |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-text-field/use-billing-text-field.ts` | Create | FR-01, AC-02 | Field hook |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-text-field/tests/use-billing-text-field.test.ts` | Create | FR-01, AC-02 | Hook test |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-type-field/index.tsx` | Create | FR-01, AC-01 | Holder type radio group |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-type-field/use-billing-holder-type-field.ts` | Create | FR-01, AC-01 | Field hook |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-type-field/tests/use-billing-holder-type-field.test.ts` | Create | FR-01, AC-01 | Hook test |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-section/index.tsx` | Create | FR-01, AC-02 | Holder fields section |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-section/use-billing-holder-section.ts` | Create | FR-01, AC-02 | Section hook |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-holder-section/tests/use-billing-holder-section.test.ts` | Create | FR-01, AC-02 | Hook test |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-address-section/index.tsx` | Create | FR-01, AC-02 | Address fields section |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-address-section/use-billing-address-section.ts` | Create | FR-01, AC-02 | Section hook |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-address-section/tests/use-billing-address-section.test.ts` | Create | FR-01, AC-02 | Hook test |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-locality-fields/index.tsx` | Create | FR-01, AC-02 | City and state fields |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-locality-fields/use-billing-locality-fields.ts` | Create | FR-01, AC-02 | Fields hook |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-locality-fields/tests/use-billing-locality-fields.test.ts` | Create | FR-01, AC-02 | Hook test |
| `apps/web/src/ui/billing/widgets/components/billing-details-dialog/billing-state-field/index.tsx` | Create | FR-01, AC-02 | State select |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/plan-summary/index.tsx` | Create | FR-03, AC-08, AC-09 | Plan box |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/plan-summary/use-plan-summary.ts` | Create | FR-03, AC-08, AC-09 | Plan box hook |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/plan-summary/tests/use-plan-summary.test.ts` | Create | FR-03, AC-08, AC-09 | Hook test |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/payment-method-field/index.tsx` | Create | FR-03, FR-05, AC-10 | Card and Pix radio group |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/acceptance-field/index.tsx` | Create | FR-03, AC-10, AC-16 | Terms and Privacy acceptance |
| `apps/web/src/ui/billing/widgets/components/checkout-summary-dialog/secure-payment-note/index.tsx` | Create | FR-03, AC-08 | Secure payment note |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/billing-data-edit-button/index.tsx` | Create | FR-02, AC-06 | Edit button |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/billing-holder-identity/index.tsx` | Create | FR-02, AC-06 | Holder identity block |
| `apps/web/src/ui/billing/widgets/components/billing-data-card/tests/billing-data-card.test.tsx` | Create | FR-02, AC-06 | Card test |
| `apps/web/src/ui/billing/widgets/components/payment-method-card/tests/payment-method-card.test.tsx` | Create | FR-11, FR-12, AC-39, AC-40 | Card test |
| `apps/web/src/ui/billing/widgets/components/trial-banner/index.tsx` | Modify | FR-03, AC-11 | Link with `checkout=start` |
| `apps/web/src/ui/billing/widgets/components/trial-banner/tests/trial-banner.test.tsx` | Modify | FR-03, AC-11 | Link assertion |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/active-view/index.tsx` | Create | FR-12, AC-40 | Active view |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/pending-payment-view/index.tsx` | Create | FR-11, AC-39 | Pending view |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/open-checkout-notice/index.tsx` | Create | FR-06, AC-20 | Notice |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/index.tsx` | Create | FR-10, AC-36, AC-37 | Return messages |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/use-checkout-return-message.ts` | Create | FR-10, AC-36 | Selection, polling, focus |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/tests/checkout-return-message.test.tsx` | Create | FR-10, AC-36, AC-37 | Widget test |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/checkout-return-message/tests/use-checkout-return-message.test.ts` | Create | FR-10, AC-36 | Hook test |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscribe-action/index.tsx` | Modify | FR-03, AC-01, AC-08 | Opens the dialogs |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/subscription-status-pill/index.tsx` | Modify | FR-11, FR-12, AC-39, AC-40 | New pills |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/trial-view/index.tsx` | Modify | FR-06, AC-20 | Notice, hidden action |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/blocked-view/index.tsx` | Modify | FR-06, AC-20 | Notice, hidden action |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/plan-card/index.tsx` | Modify | FR-11, FR-12, AC-39, AC-40 | Period and pending states |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/use-subscription-page.ts` | Modify | FR-03, FR-10–FR-13, AC-11, AC-41 | Views, dialogs, search |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/describe-subscription.ts` | Create | FR-10, FR-11, FR-12, AC-36, AC-39, AC-40 | View-model builders |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/status-banner/index.tsx` | Create | FR-10, FR-11, AC-36, AC-39 | Banner shared by Pending view and return message |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/period-progress/index.tsx` | Create | FR-12, AC-40 | Period progress |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/billing-summary-cards/index.tsx` | Create | FR-11, FR-12, AC-39, AC-40 | Payment and billing-data cards or skeleton |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/index.tsx` | Modify | FR-10–FR-12, AC-36 | Compose views |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/subscription-page.test.tsx` | Modify | FR-11, FR-12, AC-39, AC-40 | Widget test |
| `apps/web/src/ui/billing/widgets/pages/subscription-page/tests/use-subscription-page.test.ts` | Modify | FR-03, FR-10, FR-13, AC-11, AC-41 | Hook test |
| `apps/web/src/ui/shared/widgets/components/anchor/index.tsx` | Modify | FR-03, AC-11 | Search support |
| `apps/web/src/ui/shared/widgets/components/icon/types/icon-name.ts` | Modify | FR-03, FR-06, AC-20 | Three icons |
| `apps/web/src/ui/shared/widgets/components/icon/lucide-icon/icons.ts` | Modify | FR-03, FR-06, AC-20 | Three icons |
| `apps/web/src/ui/shared/hooks/use-navigation.ts` | Modify | FR-05, AC-13 | External navigation |
| `apps/web/src/ui/identity/widgets/pages/legal-document-page/content/terms-of-use.ts` | Modify | FR-16, AC-44 | Wording and version |
| `apps/web/src/ui/identity/widgets/pages/legal-document-page/content/privacy-policy.ts` | Modify | FR-16, AC-44 | Wording and version |
| `apps/web/tests/fixtures/billing-module-fixture.ts` | Modify | FR-01–FR-12, AC-01 | Route mocks |
| `apps/web/tests/billing/pages/subscription.page.test.ts` | Modify | FR-01–FR-15, AC-01–AC-43, AC-49 | Browser coverage |
| `apps/web/tests/billing/layouts/trial-banner.layout.test.ts` | Modify | FR-03, AC-11 | Banner entry point |
| `apps/web/tests/identity/pages/legal-document.page.test.ts` | Modify | FR-16, AC-44 | Versions and wording |

#### Documentation, CI and scripts

| Path | Change | Serves | Purpose |
| --- | --- | --- | --- |
| `documentation/features/billing/scoops-completo-checkout/spec.md` | Create | FR-01, AC-01 | This Contract |
| `documentation/infrastructure.md` | Modify | FR-17, AC-45, AC-46 | Billing provider section (done before this Spec) and trusted proxies (revision 3) |
| `documentation/architecture.md` | Modify | FR-07, AC-22 | §15 authenticity wording (done before this Spec) |
| `documentation/rules/rest-layer-rules.md` | Modify | FR-18, AC-48 | A REST service may wrap a public credential-free read endpoint (revision 3) |
| `documentation/rules/ui-layer-rules.md` | Modify | FR-18, AC-48 | Cross-reference for the second REST client (revision 3) |
| `documentation/rules/provision-layer-rules.md` | Modify | FR-18, AC-48 | Public credential-free browser lookups are REST services (revision 3, review thread `discussion_r4847675961`) |
| `.github/workflows/server-app-ci.yml` | Modify | FR-17, AC-45 | Asaas test values |
| `.github/workflows/server-app-cd.yml` | Modify | FR-17, AC-45 | `ASAAS_API_URL` per environment; `RUNTIME_SETTINGS` home of a non-default proxy list |
| `scripts/validate-deploy-env.mjs` | Modify | FR-17, AC-45 | Refuse wrong Asaas values by name |
| `scripts/tests/validate-deploy-env.test.mjs` | Modify | FR-17, AC-45, AC-46 | Script tests, including the trusted-proxy list |

The Doop frames are listed in the Design Contract; they are not repository paths.

### Cross-layer flow and decisions

```text
Web summary → POST /subscriptions/checkout → StartBillingCheckoutUseCase
   tx1: acceptance + open attempt + outbox billing/checkout.started
   Asaas: customer, then Checkout (card) or subscription + first-charge invoice (Pix)
   tx2: Asaas ids + address → 201 { checkoutUrl } → browser opens Asaas in the same tab
Asaas → POST /billing/webhooks/asaas → token guard → envelope schema → ReceiveBillingProviderEventUseCase
   tx: provider event (dedup) + outbox billing/provider-event.received → 200
   → ApplyBillingProviderEventJob → read-back → settlement strategy → (Pix cancel) → tx
billing/checkout.started → ExpireBillingCheckoutJob → sleepUntil(expiresAt) → read-back → strategy → tx → (under analysis: sleep 1h and repeat, at most 24 more times)
Asaas return → /subscription?checkout=… → return message → summary polling every 3 s for 2 min
```

| Decision | Chosen approach | Alternative | Reason and accepted trade-off |
| --- | --- | --- | --- |
| Payment page | Hosted Checkout for card; Pix subscription invoice for Automatic Pix (Q1A) | Hosted Checkout for both | The Checkout's Pix is not recurring; the invoice route gives Automatic Pix. Two adapter paths. |
| Webhook processing | Store, outbox, apply in a job (Q3A) | Apply in the request | Fast 200 and retries; a short delay before activation. |
| What decides | Read-back from Asaas (Q11B) | Trust the event | Resistant to forged or out-of-order events; one Asaas read per event. |
| Attempt record | `billing_checkouts` table with a partial unique index (Q7A, Q13A) | A column on the subscription | Keeps the history of attempts and enforces one open attempt in the database. |
| Asaas call placement | Between two transactions, attempt written first | One transaction around the call | No database lock held during network calls; a crash between them leaves an open attempt the deadline job closes. |
| Event vocabulary | Neutral types in core, Asaas names in the adapter | Asaas names in core | Keeps core provider-independent, as the existing `BillingProvider` port intends. |
| Serialization | Env-scoped Inngest concurrency per shop plus a transactional re-check of `open` | Database locks only | Ordered effects per shop; the re-check makes overlap harmless anyway. |
| Tests against Asaas | Real adapter against a local HTTP stub (Q21A) | Mocked port | Exercises the HTTP mapping that matters most; the Sandbox covers real behaviour in MV-01 and MV-02. |

## 4. Verification Contract

**Before the first feature edit** (the owner's setup, per the repository workflow): the Asaas
Sandbox values in `apps/server/.env`; a Sandbox webhook pointing at a tunnel to the local server,
with the token and the listed events; the tunnel's web domain registered as the Sandbox callback
domain, with `SCOOPS_WEB_APP_URL` set to it. Before merge: `ASAAS_API_KEY` and
`ASAAS_WEBHOOK_TOKEN` exist in the staging Coolify application.

| Acceptance | Checker and permitted boundary | Expected assertion | Evidence target |
| --- | --- | --- | --- |
| AC-01–AC-05 | Vitest: `billing-details-dialog.test.tsx`, `use-billing-details-dialog.test.ts`. Controller: `save-billing-profile.controller.test.ts` (real database). Playwright: `subscription.page.test.ts` with `billingFixture` route mocks | First-entry order, field rules and messages, digits-only storage, 422 on bypassed input, no request on close | evaluation.md |
| AC-06, AC-07 | `save-billing-profile-use-case.test.ts`; `get-billing-profile.controller.test.ts`; `save-billing-profile.controller.test.ts` against `AsaasStubServer`; `checkout-summary-dialog.test.tsx`; Playwright | Prefilled edit variant; Asaas customer update recorded by the stub; profile unchanged on 400 and 503 with the right message | evaluation.md |
| AC-08–AC-11 | `checkout-summary-dialog.test.tsx`, `use-checkout-summary-dialog.test.ts`; `trial-banner.test.tsx`; Playwright `subscription.page.test.ts` and `trial-banner.layout.test.ts` with a fixed clock | Summary rows and conditional trial row, radio keyboard behaviour and Pix note, blocked submit with focus, banner entry and search cleanup | evaluation.md |
| AC-12–AC-19 | `start-billing-checkout-use-case.test.ts` (mocked ports); `start-billing-checkout.controller.test.ts` (real database, real adapter, `AsaasStubServer`) | Acceptance row and IP, stub requests per method, attempt rows, outbox event, the 409 message of each cause including the concurrent request, 400/503 paths, reuse, switch, no API key in bodies, one telemetry record per Asaas call | evaluation.md |
| AC-20, AC-21 | `get-subscription-summary-use-case.test.ts`; `get-current-subscription.controller.test.ts`; Playwright `subscription.page.test.ts` | Latest attempt in the summary; notice copy and actions; hidden `Assinar agora` | evaluation.md |
| AC-22–AC-26 | `receive-billing-provider-event-use-case.test.ts`; `receive-asaas-webhook.controller.test.ts` (real database) | 401, 422 and 200 paths; stored columns without personal data; one row per Asaas event id; outbox only for resolved shops; a non-UUID reference stored unresolved; no stub request | evaluation.md |
| AC-27–AC-34 | `apply-billing-provider-event-use-case.test.ts`; `apply-billing-provider-event-job.test.ts` (Inngest fixture, real database, `AsaasStubServer`) | Every row of the settlement table; Pix deletion on decline; activation and reactivation events; no-op cases; retry after a 503 read-back applies once; a 400 read-back ends the run without a retry; access restricted before and full after reactivation (the HTTP 200 is MV-02) | evaluation.md |
| AC-35 | `expire-billing-checkout-use-case.test.ts`; `expire-billing-checkout-job.test.ts` with an `expiresAt` a few seconds ahead | `sleepUntil` then each deadline outcome, including the Asaas cancellation requests, a 404 read-back expiring the attempt and a 400 read-back ending the run without a retry; an under-analysis read-back leaves the attempt open and the shop pending (the hourly re-reads and the final expiry are proven by the use-case test, because a run that sleeps an hour cannot finish in a job test) | evaluation.md |
| AC-36–AC-38 | `use-checkout-return-message.test.ts` with fake timers; `checkout-return-message.test.tsx`; Playwright `subscription.page.test.ts` | Message selection, focus, role, 3 s polling stopping at 2 minutes, history replace, invalid values ignored | evaluation.md |
| AC-39–AC-41 | `subscription-page.test.tsx`, `use-subscription-page.test.ts`; `get-billing-access-use-case.test.ts` (existing pending cases); Playwright | Pending variants, Active card and Pix variants, absent excluded actions, access refresh without reload | evaluation.md |
| AC-42 | The four new controller tests; `apply-billing-provider-event-job.test.ts` | Operator 403, anonymous 401, cross-shop isolation | evaluation.md |
| AC-43 | Playwright at 320 px, 390 px and 1440 × 700; MV-03; MV-04 | No horizontal overflow, sheet layout, pinned dialog header and footer, focus trap, `Esc`, focus return, visible focus | evaluation.md |
| AC-44 | `legal-document.page.test.ts`; `start-billing-checkout-use-case.test.ts` | Version lines and wording; recorded versions equal the constant | evaluation.md |
| AC-45 | `scripts/tests/validate-deploy-env.test.mjs` through `pnpm test:scripts` | Missing or mode-mismatched `ASAAS_API_URL` and a short token present by mistake refused by name; valid files without secrets pass; a valid mixed `SCOOPS_SERVER_TRUSTED_PROXIES` list passes and an absent one passes through the default; `not-an-ip`, `10.0.0.0/33`, `loopback,,` and an empty value are refused by the variable's name (AC-46) | evaluation.md |
| AC-46 | `start-billing-checkout.controller.test.ts` (acceptance row IP for the three `X-Forwarded-For` shapes); `scripts/tests/validate-deploy-env.test.mjs` through `pnpm test:scripts` (valid, default and refused lists, run through the real schema); MV-05 and MV-06 | `203.0.113.7` recorded for the first shape (two trusted proxies), the last untrusted address recorded otherwise and a loopback form of the socket address (the form varies by platform) when no header is sent; a bad or empty list refused by name; for a public socket peer, `X-Forwarded-For` ignored, proven on staging only because every controller-test peer is loopback | evaluation.md |
| AC-47 | MV-06 | Startup fails naming each missing or short secret | evaluation.md |
| AC-48 | `use-billing-address-section.test.ts` (fill, no overwrite, once per CEP, focus rule, unknown, failure, late answer); `billing-details-dialog.test.tsx` (the dialog still formats while typing with the service mocked) | Autocomplete never overwrites, never blocks and never shows an error | evaluation.md |
| AC-49 | `subscription.page.test.ts` (restore the page with `pageshow` `persisted` after the redirect) | The dialog's actions and `Esc` work again | evaluation.md |

**Mutation checks:**
- Run `pnpm --filter @scoops/core test:mutation --files src/billing/use-cases/get-billing-profile-use-case.ts src/billing/use-cases/save-billing-profile-use-case.ts src/billing/use-cases/start-billing-checkout-use-case.ts src/billing/use-cases/receive-billing-provider-event-use-case.ts src/billing/use-cases/apply-billing-provider-event-use-case.ts src/billing/use-cases/expire-billing-checkout-use-case.ts src/billing/use-cases/get-subscription-summary-use-case.ts`.
- **Pass conditions:** no surviving mutant on the status gate, the open-attempt reuse and
  switch branches, the 60-minute expiry, the event-resolution order, the duplicate check, or any
  row of the settlement table as reached through the apply and expire use cases. Billing
  thresholds stay suspended in CI (Q24A), so every other surviving mutant is either killed or
  recorded as equivalent, with a reason, in an `FND-*` entry.

**Commands:**

| Command | Purpose and prerequisites |
| --- | --- |
| `pnpm --filter @scoops/core test` | Core unit tests |
| `pnpm --filter @scoops/core test:mutation --files …` | Targeted mutation run above |
| `pnpm --filter @scoops/validation check:lint` and `check:types` | Validation package |
| `pnpm --filter server db:migration:generate --name billing_checkout` | Generates `0033_billing_checkout` |
| `pnpm --filter server exec vitest run --project controllers src/billing` | Billing controller tests; needs the test PostgreSQL from Tooling |
| `pnpm --filter server exec vitest run --project jobs src/billing` | Billing job tests with the Inngest fixture |
| `pnpm --filter web test -- src/ui/billing` | Changed Vitest widget and hook tests |
| `pnpm --filter web exec playwright test tests/billing tests/identity/pages/legal-document.page.test.ts` | Changed Playwright suites only; the full suite runs in CI |
| `pnpm test:scripts` | Deploy-environment script tests |
| `pnpm check:changed` | Types, lint and complexity for changed files |
| `pnpm check:architecture`, `pnpm check:test-integrity`, `pnpm check:spec-implementation -- documentation/features/billing/scoops-completo-checkout/spec.md` | Boundaries, test ownership and Path map parity |

### MV-01 — Card from a trial shop in the Asaas Sandbox

- **Acceptance:** AC-01–AC-03, AC-08, AC-12, AC-13, AC-27, AC-36, AC-40; the alphanumeric CNPJ
  and card read-back assumptions.
- **Prerequisites:** the setup above; `pnpm --filter server db:seed`; server, web, Inngest dev
  server and both tunnels running; sign in as `manager.seed@scoops.com` / `12345678`.
- **Viewport and frame:** 1440 × 900 against the Checkout summary, Billing details and Active
  desktop frames.

1. On `/subscription`, activate `Assinar agora`, choose `Pessoa jurídica` and enter an
   alphanumeric CNPJ that passes its check digits, with the rest of the data valid.
2. In the summary, keep `Cartão de crédito`, accept and activate `Ir para pagamento`. If Asaas
   refuses the alphanumeric CNPJ, record the 400 and its message, switch to a numeric CNPJ and
   continue.
3. On the Asaas page, pay with a Sandbox test card from Asaas's documentation.
4. Watch the return: `Processing payment`, then `Payment confirmed` and the Active view.
5. Query `billing_checkouts`, `billing_subscriptions`, `billing_provider_events` and the outbox.
6. Reseed, start a new card checkout and leave the Asaas page through its cancel link.

**Expected proof:** activation within 60 s of the Asaas confirmation; the attempt `paid`; period
and card snapshot stored; provider events hold identifiers only; the adapter's card read-back
path recorded in `evaluation.md`; the alphanumeric CNPJ result recorded; `Checkout cancelled`
shown after the cancel link.
**Capture:** screenshots under `apps/web/.playwright-cli/screenshots/` compared with the frames.
**Cleanup:** cancel the Sandbox subscription in the Asaas dashboard and reseed.

### MV-02 — Automatic Pix from a blocked shop

- **Acceptance:** AC-14, AC-18, AC-20, AC-28, AC-32, AC-40, AC-41; the Pix automatic-return
  assumption.
- **Prerequisites:** as MV-01; sign in as `manager.blocked@scoops.com` / `12345678`.

1. Start a card checkout and return without paying; check the open-attempt notice.
2. Activate `Pagar com Pix Automático`, accept and go to payment; check in the Asaas dashboard
   that the card Checkout was cancelled.
3. Pay the Pix charge with the Sandbox's payment confirmation.
4. Note whether Asaas sends the browser back to `/subscription?checkout=success` on its own.
5. Open `/products`.

**Expected proof:** the shop is `active` within 60 s of the confirmation and `/products` opens
without a reload; the payment card shows "Pix Automático – Autorização pendente" with the hint;
the automatic-return result is recorded (its absence only loses the redirect).
**Capture:** screenshots of the notice, the Pix invoice return and the Active view.
**Cleanup:** delete the Sandbox subscription and reseed.

### MV-03 — Desktop visual and keyboard pass

- **Acceptance:** AC-08–AC-10, AC-20, AC-36–AC-40, AC-43.
- **Prerequisites:** the web app with the Playwright `billingFixture` states, or the states
  reached in MV-01 and MV-02.
- **Viewport and frame:** 1440 × 900 and 1440 × 700 against every desktop frame in the Design
  Contract.

1. Open each state and dialog and compare it with its frame.
2. Walk each with Tab, Shift+Tab, the arrow keys in the radio groups and `Esc`.

**Expected proof:** inventory and copy match the frames and the Spec-defined variants; visible
focus everywhere; dialog body scrolls at 700 px with header and footer visible; focus returns to
the opener.
**Capture:** one screenshot per frame.
**Cleanup:** none.

### MV-04 — 320 px and 390 px

- **Acceptance:** AC-43.
- **Viewport and frame:** 320 × 800 and 390 × 844 against every mobile frame.

1. Repeat MV-03's states at both widths.

**Expected proof:** no horizontal scroll; bottom sheets with pinned header and footer; full-width
48 px actions in the sheets, the notice and the return messages; the legal links reachable with
a tap area at least 35 px high that never covers the other link.
**Capture:** one screenshot per state and width.
**Cleanup:** none.

### MV-05 — Staging check after merge

- **Acceptance:** AC-46 and the launch conditions.
- **Prerequisites:** the merge deployed to staging; the Sandbox webhook pointed at
  `https://server-staging.scoops.com.br/billing/webhooks/asaas`; `web-staging.scoops.com.br`
  registered as the callback domain.

1. Run MV-01 steps 1–2 on staging with a fresh shop, so a card attempt is open, and compare the recorded acceptance IP with the browser's public IP.
2. While that attempt is still open, send `POST /subscriptions/checkout` with the same method directly to `server-staging.scoops.com.br`, copying the session cookie from the browser, with `Origin`, `termsAccepted: true` and a forged `X-Forwarded-For: 198.51.100.9, 192.0.2.50`. The open attempt's address comes back and a new acceptance row is recorded. Compare its IP with the public IP.
3. Run MV-01 steps 3–4: pay in the Sandbox and return.

**Expected proof:** the webhook reaches staging and activates the shop; the return addresses
work; the recorded IP equals the public IP with the default trusted proxies, both for a request through
the web app and for a direct call to the server's own domain with a forged `X-Forwarded-For`, sent with the Manager's session cookie and `Origin` to `POST /subscriptions/checkout`; the newest acceptance row's IP is compared each time. If it does not,
`SCOOPS_SERVER_TRUSTED_PROXIES` is corrected in `server-app-cd.yml`'s `RUNTIME_SETTINGS` before the release PR.
**Capture:** screenshots and the database row (IP only).
**Cleanup:** cancel the Sandbox subscription.

### MV-06 — Startup refusal of Asaas secrets and a bad proxy list

- **Acceptance:** AC-47 and the bad-list refusal of AC-46.
- **Prerequisites:** the local server stopped and `apps/server/.env` backed up.

1. Remove `ASAAS_API_KEY` and run `pnpm --filter server dev`.
2. Restore it, remove `ASAAS_WEBHOOK_TOKEN` and start again.
3. Restore it with a 31-character value and start again.
4. Restore it, set `SCOOPS_SERVER_TRUSTED_PROXIES=not-an-ip` and start again.

**Expected proof:** each start stops before the server listens, with an environment error that
names the variable and prints no value (the bad list may be printed, as it is not a secret).
**Capture:** the error line of each start.
**Cleanup:** restore `apps/server/.env` from the backup.

## 5. Documentation alignment and revision history

| Authority | Applies to | Alignment |
| --- | --- | --- |
| `documentation/prds/billing.md` PRQ-02–PRQ-05, PRQ-16, PRQ-17; Journeys B, C and M | Product behavior | Confirmed. Coverage and boundaries are in section 1; partial coverage does not weaken the PRD. |
| `documentation/architecture.md` §15 | Webhook authenticity | Updated before this Spec (approved with the shared understanding): "authenticity verification (a provider signature, or a shared token compared in constant time)". Outbox, Inngest jobs and idempotency are otherwise confirmed. §16's provider-call signal is met by `recordProviderCall`. |
| `documentation/infrastructure.md` | Asaas configuration, webhooks, callback domains, trust proxy, encryption | Updated before this Spec with the `Billing provider` section; the trust-proxy paragraph was updated again in revision 3 for Q29B. |
| `documentation/rules/core-package-rules.md`, `use-case-testing-rules.md` | Entities, structures, strategy, ports, use cases and their tests | Confirmed |
| `documentation/rules/validation-package-rules.md` | Input, response, webhook, event, search and environment schemas | Confirmed; the Asaas event mapping stays in the adapter because schemas must not encode business meaning. |
| `documentation/rules/rest-layer-rules.md`, `controllers-testing-rules.md` | Routes, guard, response DTOs, `.rest`, controller tests against the stub, the ViaCEP REST service | Confirmed; revision 3 adds one sentence to the REST-layer Rule that a service may wrap a public credential-free read endpoint through a second `RestClient`; the stub is the project-approved test service for Asaas (Q21A). |
| `documentation/rules/database-layer-rules.md` | Models, migration, repositories, seeder | Confirmed; `BillingDatabaseModule` binds and exports every Billing token its consumers inject, and the seeder clears through `removeAll()`. |
| `documentation/rules/messaging-layer-rules.md`, `jobs-testing-rules.md` | Apply and expiry jobs | Confirmed; deterministic `AppError`s become `NonRetriableError` in both new jobs, and AC-34 proves the terminal outcome. |
| `documentation/rules/provision-layer-rules.md` | Asaas adapter, no dedicated adapter test, `EnvProvider`, ViaCEP lookup | Confirmed; revision 3 adds a paragraph (approved by the user when they decided to keep the lookup a REST service) saying a public, credential-free, read-only browser lookup is a REST service, so the ViaCEP lookup in `rest/services` complies. |
| `documentation/rules/server-app-layer-rules.md` | `App` trust-proxy configuration | Confirmed; the setting is read from the validated environment through `EnvProvider` |
| `documentation/rules/ui-layer-rules.md`, `web-app-routing-rules.md`, `widget-testing-rules.md` | Dialogs, views, route search, Playwright, composition of the second REST client | Confirmed; revision 3 adds a cross-reference in the UI-layer Rule |
| `documentation/rules/code-conventions-rules.md` | All source; controllers stay comment-free | Confirmed |
| `documentation/rules/doop-rules.md`, `documentation/design.md` | Frames and tokens | Confirmed. Frames drawn and changed through `/design` (Q15A); the Design Reviewer closed with no P0 or P1 finding after two rounds. `design.md`'s `$primary` hex differs from the canvas (adjacent, not changed). |
| `test-integrity.config.mjs`, `.dependency-cruiser.mjs` | Test ownership and boundaries | Confirmed; no new exception is expected. |

| Revision | Date | Material change and reason |
| --- | --- | --- |
| 1 | 2026-12-07 | Initial Contract from issue #85 and decisions Q1A–Q28C, with the Spec Reviewer's corrections: Billing token bindings and `removeAll`, deploy-check versus startup refusal (AC-45, AC-47), one message per 409 cause, non-UUID references, `NonRetriableError` in the new jobs, the checkout mapper, the factory binding and fixture order, one concurrency constant, provider-call telemetry and the `CHECKOUT_NOTICE` location; then the re-review notes: secrets present by mistake, 404 and 400 read-backs in the expiry job, bounded telemetry values; the webhook route moved to `POST /billing/webhooks/asaas` at the user's request, before implementation |
| 2 | 2026-12-08 | Material, requested by the user after seeing Billing Details in the app: CEP address lookup, excluded by Q24A, joins the Spec as FR-18 and AC-48. Decisions: ViaCEP (Q-A), called from the browser without credentials (Q-B), silent fallback that never overwrites typed values (Q-C). Adds the postal-code lookup service, mapper, schema and context entry, and extends the address-section hook; no server, database or Asaas change. Plan task T15 added; Evaluation reopened for AC-48 only, other evidence is unaffected. |
| 3 | 2026-12-08 | Material, from review of PR 89 (resolve-pr-feedback), decided by the user: Q14A's fixed 2-hop trust proxy becomes Q29B, a validated `SCOOPS_SERVER_TRUSTED_PROXIES` list, because a hop count cannot be right for both paths into the server and let a direct caller forge the stored acceptance IP (AC-46 rewritten; `main.ts` and the environment schema join the Path map). The user also decided the ViaCEP lookup stays a REST service, so `provision-layer-rules.md` gains a paragraph for public credential-free browser lookups instead of the adapter moving. In-Contract wording added with the review corrections: activating an Automatic Pix attempt reads the authorization (FR-08, AC-32), the checkout dialog is usable after coming back with the browser's Back button (FR-05, AC-49), and the Privacy Policy names ViaCEP (FR-16). Other review findings are implementation corrections without Contract change. |
| 3 (correction) | 2026-12-08 | Non-material, from the Implementation Review of revision 3: the Automatic Pix authorization read is shared by the apply and deadline use cases through two pure strategies (two Path map rows), `SaveBillingProfileUseCase` stores the Asaas customer id when it changes, and the technical contracts of the expiry job, `storeSession` failure, `saveCustomer` and the Pix `createCheckout` describe the review corrections. No behavior beyond FR-08, FR-09 and AC-35 as amended. |
| 1 (correction) | 2026-12-08 | Non-material, found in MV-01 and MV-02 against the Asaas Sandbox: the hosted Checkout leaves `externalReference` empty and Asaas ignores a `checkoutSession` filter, so the card read-back reads the subscription list and matches `checkoutSession` exactly; Asaas refuses the Pix invoice `callback` for an account with no registered website, so the adapter keeps the invoice URL and only the redirect is lost, as the Contract already says. The Contract's behavior is unchanged; the revision stays 1. |
| 1 (correction) | 2026-12-08 | Non-material, FND-26 decided by the user (bounded re-sleep): a payment still under risk analysis at the deadline no longer leaves the shop in `initial-payment-pending` with no timer. The deadline job re-reads the payment every hour for up to 24 more hours, and a payment still under analysis at the final check expires like an unpaid one and restores the shop; FR-09, AC-35 and the Technical Contract (use-case signature, job steps and flow) say so. No path changes. |
| 1 (correction) | 2026-12-08 | Non-material, requested by the user after seeing Billing details in the app: the Checkout summary and Billing details dialogs are 640 px wide on desktop instead of the frames' 520 px, so the form rows breathe. They share one layout component (`billing-dialog-layout`), so both widen together; mobile bottom sheets are unchanged. Frame heights (836 to 946 px) no longer match; the Doop frames were not edited. |
| 1 (correction) | 2026-12-08 | Non-material, from the Implementation and Visual Reviews of revision 2: FR-18 and AC-48 now also replace values an earlier lookup wrote when the CEP is corrected (typed values stay protected) and state that focus moves to `Número` only when the lookup filled something; the Postal code lookup paragraph no longer claims that no telemetry can carry the CEP (Sentry Replay can record the URL); the exclusion row for the CEP lookup is reworded; the dialogs use `max-w-[min(640px,calc(100%-2rem))]` so the 640 to 671 px viewports keep a gutter. |
| 1 (correction) | 2026-12-08 | Non-material, found in MV-03 and MV-04 and decided by the user (option A): the two inline legal links of the summary sit on adjacent text lines about 21 px apart on a phone, so a 44 px tap area for each is geometrically impossible and the first implementation made a tap on "Termos de Uso" open the Privacy Policy at 320 px. Each link now keeps the largest tap area that never overlaps the other: at least 35 px high on mobile. The Design Contract row and the MV-04 expected proof say so; no other behavior changes. |
| 1 (correction) | 2026-12-07 | Non-material: the legal wording approved in Q27A is recorded in the web Legal paragraph, because the Builder of T13 found only a reference to it. No Contract change; the revision stays 1. |
| 1 (correction) | 2026-12-07 | Non-material, found by `pnpm check:test-integrity` after T12: `billing-input-masks.test.ts` is removed from the Path map, because web `ui/**/utils` is an unlisted source boundary that owns no direct tests. The masks are proven through the Billing Details dialog and field hook tests. |
| 1 (correction) | 2026-12-07 | Non-material, from the Implementation Review: `packages/validation/src/billing/http-url-schema.ts` joins the Path map (the Asaas checkout URL accepts only `http:` and `https:`), the webhook envelope accepts `null` for its four objects and `dateCreated`, a deterministic Asaas 4xx on cancelling a hosted Checkout counts as already closed, and a method switch that finds the old attempt `paid` answers the processing conflict instead of overwriting it. No other behavior changes. |
| 1 (correction) | 2026-12-07 | Non-material, found while implementing T11: four view-model and nested-widget files join the Path map (`describe-subscription.ts`, `status-banner`, `period-progress`, `billing-summary-cards`). No behavior changes. |
| 1 (correction) | 2026-12-07 | Non-material, found while implementing T10: the dialogs split into nested widgets, hooks, masks and shared layout files (32 paths added to the Path map) to meet the complexity gate and the nested-widget Rule. No behavior changes. |
| 1 (correction) | 2026-12-07 | Verification only, found while reviewing T7: the job fixture imports no MRP module, so AC-28's `GET /products` answer cannot be called from the job test. The job test asserts the access level through the real `GetBillingAccessUseCase` (the evaluation `BillingAccessGuard` runs), and MV-02 proves the HTTP 200. No behavior changes. |
| 1 (correction) | 2026-12-07 | Non-material: the server controller and job commands use `pnpm --filter server exec vitest run --project <project> src/billing`, because pnpm forwards a literal `--` that stops the path filter from applying. |
| 1 (correction) | 2026-12-07 | Non-material, found while reviewing T5: the webhook envelope accepts objects for nested `subscription` and `customer`, because Asaas's `checkout.subscription` is an object and a 422 would pause its webhook queue. |
| 1 (correction) | 2026-12-07 | Non-material, found while implementing T10: the dialogs split into nested widgets, hooks, masks and shared layout files (34 paths added to the Path map) to meet the complexity gate and the nested-widget Rule. No behavior changes. |
| 1 (correction) | 2026-12-07 | Non-material, found while implementing T9: the web external navigation is `useExternalNavigation` in `use-navigation.ts` instead of a new member of `useNavigation`, and `ensure-billing-response.ts` joins the Path map. No behavior changes. |
| 1 (correction) | 2026-12-07 | Non-material: the changed-Playwright command uses `pnpm --filter web exec playwright test <files>` as `tooling.md` documents, because `test:integration -- <files>` runs the complete suite. |
