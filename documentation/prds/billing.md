# Billing Product Requirements Document

## 1. Executive Summary

Billing gives Managers of independent ice cream and açaí shops a transparent,
self-service way to try, subscribe to and manage Scoops. It owns the
establishment's commercial lifecycle, integrates recurring charges with Asaas,
issues tax documents, and applies commercial blocking or reactivation from the
confirmed subscription state.

Billing covers only what an establishment pays to use Scoops: the monthly plan
fee, the prorated difference of a plan upgrade and the invoice overage of
`Scoops Fiscal`. Payments made by an establishment's customers, POS payment
methods, cash operations, sales reconciliation and the issuance of tax documents
for customer orders remain outside this module; the Tax module owns that issuance, and
Billing only sells, enables and meters it through the `Scoops Fiscal` plan.

### Confirmed commercial offer

| | `Scoops Completo` | `Scoops Fiscal` |
|---|---|---|
| **Price** | R$99.90 per month, taxes included | R$199.90 per month, taxes included |
| **Scope** | All Scoops features | All `Scoops Completo` features plus NFC-e issuance for the establishment's own sales, counter and remote |
| **Invoice quota** | Not applicable | 1,000 issued invoices per billing cycle |
| **Beyond the quota** | Not applicable | R$0.10 per additional issued invoice, charged after the cycle closes |

- **Frequency:** exclusively monthly.
- **Limits:** unlimited users, products, orders and movements in both plans.
- **Additional fees:** no implementation, membership, cancellation, user or
  payment-method fees; the `Scoops Fiscal` invoice overage is the only
  usage-based charge.
- **Trial:** 14 days free with all `Scoops Completo` features, without advance
  payment; invoicing requires a paid `Scoops Fiscal` subscription.
- **Availability:** `Scoops Fiscal` is sold only after Tax invoicing is
  available; until then it is shown as `Coming soon` with an early-access
  request (PRQ-21).
- **Payment methods:** credit card and Pix Automatic.
- **Provider:** Asaas.

---

## 2. Problem and Opportunity

Without an authoritative subscription capability, Scoops cannot reliably
determine whether an establishment may use operational modules. Managers also
lack a clear way to subscribe, update payment details, review charges, obtain
tax documents, cancel or recover access after a payment failure.

The opportunity is to convert establishments that try Scoops into paying
subscribers through a predictable, self-service offer: a trial without a
payment method, an unlimited monthly plan, recurring card or Automatic Pix
payments, a seven-day recovery period after payment failure, and reactivation
without immediate loss of operational data.

Establishments that must issue NFC-e for their own sales also need tax
invoicing, which carries a per-invoice provider cost. A second plan,
`Scoops Fiscal`, lets those establishments add invoicing without raising the
price for establishments that do not need it, while the invoice quota and
overage keep the plan sustainable at any sales volume.

The Brazilian market combines limited free versions, temporary trials,
feature-tiered plans and assisted contracting. Scoops is differentiated by a
simple subscription to a vertical product rather than the breadth and pricing
complexity of a general-purpose ERP.

### Market evidence and positioning

| Solution | Audience | Value proposition | Features | Public price | Limitations |
|---|---|---|---|---|---|
| [Consumer](https://www.consumer.com.br/) | Restaurants, bars, snack bars, coffee shops and ice cream shops | Restaurant operations with a free entry point | POS, orders, stock, tables, reports, tax, delivery and integrations | The official page reports a free version up to 200 orders/month; the [official store](https://loja.consumer.com.br/) reports the Essential plan at R$59.90/month | Free access ends based on order volume; modules and features vary between plans |
| [Kyte](https://www.kyte.com.br/planos) | Small merchants and sales teams | Simple management by phone and computer | POS, inventory, catalog, orders, reports, users and plan-dependent AI | The official page reports a free plan and paid plans at R$49.90, R$69.90 and R$99.90 per month | Users, platforms and features vary by tier |
| [Saipos](https://saipos.com/sistema/sorveteria) | Ice cream shops and food establishments | Centralized operations, inventory, finance, tax and delivery | POS, scales, stock, recipes, reports, tax and integrations | The official ice-cream-shop page reports plans starting at R$219.90/month and a seven-day free trial | Demo-driven contracting and a broader operating scope than Scoops' initial scope |
| [Bling](https://www.bling.com.br/planos-e-precos) | Micro, small and medium multichannel companies | ERP integrating sales, inventory, tax, finance and logistics | ERP, POS, invoices, integrations, finance, reports and tiered limits | The [official communication](https://ajuda.bling.com.br/hc/pt-br/articles/30224184866583-Altera%C3%A7%C3%A3o-nos-planos-e-pre%C3%A7os-do-Bling-em-abril-de-2025) reports monthly plans starting at R$55 and an initial free trial | Plans vary by features, users, storage and imported orders |
| Spreadsheets, reminders and manual billing | Small operations and software under validation | Low initial technical effort | Manual recording of due dates, payments and access | Variable | No reliable renewal, automatic reconciliation, auditing or consistent blocking |

The [Asaas Checkout documentation](https://docs.asaas.com/docs/checkout-asaas)
reports hosted checkout, cards, Pix, subscriptions, callbacks, webhooks and a
Sandbox. Asaas also documents a dedicated
[AutoPix API](https://docs.asaas.com/reference/criar-uma-autorizacao-pix-automatico).
[AbacatePay](https://www.abacatepay.com/para/saas) reports card and Pix
subscriptions, public fees and webhooks, with an expanded API v2 subscription
cycle in its [April and May 2026 changelog](https://docs.abacatepay.com/pages/changelog).
No unequivocal public documentation of Automatic Pix was identified for Appmax
in the sources consulted.

Source-based inference: the R$99.90 `Scoops Completo` price matches the top of
Kyte's published range and stays below Saipos' entry price in the comparison
above, while vertical specialization in production, stock and sale of ice cream
and açaí supports its value. An unlimited plan also reduces comparison effort
and avoids incentives to share accounts or interrupt operations because of user
or volume limits. At R$199.90, `Scoops Fiscal` stays below the R$219.90 starting
price that Saipos publishes for ice cream shops, the competitor in the
comparison whose features include tax issuance.

---

## 3. Target Audience

### Primary audience

Managers of independent ice cream and açaí shops who need to experiment,
contract and maintain the organization's access to Scoops without depending on customer service
commercial.

### Secondary audiences

- Financial or accounting managers who receive receipts and NFS-e in one
  billing email, without necessarily having access to Scoops.
- Individual or legal entity subscribers responsible for payment.
- Scoops administrative team, which monitors charges and exceptions for
  Asaas dashboard and technical alerts.

### Non-audience

- Ice cream shop operators, who cannot view prices, subscriptions,
  charges or tax data.
- Chains that need to hire several ice cream shops under a single contract.
- Customers requiring an annual plan, negotiated price, add-ons, or
  consumption-based billing other than the `Scoops Fiscal` invoice overage.
- Customers looking to process payments for POS sales in Billing.

### Context of use

- Start of the test after activating the ice cream shop and the first Manager.
- Subscription during or after the test.
- Monthly renewal by card or Automatic Pix.
- Update tax data or payment method.
- Recovery of declined card, insufficient balance, revoked authorization or
  chargeback.
- Consultation of charges, receipts and NFS-e.
- Cancellation, withdrawal from cancellation, refund or reactivation.
- Upgrade to `Scoops Fiscal` when the establishment must issue invoices, or
  downgrade to `Scoops Completo` when it no longer needs them.
- Monitoring the cycle's invoice usage and expected overage.
- Future operational retention and disposal after the retention period; no
  customer-facing deletion action is available in the current product.

### Pains and needs

- Know the total cost before subscribing, including any invoice overage before
  it is charged.
- Test all features without registering a card.
- Avoid immediate interruption due to a temporary charging failure.
- Regularize your subscription without losing registrations or histories.
- Obtain financial and tax documents in one place.
- Cancel without commercial contact or artificial obstacles.
- Know when access will be blocked and what future retention lifecycle applies.
- Preserve the authorship of changes made by different Managers.

### Jobs to Be Done

- When I create my ice cream shop, I want to test all the features without informing
  a payment method, to evaluate Scoops without the risk of collection.
- When I see value during trial, I want to subscribe immediately, so
  turn the ice cream shop into a paying customer.
- When a charge fails, I want to know the reason and regularize the payment,
  to avoid interruption of operation.
- When my card or account changes, I want to change the payment method, to
  maintain automatic renewals.
- When I need to provide accounts, I want to consult receipts and NFS-e, to
  organize accounting.
- When I decide to leave, I want to cancel the renewal without losing the period already
  paid, to close the contract in a predictable manner.
- When I change my mind after a blockage, I want to pay and recover all
  data, to resume operation without re-registration.
- When my ice cream shop must issue NFC-e for its sales, I want to upgrade to a
  plan that includes invoicing without waiting for the next renewal, so that I
  can document sales inside Scoops right away.
- When my sales grow during a cycle, I want to see how many invoices I have used
  and what overage to expect, so that the next charge does not surprise me.

---

## 4. Objectives and Success Metrics

- Convert establishments that start the trial into paying subscribers through
  a transparent, self-service subscription flow.
- Maintain predictable access through successful renewals, payment recovery,
  cancellation, blocking and reactivation.
- Give Managers reliable access to charge history, receipts and NFS-e without
  requiring the Asaas dashboard.
- Offer tax invoicing as a sustainable paid plan whose revenue covers its
  per-invoice cost at any sales volume.
- Keep commercial actions auditable while protecting financial and personal
  data.

Success is measured by:

- the percentage of establishments that start a trial and become paying
  subscribers within 30 days after the trial ends, with an initial hypothesis
  of at least 20% until sufficient history exists;
- conversion during trial and median time to subscribe;
- monthly recurring revenue and voluntary and involuntary churn;
- renewal-failure rate and recovery rate during the seven-day tolerance period;
- reactivation rate and use of card compared with Automatic Pix;
- share of paying establishments on `Scoops Fiscal`, and upgrade and downgrade
  rates between plans;
- share of `Scoops Fiscal` establishments exceeding the invoice quota, and
  invoice-overage revenue;
- reconciliation of financial metrics with confirmed charges rather than only
  interface events.

---

## 5. Requirements

### PRQ-01 — Commercial Plan and Offer

**Outcome:** Establishments can subscribe to one of two transparent monthly
plans with uniform prices: `Scoops Completo` with the complete product scope, or
`Scoops Fiscal` with the same scope plus invoicing for the establishment's own
sales.

**Actors:** Manager

**Consumes:** Identity — Manager profile and functional permissions; Tax —
availability of invoice issuance for the establishment's sales

**Provides:** Authoritative commercial offer, plan prices, invoice quota and
overage price to PRQ-02, PRQ-03, PRQ-04, PRQ-17, PRQ-19, PRQ-20 and PRQ-21

#### Capabilities

- **Plans:** the offer must contain exactly two plans, `Scoops Completo` and
  `Scoops Fiscal`.
- **`Scoops Completo` price:** the monthly fee must be R$99.90, taxes included.
- **`Scoops Fiscal` price:** the monthly fee must be R$199.90, taxes included.
- **Frequency:** the charge must be monthly and there must be no contracting
  annual at MVP.
- **`Scoops Completo` scope:** the plan must release all Scoops modules and
  functionalities except invoice issuance for the establishment's sales.
- **`Scoops Fiscal` scope:** the plan must release everything in
  `Scoops Completo` plus NFC-e issuance for the establishment's own sales,
  counter and remote, as defined by Tax.
- **Invoice quota:** `Scoops Fiscal` must include 1,000 issued invoices per
  billing cycle, counted and charged as defined in PRQ-20.
- **Overage price:** each issued invoice beyond the quota must cost R$0.10.
- **Commercial limits:** users, products, orders and movements must not
  have commercial limits in either plan.
- **Uniform price:** CPF and CNPJ must pay the same amount for the same plan.
- **Fees:** there should be no additional fees for implementation, membership,
  cancellation, user or payment method; the `Scoops Fiscal` invoice overage is
  the only usage-based charge.
- **Availability:** until Tax invoice issuance is available, `Scoops Fiscal`
  must be shown as `Coming soon` with its planned price, quota and overage, must
  not be sold or upgraded to, and offers only the early-access request of
  PRQ-21; `Scoops Completo` remains the only plan that can be purchased.
- **Adjustment:** a new price must be communicated at least 30 days after
  in advance and only applied to a renewal after that period.
- **Dependency:** functional permissions of each module continue to be
  determined by Identity profiles.

#### Experience

- **Interface:** display each offered plan with its name, monthly price,
  included features, invoice quota and overage price when applicable, and the
  absence of other fees, in one side-by-side comparison of at most two plans.
- **Feedback:** any adjustment must show current value, new value and date of
  validity.
- **Coming soon:** while `Scoops Fiscal` is unavailable, present it with a
  `Coming soon` label and `Request early access`, never with `Subscribe` or any
  checkout action.
- **Action blocked:** does not present annual selection, add-ons or customization of
  limits.
- **Responsiveness:** the offer must remain readable from 320 px.
- **Accessibility:** price, frequency and conditions must be exposed as
  text, not just by position or color.

---

### PRQ-02 — Free Trial

**Outcome:** A newly activated establishment can experience all
`Scoops Completo` features for 14 days without providing a payment method.

**Actors:** Manager, System

**Consumes:** Identity — activation of the establishment and first Manager;
PRQ-01 — commercial offer

**Provides:** Authoritative trial eligibility, period and status to PRQ-05,
PRQ-12 and PRQ-18

#### Capabilities

- **Start:** the test must begin when the confirmation jointly activates the
  ice cream shop and its first Manager.
- **Duration:** the test must last 14 calendar days.
- **Access:** all modules, features and limits of `Scoops Completo` must
  be available.
- **No invoicing:** invoice issuance must not be available during the trial;
  it requires a paid `Scoops Fiscal` subscription.
- **No payment:** card and Pix should not be required to start the test.
- **Eligibility:** each ice cream shop and first Manager email must receive
  just a test.
- **Normalized email:** differences between upper and lower case letters should not be
  generate new eligibility.
- **Recreation:** deleting and recreating an account with the same email should not grant
  new test.
- **Subscription during trial:** payment confirmed during the test must close
  immediately the remaining days and start a monthly cycle.
- **Initial failure:** pending or rejected subscription attempt must not
  end the test while it is still valid.
- **Dependency:** the hash or identifier required to prevent retrial
  must be preserved without retaining the deleted account for operational use.

#### Experience

- **Interface:** indicate `In trial` status and end date on the
  Subscription.
- **Feedback:** show persistent banner only to Managers for the last seven
  days, with days remaining and `Subscribe Now` action.
- **Empty state:** not applicable during trial.
- **Action blocked:** Operators must not view the banner or the
  Subscription.
- **Responsiveness:** the banner must not cover navigation or operational actions.
- **Accessibility:** the deadline must have a textual date and not depend solely on
  countdown icon.

---

### PRQ-03 — Holder, Billing Data and Acceptance

**Outcome:** The subscription identifies its holder, has valid billing data and
preserves explicit acceptance of the commercial and privacy conditions.

**Actors:** Manager

**Consumes:** Identity — authenticated Manager; PRQ-01 — commercial offer

**Provides:** Authoritative billing profile and acceptance evidence to PRQ-04
and PRQ-11

#### Capabilities

- **Types of holder:** accept natural person with CPF and legal entity with
  CNPJ.
- **Mandatory data:** name or company name, CPF or CNPJ, email address
  billing, telephone number and full address.
- **Financial email:** may be different from Managers' emails and should not be
  create access to Scoops.
- **Validation:** CPF or CNPJ, email, telephone and address must follow the
  formats accepted by Asaas and tax issuance.
- **Synchronization:** Scoops must save a synchronized copy of the data
  required for display, reconciliation and NFS-e.
- **Change:** any Manager can update the data; changes must be valid
  only for future charges and invoices.
- **Tax history:** documents already issued must not be rewritten by a
  registration change.
- **Accept:** before checkout, the Manager must accept the Terms of Use and the
  Privacy Policy with price, recurrence, cancellation and retention.
- **Evidence:** record version of documents, user, date, time and IP address
  accept.

#### Experience

- **Interface:** group holder data and address in a section
  billing, visually distinguishing CPF from CNPJ.
- **Feedback:** validate fields before redirection and preserve data not
  sensitive when there is an error.
- **Empty state:** while there is no contract, inform that the data will be
  requested at checkout.
- **Action blocked:** prevent subscription without valid data and explicit acceptance.
- **Responsiveness:** forms must use an appropriate keyboard and not require
  horizontal scrolling.
- **Accessibility:** fields must have labels, instructions, association of
  errors and visible focus.

---

### PRQ-04 — Checkout and Payment Methods

**Outcome:** A Manager can choose an offered plan and purchase it securely by
credit card or Automatic Pix through an Asaas-hosted checkout.

**Actors:** Manager, System, Asaas

**Consumes:** PRQ-01 — commercial offer; PRQ-03 — billing profile and acceptance

**Provides:** Authoritative payment, payment-method, subscribed-plan and
provider-reference facts to PRQ-05, PRQ-06, PRQ-07, PRQ-09, PRQ-10, PRQ-11,
PRQ-13 and PRQ-19

#### Capabilities

- **Plan selection:** the Manager must choose one offered plan before checkout;
  when only `Scoops Completo` is offered, it is the plan purchased.
- **Provider:** Asaas must be the sole provider of the MVP.
- **Checkout:** Scoops must create a hosted session and redirect the
  manager to complete the payment.
- **Card:** renewal must automatically charge the tokenized card for
  Asaas.
- **Pix:** the recurrence must use Automatic Pix with unique authorization from the
  payer; Monthly manual Pix does not meet the confirmed rule. The exception is a
  subscription whose authorization was cancelled, revoked at the bank or expired
  (PRQ-07, PRQ-08).
- **First charge:** contracting during the test must immediately charge the
  monthly price of the selected plan: R$99.90 for `Scoops Completo` or R$199.90
  for `Scoops Fiscal`.
- **Activation:** only received and validated financial confirmation should activate
  the plan; the return URL is not proof of payment.
- **Security:** Scoops must not receive or store complete numbers,
  security code or banking credentials.
- **Reference:** checkout, customer, subscription and billing on Asaas must use
  references correlatable to the ice cream shop.
- **Dependency:** Automatic Pix must be approved in the Asaas account before
  launch.

#### Experience

- **Interface:** present the selected plan, its price and conditions in a final
  summary with action `Go to payment`; the Asaas collects sensitive data.
- **Feedback:** after return, show `Payment confirmed`, `Processing
  payment`, `Payment declined`, `Checkout cancelled` or `Checkout expired`.
- **Empty state:** without checkout initiated, display the offered plans, the
  available payment forms and the full price of each plan.
- **Action blocked:** prevent duplicate sessions while there is already an attempt
  valid in processing.
- **Responsiveness:** the checkout return must preserve the context on mobile
  and computer.
- **Accessibility:** return messages must be focused and announced
  by assistive technology.

---

### PRQ-05 — Subscription and Access Control States

**Outcome:** Every establishment has an auditable commercial-access state that
is enforced consistently across Billing-controlled protected routes and actions.

**Actors:** Manager, Operator, System

**Consumes:** PRQ-02 — trial state; PRQ-04 — confirmed financial facts; PRQ-06
— renewal and tolerance state; PRQ-08 — cancellation state; PRQ-09 — refund
and chargeback state; PRQ-13 — retention and disposal state; PRQ-19 — current
plan

**Provides:** Authoritative commercial-access state and current-plan
entitlement to Identity, the MRP, PDV and Tax operational modules, and to PRQ-17,
PRQ-19 and PRQ-21

#### Capabilities

| Status | Meaning | Operational access |
|---|---|---|
| `In trial` | 14-day trial current | Full |
| `Pending initial payment` | Checkout completed without final confirmation | Full if the test is still valid; blocked otherwise |
| `Active` | Paid period confirmed | Full |
| `In tolerance` | Renewal or invoice-overage charge failed, or chargeback occurred, no more than seven days ago | Full |
| `Scheduled cancellation` | Renewal cancelled, paid period still valid | Full until the end date |
| `Blocked` | Trial ended, no trial was available because the establishment or the first Manager's email already used one, tolerance expired, canceled period ended, or refund was issued | Subscription and My Account; Dashboard and other operational modules blocked |
| `Scheduled disposal` | Block achieved 90-day retention and an operational disposal job is scheduled | Subscription and My Account until operational completion; Dashboard and other operational modules blocked |
| `Disposed` | Operational data removed by the future operational lifecycle | None |

- **Source of financial truth:** events and queries authenticated to Asaas
  determine payments; Scoops determines access from the state
  reconciled.
- **Authorization:** Billing-controlled protected routes and operations must validate subscription
  state server-side, without depending only on the interface. Analytics Dashboard requests are
  Billing-controlled: they authorize an active Manager and active, matching establishment, and a
  blocked or pending subscription rejects them with HTTP 402 like any other operational module.
- **Scope blocked:** a blocked ice cream shop can access Subscription, My Account and Sign Out.
  The Dashboard is an operational module and is blocked like every other one. The current product
  exposes no customer-facing deletion danger zone.
- **Preservation:** blocking should not change or delete operational data.
- **Application time:** the new state must affect access within 60 seconds
  upon receipt of a valid webhook.
- **Sessions:** changing to blocked should remove access to blocked operational modules, including
  from sessions already open, including the Dashboard.
- **Reactivation:** payment confirmed during the 90 days must restore
  automatically full access without changing data.
- **Invoicing entitlement:** Tax invoice issuance must be available only while
  the current plan is `Scoops Fiscal` and operational access is full.
- **Pending tax obligations:** when a `Scoops Fiscal` subscription becomes
  blocked or leaves `Scoops Fiscal`, new invoices must stop, but invoices already
  issued in offline contingency must still be transmitted, and Managers must
  still be able to view and cancel issued invoices within the legal deadlines.

#### Experience

- **Interface:** the Subscription screen must display status, current plan,
  period, next action and relevant dates.
- **Feedback:** during the 60 seconds, show `Processing payment` and
  allow updating the query without duplicating charges.
- **Empty state:** if there is no subscription after trial, present the offer and
  subscription action.
- **Action blocked:** when trying to open a blocked operational module, explain the reason and
  direct Managers to Subscription; the Dashboard is explained the same way, and Operators receive
  guidance to look for a Manager.
- **Responsiveness:** the lock must keep egress and recovery accessible in
  small screens.
- **Accessibility:** state, cause and solution must be textual and not depend
  just in color.

---

### PRQ-06 — Renewal, Billing Failure and Tolerance

**Outcome:** The subscription renews monthly and gives the establishment seven
days to recover a failed charge before operational access is blocked.

**Actors:** Manager, System, Asaas

**Consumes:** PRQ-04 — recurring payment and payment method; PRQ-05 —
commercial-access state; PRQ-20 — invoice-overage charges

**Provides:** Authoritative renewal, failure and tolerance facts to PRQ-05,
PRQ-07, PRQ-12 and PRQ-18

#### Capabilities

- **Renewal:** the starting date of the first confirmed payment must define the
  monthly cycle according to Asaas calendar rules.
- **Success:** a paid renewal should extend the active period and generate new
  charge history.
- **Failure:** card declined, insufficient balance, invalid Pix authorization or
  Unpaid charges must begin `In Tolerance`.
- **Overage failure:** an unpaid invoice-overage charge must follow the same
  tolerance, recovery and blocking rules as a failed renewal.
- **Deadline:** tolerance must last seven calendar days from the date of failure.
- **Access:** all modules remain available during the tolerance.
- **Retries:** the system must use the retries supported by Asaas and
  allow safe manual action for payment recovery.
- **Discharge:** confirmed payment ends the tolerance and restores `Active`.
- **Expiration:** without payment, the status must change to `Blocked` at the end of the
  deadline.
- **Idempotence:** repeated events cannot extend period, duplicate
  charge or switch states incorrectly.

#### Experience

- **Interface:** display alert with presentable reason, remaining time and actions
  `Pay now` and `Change payment method`.
- **Feedback:** confirm each attempt without asserting success before the webhook.
- **Empty state:** not applicable to tolerance.
- **Action blocked:** if the provider is unavailable, keep last state and
  inform that the payment recovery is temporarily unavailable.
- **Responsiveness:** alerts must prioritize deadline and action on small screens.
- **Accessibility:** the alert must be announced and focus on the action
  main without blocking operational navigation.

---

### PRQ-07 — Change of Payment Method

**Outcome:** Any Manager can switch securely between card and Automatic Pix
without exposing sensitive financial data.

**Actors:** Manager, System, Asaas

**Consumes:** PRQ-04 — current payment method and provider references; PRQ-06 —
renewal and tolerance state

**Provides:** Authoritative current payment-method facts to PRQ-06 and PRQ-10

#### Capabilities

- **Authorization:** only Managers can initiate the change.
- **Modes:** allow card to card, card to Pix Automatic, Pix
  for card and new Pix authorization.
- **Regular subscription:** the new payment method must be valid for the next renewal.
- **Default:** during tolerance or blocking, the new payment method must
  try to pay off the outstanding monthly payment.
- **Confirmation:** do not replace the active mode before confirming the
  Asaas.
- **Revocation:** canceling a Pix authorization at the bank must be reflected in the
  next sync.
- **Card displayed:** store and display flag only, last four digits
  and validity when provided by the provider.
- **Failure:** a rejected change must preserve the previous payment method when
  it is still valid.

#### Experience

- **Interface:** show current masked payment method and action `Change payment
  method`, with secure redirection to Asaas.
- **Feedback:** differentiate pending, completed, refused, canceled authorization
  and expired.
- **Empty status:** without active payment method, guide subscription or payment recovery.
- **Action blocked:** prevent parallel changes while there is an attempt
  pending.
- **Responsiveness:** cards and actions must stack without truncating information
  essential.
- **Accessibility:** the masked payment method must have an accessible and
  Never rely solely on the flag icon.

---

### PRQ-08 — Cancellation and Resumption of Renewal

**Outcome:** Any Manager can cancel the next renewal without losing the paid
period and can resume renewal before that period ends.

**Actors:** Manager, System, Asaas

**Consumes:** PRQ-04 — provider subscription; PRQ-05 — current
commercial-access state

**Provides:** Authoritative scheduled-cancellation state to PRQ-05, PRQ-12,
PRQ-13 and PRQ-18

#### Capabilities

- **Authorization:** any Manager can cancel; Operators do not see the
  action.
- **Effect:** cancellation must prevent future charges and maintain access until
  the end of the current cycle.
- **Proportional refund:** should not exist in common cancellation.
- **Confirmation:** require a single confirmation with consequences and end date.
- **Reason:** can be optionally collected and should never prevent the action.
- **Resumption:** `Keep subscription` before the end date must remove the
  scheduled cancellation without immediate charge.
- **Automatic Pix:** cancelling the renewal also ends the payer's Automatic Pix
  authorization, and resuming does not restore it. The confirmation must say so before
  the Manager confirms. After resuming, monthly charges arrive by email as regular Pix
  to be paid each month, and the subscription page must show the authorization as cancelled.
- **Expiration:** at the end of the canceled cycle, change to `Blocked` and start
  90 day retention.
- **Exclusion of the ice cream shop:** a customer-facing manual deletion action
  is not available in the current product. Any future operational deletion
  lifecycle must cancel the subscription before removing operational data.
- **Asaas failure:** does not show cancellation as completed until confirmed
  from the provider.

#### Experience

- **Interface:** keep subscription cancellation distinct from any future
  operational retention or deletion lifecycle; the current product has no
  customer-facing deletion danger zone.
- **Feedback:** after canceling, show end date and `Keep subscription` action.
- **Empty state:** do not show cancellation when there is no active subscription.
- **Action blocked:** Provider failure must maintain previous state and offer
  new attempt.
- **Responsiveness:** confirmation and consequences must remain legible in
  320px.
- **Accessibility:** focus must remain within the confirmation and return to
  original action when canceling the dialogue.

---

### PRQ-09 — Refund and Chargeback

**Outcome:** A Manager can request the eligible first-payment refund, and the
establishment receives predictable access treatment for refunds and chargebacks.

**Actors:** Manager, System, Asaas

**Consumes:** PRQ-04 — confirmed charge; PRQ-05 — commercial-access state;
PRQ-11 — issued NFS-e

**Provides:** Authoritative refund and chargeback facts to PRQ-05, PRQ-10,
PRQ-11, PRQ-12, PRQ-13 and PRQ-18

#### Capabilities

- **Eligibility:** only the first monthly payment can receive a refund
  in full for withdrawal within seven days after payment.
- **Channel:** any Manager must be able to request a refund through the payment screen
  Subscription.
- **Processing:** refund must use the means and rules supported by the
  Asaas.
- **Access:** confirmation of refund must immediately block modules
  operational and initiate 90-day retention.
- **New test:** resubscribing after reimbursement should not grant a new test.
- **`Scoops Fiscal`:** the first `Scoops Fiscal` monthly payment follows the
  same full refund rule; invoices issued before the refund remain valid tax
  documents and are not charged.
- **Renewals:** do not have a proportional refund, except for undue charges or
  legal obligation.
- **Undue charging:** must follow the applicable legal and operational treatment,
  without being limited by the first monthly payment rule.
- **Chargeback:** a confirmed dispute must initiate seven days of grace
  for new payment.
- **Regularization:** payment on time maintains or restores `Active`.
- **Failure:** without payment recovery, the chargeback should result in `Blocked`.
- **Tax:** refund must trigger cancellation or adjustment of NFS-e according to
  applicable tax rule.

#### Experience

- **Interface:** during eligibility, display `Cancel and request
  refund`, with value, deadline and immediate effect on access.
- **Feedback:** differentiate request sent, refund processing,
  confirmed and rejected.
- **Empty state:** after seven days, remove the repentance action and keep the
  common cancellation.
- **Action blocked:** prevent duplicate orders while there is a refund in
  processing.
- **Responsiveness:** consequences must appear before final confirmation.
- **Accessibility:** the severity of the blockage should not be communicated only by
  color.

---

### PRQ-10 — Charges, Receipts and History

**Outcome:** Managers can consult the establishment's complete financial
history, receipts and tax-document links without accessing the provider panel.

**Actors:** Manager, System

**Consumes:** PRQ-04 — charge facts; PRQ-07 — payment-method facts; PRQ-09 —
refund and chargeback facts; PRQ-11 — NFS-e facts; PRQ-19 — upgrade-difference
charges; PRQ-20 — invoice-overage charges

#### Capabilities

- **Fields:** each charge must preserve billing period, charge type (monthly
  fee, upgrade difference or invoice overage), plan, due date, payment, value,
  payment method, status, internal identifier and Asaas identifier.
- **Overage detail:** an invoice-overage charge must show the cycle, invoices
  issued, included quota, invoices charged and unit price.
- **Status:** support at least pending, paid, failed, past due, refunded and
  contested.
- **Proof:** provide receipt or proof provided by Asaas
  when existing.
- **NFS-e:** link the corresponding invoice to the charge paid.
- **Immutability:** completed records should not be overwritten by states
  futures; changes must produce auditable events or transitions.
- **Order:** display charges from most recent to oldest.
- **Access:** any Manager can consult; Operators cannot access.
- **Masking:** never show full card or bank details.

#### Experience

- **Interface:** use table on desktop and lines or compact cards on cell phone,
  with expandable detail.
- **Feedback:** indicate loading, query failure and recent update.
- **Empty state:** before the first charge, explain that the history will be
  displayed after subscribing.
- **Action blocked:** unavailable receipt or invoice must show the reason and
  state, not a broken link.
- **Responsiveness:** preserve value, date and status as information
  priorities.
- **Accessibility:** headers, lines and actions must maintain table semantics or
  accessible list and names.

---

### PRQ-11 — Issuance and Delivery of NFS-e

**Outcome:** Every paid charge, whether a monthly fee, an upgrade difference or
an invoice overage, produces an NFS-e with the applicable billing and
jurisdictional tax data.

**Actors:** System

**Consumes:** PRQ-03 — billing profile; PRQ-04 — confirmed payment; PRQ-09 —
refund facts; PRQ-19 — confirmed upgrade-difference payment; PRQ-20 —
confirmed invoice-overage payment

**Provides:** Authoritative NFS-e facts and documents to PRQ-09, PRQ-10, PRQ-12
and PRQ-14

#### Capabilities

- **Trigger:** issue only after payment confirmation.
- **Owner:** use the billing data in force at the time of billing.
- **Delivery:** send to billing email and make available in history.
- **Failure:** a fiscal unavailability should not block or suspend a
  paid subscription.
- **Pending status:** log failure, automatically retry and alert
  administrative operation of Scoops.
- **Idempotence:** a charge cannot generate duplicate invoices due to repetition of
  event.
- **Correction:** new registration data is only valid for future invoices;
  Retroactive corrections follow an exceptional process and fiscal rule.
- **Refund:** cancel or adjust the invoice as permitted by the authority
  municipal.
- **Dependency:** municipality, certificate, service code, rate and regime
  Scoops tax must be configured and approved outside the Scoops interface.
  customer.

#### Experience

- **Interface:** display number, billing period, status and action `Download NFS-e`.
- **Feedback:** use states `Issuing`, `Emitted`, `Temporary failure`,
  `Cancelled` or equivalent.
- **Empty state:** unpaid charge should not suggest that a invoice already exists.
- **Action blocked:** if failed, replace download with explanation and inform
  that access remains active.
- **Responsiveness:** number and action can stack, without losing association with the
  billing.
- **Accessibility:** invoice links must include competency or number in the name
  accessible.

---

### PRQ-12 — Billing Notifications

**Outcome:** Managers and the financial contact receive timely notice of
billing events that require knowledge or action.

**Actors:** System

**Consumes:** Communication — transactional email and in-product notification
delivery; PRQ-02 — trial milestones; PRQ-06 — failure and tolerance milestones;
PRQ-08 — cancellation state; PRQ-09 — refund and chargeback state; PRQ-11 —
NFS-e state; PRQ-13 — retention and disposal milestones; PRQ-19 — plan-change
state; PRQ-20 — invoice-quota milestones and overage charges

#### Capabilities

- **Channels:** use email and notice within the product; SMS and WhatsApp do not belong
  to MVP.
- **Managers:** end of test, billing failure, blocking, cancellation,
  reactivation, readjustment and deletion must be sent to all active Managers.
- **Financial email:** receipts, NFS-e and billing communications must be
  sent to the billing address.
- **End of test:** notify 7, 3 and 1 day in advance.
- **Default:** notify immediately and on days 3 and 6 of tolerance.
- **Blocking:** notify when it occurs.
- **Plan change:** notify all active Managers when an upgrade is confirmed, a
  downgrade is scheduled and a scheduled downgrade takes effect.
- **Invoice quota:** notify all active Managers, in the product and by email,
  when a `Scoops Fiscal` cycle reaches 80% and 100% of its quota, once per
  milestone per cycle.
- **Automatic exclusion:** notify 30, 7 and 1 day in advance.
- **Adjustment:** notify at least 30 days before it comes into effect.
- **Duplicate messages:** the same occurrence and milestone should not generate messages
  repeated by duplicate webhooks.
- **Audit:** record sending attempt and result.

#### Experience

- **Interface:** warnings within the product must show cause, deadline and action
  recommended.
- **Feedback:** email links must open the correct context after authentication.
- **Empty state:** absence of alerts does not require a notification center in the
  MVP.
- **Action blocked:** invalid recipient must generate operational alert without
  expose data to other clients.
- **Responsiveness:** banners must allow reading and closing without covering
  essential content.
- **Accessibility:** critical alerts must use icon, text and semantics
  appropriate, not just color.

---

### PRQ-13 — Retention, Reactivation and Future Operational Disposal

**Outcome:** A blocked establishment's operational data remains recoverable for
90 days and can later be disposed of only through an authorized operational
lifecycle, never through a customer-facing Identity action.

**Actors:** Manager, System, Asaas

**Consumes:** PRQ-04 — confirmed reactivation payment; PRQ-05 — blocked access
state; PRQ-08 — ended cancellation period; PRQ-09 — confirmed refund

**Provides:** Authoritative retention, reactivation and disposal facts to
PRQ-05, PRQ-12 and PRQ-14

#### Capabilities

- **Start:** test expired, tolerance expired, end of period canceled or
  Confirmed refunds must initiate 90-day retention.
- **Preservation:** users, products, inventory, orders, configurations and
  History must not be changed during retention.
- **Reactivation:** confirmed payment must cancel the scheduled operational
  disposal and restore full access.
- **Exclusion:** after 90 days, cancel any remaining recurrence in the
  Asaas before removing operational data.
- **Provider failure:** if the cancellation is not confirmed, maintain the
  blocked ice cream shop, preserve the data, alert the operation and repeat the action.
- **No free access:** Asaas failure cannot reactivate operational modules.
- **Backups:** Disposed data can only persist in encrypted backups
  for up to 30 days.
- **Restore:** restoring a backup must reapply previously recorded operational
  disposals to return the environment to operation.
- **Customer action:** Identity does not expose a customer-facing deletion
  action. Any future operational disposal remains conditional on successful
  subscription cancellation and the applicable retention policy.
- **Export:** there must be no operational export during the blockade in
  MVP, except the Tax pending obligations (Tax PRQ-08): Managers can still
  download NFC-e XML files and their monthly archives.
- **Tax XML before disposal:** before a scheduled operational disposal, the
  Manager must be warned to download the monthly NFC-e XML archives, which then
  move to the segregated tax archive of PRQ-14.

#### Experience

- **Interface:** when this future lifecycle is implemented, display the
  scheduled operational-disposal date and reactivation action during the 90
  days; this Spec does not add that UI.
- **Feedback:** payment must remove the count only after confirmation.
- **Empty state:** not applicable while data is retained.
- **Action blocked:** if the provider prevents operational disposal, do not
  offer operational access and do not state that data has been removed.
- **Responsiveness:** deadline, consequences and contracting must be visible in
  cell phone.
- **Accessibility:** count must include the exact date and not depend solely on
  a visual indicator.

---

### PRQ-14 — Tax Archive and Privacy

**Outcome:** Future operational disposal removes eligible operational data
while preserving only the segregated tax minimum required by legal obligation.

**Actors:** System, authorized Scoops accounting or legal staff

**Consumes:** PRQ-11 — NFS-e and fiscal facts; Tax PRQ-09 — NFC-e XML files;
PRQ-13 — completed operational
disposal

**Provides:** Authoritative segregated tax archive

#### Capabilities

- **Term:** maintain minimum tax records for five years after issuance or
  according to the higher legal period that may be applicable.
- **Content:** NFS-e and its identifiers, holder and CPF/CNPJ, value,
  billing period, dates, billing and transaction identifiers, payment method and
  cancellation, refund or chargeback records; and the establishment's NFC-e XML
  files and cancellation XML from Tax PRQ-09, with the buyer data they hold.
- **Exclusions:** products, inventory, orders, team users, passwords, sessions
  and operational audits do not belong in the fiscal archive.
- **Segregation:** the file must remain separate from the operational bank and not
  can reactivate the ice cream shop.
- **Purpose:** use only for tax, accounting, legal and
  defense of rights; commercial or marketing use is prohibited.
- **Access:** limit to authorized Scoops accounting or legal operation and
  register queries. That staff delivers an establishment's NFC-e XML files on
  request of the establishment or its accountant, after verifying the request
  through the support channel.
- **Disposal:** delete safely at the end of the applicable period, unless new
  legal obligation or documented dispute.
- **Dependency:** the Identity product does not expose manual deletion, and any
  future operational-disposal contract must preserve this fiscal exception.

#### Experience

- **Interface:** before any future operational disposal, inform that minimum tax
  records will be preserved for the legal period and remain unavailable in the
  product.
- **Feedback:** the conclusion must distinguish operational data deleted from
  retained tax records.
- **Empty state:** not applicable.
- **Action blocked:** no excluded user can access the tax file via
  Scoops.
- **Responsiveness:** the legal explanation must remain legible on screens
  small.
- **Accessibility:** any future legal-retention notice must use direct language
  and be announced before an operational disposal state change.

---

### PRQ-15 — Permissions and Audit

**Outcome:** Billing respects Identity's fixed profiles and preserves the
authorship and history of administrative and autonomous commercial actions.

**Actors:** Manager, System

**Consumes:** Identity — authenticated establishment, Manager and Operator
profiles; authoritative actions and state transitions from PRQ-02 through
PRQ-13, PRQ-19, PRQ-20 and PRQ-21

**Provides:** Authoritative Billing audit history

#### Capabilities

- **Managers:** any Manager can view, hire, change data and
  payment, change plan, cancel, resume, refund and reactivate.
- **Operators:** cannot view the `Subscription` navigation, prices,
  charges, documents or actions.
- **Audit:** register subscription, acceptance, registration change, change of
  payment, upgrade, scheduled and cancelled downgrade, cancellation, resumption,
  reactivation, refund request and `Scoops Fiscal` early-access request.
- **Details:** preserve action, responsible, moment, previous state, new
  status and relevant technical identifiers.
- **Automatic events:** also record renewal, failure, blocking, deletion
  scheduled, downgrade taking effect, invoice-overage charge and reconciliation
  as system actions.
- **Sensitive data:** logs and audits cannot contain complete card, code
  security, credentials or banking details.
- **Isolation:** all query and mutation must be limited to the ice cream shop in the
  authenticated user.

#### Experience

- **Interface:** relevant events must appear in the administrative audit
  existing with actor `System` or Manager name.
- **Feedback:** Manager's actions must confirm results and inform when
  still waiting for the provider.
- **Empty state:** show the subscription or test start event as
  first registration.
- **Action blocked:** Operators should not see links or financial status.
- **Responsiveness:** the timeline must prioritize action, person responsible and date.
- **Accessibility:** events must have understandable textual descriptions,
  not just status codes.

---

### PRQ-16 — Integration, Reliability and Security

**Outcome:** Billing tolerates repeated Asaas events, delays and unavailability
without duplicate effects, duplicate charges or unjustified blocking.

**Actors:** System, Asaas

**Consumes:** Asaas — authenticated checkout, subscription, charge, webhook and
reconciliation capabilities

#### Capabilities

- **Webhooks:** validate authenticity, origin and structure before processing.
- **Idempotence:** use event and operation identifiers to prevent
  duplicate effects.
- **Processing:** respond quickly to the provider and execute changes
  internally in an asynchronous and observable way.
- **Reconciliation:** periodically consult pending subscriptions and charges
  to recover lost or deviating events.
- **Unavailability:** preserve the last confirmed state; an ice cream shop
  active cannot be blocked just because Asaas is unavailable.
- **Pending operations:** checkout, change, cancellation or refund without
  confirmation must remain pending, never assumed to be completed.
- **Alerts:** persistent failures, discrepancies, pending tax issuance and
  prevented deletion should alert Scoops operation.
- **Secrets:** Asaas credentials must remain outside the client, with
  rotation and minimal access.
- **Environments:** use separate accounts and keys for Sandbox and production.
- **Data:** encrypt billing data in transit and at rest.
- **Backoffice:** do not build an internal financial panel; use the dashboard
  Asaas and correlated technical logs.

#### Experience

- **Interface:** pending states must inform that confirmation may take
  a few moments and allow a new consultation.
- **Feedback:** technical errors must have a secure message, identifier
  possible support and action.
- **Empty state:** unavailability should not delete information already
  synchronized.
- **Action blocked:** prevent repeating operation while a request
  idempotent is in progress.
- **Responsiveness:** contingency states must work in all
  supported devices.
- **Accessibility:** asynchronous updates must be announced without moving the
  focus unexpectedly.

---

### PRQ-17 — Navigation, Responsiveness and Accessibility

**Outcome:** Managers can use offer, status, payment, billing, history and
cancellation capabilities through one coherent, responsive and accessible
Subscription experience.

**Actors:** Manager, Operator

**Consumes:** Identity — profile and navigation permissions; PRQ-01 —
commercial offer; PRQ-05 — commercial-access state; PRQ-07 — payment-method
state; PRQ-08 — cancellation actions; PRQ-09 — refund actions; PRQ-10 —
financial history; PRQ-11 — NFS-e state; PRQ-19 — plan-change actions and
state; PRQ-20 — invoice usage and estimated overage; PRQ-21 — early-access
request state

#### Capabilities

- **Navigation:** `Signature` must remain in the administrative footer of the
  sidebar and be available only to Managers.
- **Sections:** present summary of the plan, current status, next charge, form
  payment details, billing data, plan change, invoice usage for
  `Scoops Fiscal`, history and cancellation as per the state; while
  `Scoops Fiscal` is unavailable, the `Coming soon` card with its early-access
  request state (PRQ-21).
- **Contextual actions:** only display actions valid for the current state.
- **Block:** Subscription and My Account must remain accessible when other modules are blocked.
- **Accessibility:** comply with WCAG 2.2 level AA.
- **Responsiveness:** all flows must work from 320 px.
- **Internationalization:** currency and dates must use Brazilian format; rules
  financial calendar follow the provider.

#### Experience

- **Interface:** follow the Scoops design system, with protagonist numbers,
  neutral surfaces, purple in primary actions and semantic colors for states.
- **Feedback:** offer loading status, success, error, processing,
  void and blocking in each async section.
- **Empty state:** guide the next action without showing tables or cards
  empty without explanation.
- **Blocked action:** explain reason, consequence and correction; don't use buttons
  disabled without supporting text.
- **Responsiveness:** tables must adapt to lists or cards; actions
  Primaries remain visible without horizontal scrolling.
- **Accessibility:** guarantee keyboard, visible focus, labels, announced errors,
  AA contrast and states that do not depend solely on color.

---

### PRQ-18 — Metrics and Instrumentation

**Outcome:** Scoops can evaluate trial conversion, subscription revenue,
payment recovery and retention from privacy-safe, financially reconciled
Billing metrics.

**Actors:** System

**Consumes:** Authoritative lifecycle events from PRQ-02, PRQ-04, PRQ-06,
PRQ-08, PRQ-09, PRQ-13, PRQ-19, PRQ-20 and PRQ-21

#### Capabilities

- **Main metric:** rate of ice cream shops that start the test and become
  payers up to 30 days after its end.
- **Initial target:** minimum conversion of 20%, treated as a hypothesis until it exists
  sufficient historical basis.
- **Minimum events:** test started, warning displayed, checkout started,
  abandoned checkout, payment confirmed, payment failed, subscription
  canceled, undone cancellation, blocking, reactivation, refund, upgrade,
  downgrade scheduled, downgrade effective, quota milestone reached, overage
  charged, `Scoops Fiscal` early access requested and deletion.
- **Secondary metrics:** MRR, conversion during trial, time to subscribe,
  renewal failure, recovery on tolerance, voluntary churn, churn
  involuntary, use of card versus Pix, share of paying establishments on
  `Scoops Fiscal`, upgrade and downgrade rates, share of `Scoops Fiscal`
  establishments exceeding the quota and invoice-overage revenue.
- **Demand validation:** while `Scoops Fiscal` is unavailable, measure the
  share of establishments that request early access, by subscription state and
  by request answers; the success target is set before the request is released.
- **Privacy:** analytical events must not contain full CPF/CNPJ, email,
  card or bank details.
- **Consistency:** financial metrics must reconcile with charges
  confirmed, not just interface events.
- **Non-interference:** instrumentation failures must not prevent or delay subscription,
  payment, focus, reading, or assistive navigation.

---

### PRQ-19 — Plan Change

**Outcome:** Any Manager can upgrade an active subscription to `Scoops Fiscal`
immediately, paying only the prorated difference, or downgrade to
`Scoops Completo` at the end of the paid period, without changing the renewal
date.

**Actors:** Manager, System, Asaas

**Consumes:** PRQ-01 — commercial offer and plan availability; PRQ-04 —
subscribed plan, payment method and provider subscription; PRQ-05 —
commercial-access state

**Provides:** Authoritative current-plan, scheduled-downgrade and
upgrade-difference facts to PRQ-05, PRQ-10, PRQ-11, PRQ-12, PRQ-15, PRQ-17,
PRQ-18 and PRQ-20

#### Capabilities

- **Authorization:** only Managers can change the plan; Operators do not see
  the action.
- **Eligibility:** a plan change is allowed only while the subscription is
  `Active`; during the trial the plan is chosen at checkout, and a subscription
  `In tolerance`, `Scheduled cancellation`, `Blocked` or later must be
  regularized first.
- **Availability:** an upgrade is allowed only while `Scoops Fiscal` is offered
  under PRQ-01.
- **Upgrade effect:** an upgrade must take effect as soon as the
  upgrade-difference payment is confirmed; invoicing becomes available from
  that moment.
- **Upgrade charge:** the upgrade must charge the price difference between the
  plans multiplied by the fraction of the current cycle that remains, as one
  separate charge; the renewal date must not change and the next renewal must
  charge the `Scoops Fiscal` price.
- **Upgrade quota:** the remaining partial cycle must include the invoice quota
  multiplied by the same remaining fraction used for the charge.
- **Upgrade failure:** a pending or rejected upgrade charge must keep
  `Scoops Completo` unchanged and must not start invoicing.
- **Downgrade effect:** a downgrade must be scheduled for the end of the current
  paid period; invoicing and the quota remain available until then, and the
  next renewal must charge the `Scoops Completo` price.
- **No refund or credit:** a downgrade must not refund or credit the remaining
  `Scoops Fiscal` period.
- **Downgrade withdrawal:** before the end of the period, a Manager can cancel
  the scheduled downgrade without any charge.
- **Final overage:** a downgrade or cancellation must not waive the overage of
  the last `Scoops Fiscal` cycle, which is charged under PRQ-20.
- **Pending tax obligations:** leaving `Scoops Fiscal` follows the pending tax
  obligation rule of PRQ-05.
- **Provider confirmation:** a plan change must not be shown as completed before
  Asaas confirms the corresponding subscription or charge change.

#### Experience

- **Interface:** show the current plan, the other offered plan, the price
  difference and, for an upgrade, the prorated amount due today, the prorated
  quota and the next renewal date before confirmation.
- **Feedback:** differentiate upgrade pending, upgrade confirmed, upgrade
  rejected, downgrade scheduled and downgrade cancelled; a scheduled downgrade
  shows its effective date.
- **Empty state:** while `Scoops Fiscal` is unavailable, do not show a plan
  change action.
- **Action blocked:** prevent parallel plan changes while one is pending, and
  explain why a change is unavailable outside `Active`.
- **Responsiveness:** amounts, dates and consequences must remain readable
  from 320 px before confirmation.
- **Accessibility:** the amount due, the quota and the effective date must be
  exposed as text and announced when they change.

---

### PRQ-20 — `Scoops Fiscal` Invoice Quota and Overage

**Outcome:** A `Scoops Fiscal` establishment can follow its cycle's invoice
usage and pays only for invoices beyond the included quota, so invoicing stays
sustainable and predictable at any sales volume.

**Actors:** Manager, System, Asaas

**Consumes:** Tax — authoritative facts of NFC-e issued for the
establishment's sales; PRQ-01 — invoice quota and overage price; PRQ-19 —
current plan and prorated upgrade quota

**Provides:** Authoritative invoice-usage, quota-milestone and
invoice-overage-charge facts to PRQ-06, PRQ-10, PRQ-11, PRQ-12, PRQ-15,
PRQ-17 and PRQ-18

#### Capabilities

- **Counting:** every NFC-e issued for the establishment's sales must
  count once toward the cycle in which it was issued, including invoices later
  cancelled.
- **No decrease:** the usage count must never decrease within a cycle.
- **Cycle:** the quota must follow the subscription's billing cycle; unused
  invoices must not carry over to the next cycle.
- **Overage charge:** after a cycle closes, invoices beyond the quota must be
  charged at R$0.10 each in one separate charge for that cycle; a cycle within
  the quota must not generate a charge.
- **Payment:** the overage charge must use the subscription's current payment
  method; when it cannot be collected automatically, Billing must provide a
  secure payment link.
- **Failure:** an unpaid overage charge must follow the tolerance and blocking
  rules of PRQ-06.
- **Last cycle:** a downgrade, cancellation or block must not waive the overage
  of the last `Scoops Fiscal` cycle.
- **Idempotence:** repeated invoice facts must not be counted twice, and a cycle
  must not generate more than one overage charge.
- **Dependency:** Tax defines which orders receive an NFC-e, reports each one
  once when it is authorized or issued in contingency, and never reports orders
  marked `No invoice`; cancelling an NFC-e does not withdraw its report.

#### Experience

- **Interface:** for `Scoops Fiscal`, the Subscription screen must show the
  cycle's invoices issued, the included quota, the invoices beyond it and the
  estimated overage so far.
- **Feedback:** the estimated overage must state that the final amount is
  charged after the cycle closes.
- **Empty state:** a cycle without issued invoices shows zero usage and the full
  quota available.
- **Action blocked:** when usage facts are temporarily unavailable, show the
  last known usage with its time instead of a misleading value.
- **Responsiveness:** usage, quota and estimated overage must remain visible
  together from 320 px.
- **Accessibility:** usage must be exposed as text, not only as a progress bar,
  and quota milestones must be announced.

---

### PRQ-21 — `Scoops Fiscal` Early-Access Request

**Outcome:** Before invoicing exists, a Manager can tell Scoops that the
establishment wants `Scoops Fiscal`, and Scoops records each request and alerts
its team by email, so demand is validated before Tax is built.

**Actors:** Manager, System

**Consumes:** Identity — Manager profile and establishment; PRQ-01 — commercial
offer and `Scoops Fiscal` availability; PRQ-05 — commercial-access state;
Communication — team alert email delivery

**Provides:** Authoritative early-access requests to PRQ-15, PRQ-17 and PRQ-18,
and the team-alert fact to Communication

#### Capabilities

- **Availability:** the request exists only while `Scoops Fiscal` is shown as
  `Coming soon` under PRQ-01.
- **Where:** plan selection before checkout, during the trial and while
  blocked, and the Subscription page of a paying subscription.
- **Authorization:** only Managers can view or send the request; Operators
  never see it, and the server enforces this.
- **Questions:** the request asks whether the establishment issues NFC-e today
  (`Yes, with another system`, `Yes, by hand`, `Not yet, but I need to` or
  `Not sure`) and its monthly sales range (`Up to 500`, `501–1,000`,
  `1,001–3,000` or `More than 3,000`), both required, and accepts an optional
  WhatsApp phone number for contact and an optional comment.
- **Record:** each request stores the establishment, the Manager, the answers,
  the commercial-access state and the time.
- **One per establishment:** an establishment has at most one open request; a
  second attempt by any Manager shows the existing request with its date and
  sender instead of creating another.
- **No commercial effect:** sending a request never changes the plan, starts a
  charge, reserves a price or grants invoicing. The `Scoops Fiscal` price is
  shown as planned and may change before launch.
- **Team alert:** every new request sends one email to a Scoops team address set
  in configuration, with the establishment name, the Manager's name and email,
  the answers and the commercial-access state. The request is saved only when
  its alert has been initiated (Communication PRQ-08); delivery is then retried
  without losing the request, and a duplicate submission never sends a second
  alert.
- **Privacy:** the phone number is used only to contact the establishment about
  this request; it is never used for marketing or shown to other users.
- **Launch:** when `Scoops Fiscal` becomes available, open requests are kept for
  follow-up and the regular offer replaces the `Coming soon` card.

#### Experience

- **Interface:** the `Scoops Fiscal` card shows a `Coming soon` badge, the
  planned price, the included features, the quota and the overage, and
  `Request early access`.
- **Dialog:** a short form states that it is a request, not a purchase, and
  confirms with `Send request`.
- **Feedback:** success shows `Request sent. We'll contact you soon.`, and the
  card then shows `Request sent on <date>`; a failure keeps the answers for a
  retry.
- **Empty state:** with no request yet, the card offers `Request early access`.
- **Action blocked:** prevent a duplicate submission while one is in progress.
- **Responsiveness:** the card and dialog work from 320 px without horizontal
  scrolling.
- **Accessibility:** fields have labels, errors and the result are announced,
  and `Coming soon` is exposed as text, not only by color.

---

## 6. Product Dependency Graph

An edge from A to B means B consumes a product capability or authoritative
fact provided by A. The graph expresses product dependencies only.

```mermaid
flowchart LR
    Identity[Identity]
    Communication[Communication]
    Asaas[Asaas]
    MRP[MRP]
    PDV[PDV]
    Tax[Tax]
    R1[PRQ-01]
    R2[PRQ-02]
    R3[PRQ-03]
    R4[PRQ-04]
    R5[PRQ-05]
    R6[PRQ-06]
    R7[PRQ-07]
    R8[PRQ-08]
    R9[PRQ-09]
    R10[PRQ-10]
    R11[PRQ-11]
    R12[PRQ-12]
    R13[PRQ-13]
    R14[PRQ-14]
    R15[PRQ-15]
    R16[PRQ-16]
    R17[PRQ-17]
    R18[PRQ-18]
    R19[PRQ-19]
    R20[PRQ-20]

    Identity --> R1
    Identity --> R2
    Identity --> R3
    Identity --> R15
    Identity --> R17
    Communication --> R12
    Asaas --> R16
    R1 --> R2
    R1 --> R3
    R1 --> R4
    R1 --> R17
    R2 --> R5
    R2 --> R12
    R2 --> R15
    R2 --> R18
    R3 --> R4
    R3 --> R11
    R3 --> R15
    R4 --> R5
    R4 --> R6
    R4 --> R7
    R4 --> R8
    R4 --> R9
    R4 --> R10
    R4 --> R11
    R4 --> R13
    R4 --> R15
    R4 --> R18
    R5 --> Identity
    R5 --> MRP
    R5 --> PDV
    R5 --> R6
    R5 --> R8
    R5 --> R9
    R5 --> R13
    R5 --> R15
    R5 --> R17
    R6 --> R5
    R6 --> R7
    R6 --> R12
    R6 --> R15
    R6 --> R18
    R7 --> R6
    R7 --> R10
    R7 --> R15
    R7 --> R17
    R8 --> R5
    R8 --> R12
    R8 --> R13
    R8 --> R15
    R8 --> R17
    R8 --> R18
    R9 --> R5
    R9 --> R10
    R9 --> R11
    R9 --> R12
    R9 --> R13
    R9 --> R15
    R9 --> R17
    R9 --> R18
    R10 --> R15
    R10 --> R17
    R11 --> R9
    R11 --> R10
    R11 --> R12
    R11 --> R14
    R11 --> R15
    R11 --> R17
    R12 --> R15
    R13 --> R5
    R13 --> R12
    R13 --> R14
    R13 --> R15
    R13 --> R18
    Tax --> R1
    Tax --> R14
    Tax --> R20
    R5 --> Tax
    R1 --> R19
    R1 --> R20
    R4 --> R19
    R5 --> R19
    R19 --> R5
    R19 --> R10
    R19 --> R11
    R19 --> R12
    R19 --> R15
    R19 --> R17
    R19 --> R18
    R19 --> R20
    R20 --> R6
    R20 --> R10
    R20 --> R11
    R20 --> R12
    R20 --> R15
    R20 --> R17
    R20 --> R18
    Identity --> R21[PRQ-21]
    R1 --> R21
    R5 --> R21
    Communication --> R21
    R21 --> Communication
    R21 --> R15
    R21 --> R17
    R21 --> R18
```

---

## 7. User Journeys

### Journey A — Start Free Trial

1. The first Manager confirms the account created during onboarding.
2. The system activates the ice cream shop and starts a 14-day trial with all
   `Scoops Completo` features.
3. Billing records the eligibility used for the ice cream shop and email.
4. The Manager accesses all modules without providing a payment method.
5. In the last seven days, the system displays the deadline banner.
6. The journey ends with current trial, subscription, or expiration.

### Journey B — Subscribe during trial

1. The Manager selects `Subscribe Now`.
2. The system presents the offered plans and their conditions: `Scoops Completo`
   at R$99.90/month and `Scoops Fiscal` at R$199.90/month with 1,000 invoices
   per cycle; until Tax invoicing is available, `Scoops Fiscal` is `Coming soon`
   and offers only `Request early access` (Journey Q).
3. The Manager selects a plan, provides billing data and accepts current
   documents.
4. The system creates the Asaas checkout and redirects the Manager.
5. The Manager chooses a card or authorizes Automatic Pix.
6. Asaas processes the first payment:
   - Success: the webhook confirms the payment, ends the test and starts the cycle
     monthly on the date of confirmation.
   - Pending: Scoops keeps the test valid and shows `Processing payment`.
   - Failure or cancellation: the test remains until its original date.
7. The system issues NFS-e and records the charge.

### Journey C — Subscribe after trial expiration

1. The Manager enters Scoops blocked.
2. The system allows Subscription, My Account and Logout; the Dashboard and the other
   operational modules remain blocked and no deletion action is shown to the customer.
3. The Manager selects the plan and completes the checkout.
4. While payment is pending, the block remains.
5. After confirmation, the system reactivates all modules within 60 seconds.
6. All previous data remains intact.

### Journey D — Renew successfully

1. Asaas carries out the monthly billing on the scheduled date.
2. Card or Automatic Pix confirms payment.
3. The webhook reports the charge to Scoops.
4. The system processes the event once, extends the active period and records
   the history.
5. The system issues NFS-e and sends the documents to the financial email.

### Journey E — Recover renewal failure

1. Renewal fails.
2. The system changes the signature to `In Tolerance` for seven days.
3. All Managers receive immediate notice; new warnings occur on the 3rd and
   6.
4. The Manager pays again or changes the payment method:
   - Success: the subscription returns to `Active`.
   - Pending: full access remains until the end of the tolerance period.
   - Failed: the original deadline continues, without being restarted.
5. Without payment after seven days, operational modules are blocked.

### Journey F — Change payment method

1. The Manager opens Subscription and selects `Change payment method`.
2. Scoops starts Asaas secure flow.
3. The Manager registers another card or authorizes Pix Automatic.
4. Asaas confirms the change:
   - Regular subscription: the new payment method is valid on the next renewal.
   - Defaulting: the system attempts to settle the pending charge.
   - Failure: the previous valid mode is preserved.
5. Billing records the change in the audit.

### Journey G — Cancel and undo cancellation

1. The Manager selects `Cancel subscription`.
2. The system shows the final access date, 90-day retention and difference to
   exclusion from the ice cream shop.
3. Manager can enter a reason and confirm once.
4. After confirmation from Asaas, the status changes to `Scheduled cancellation`.
5. Until the end date, the Manager can select `Keep subscription`:
   - Success: the original renewal is restored without immediate billing.
   - No resumption: the period ends, the ice cream shop is blocked and starts
     retention.

### Journey H — Request refund of the first monthly payment

1. During the seven days following the first payment, the Manager selects
   `Cancel and request refund`.
2. The system shows the full value and immediate blocking after confirmation.
3. The Manager confirms.
4. Asaas processes the refund:
   - Success: access is blocked, 90-day retention begins and NFS-e is
     canceled or adjusted.
   - Pending: the status and action are being processed.
   - Failed: Previous access and subscription are preserved.
5. A future hire does not grant a new test.

### Journey I — Handle chargeback

1. Asaas informs you that a paid charge has been disputed and reversed.
2. The system initiates a seven-day grace period and notifies all Managers.
3. The Manager informs a new payment method or pays again.
4. The system validates:
   - Success: returns to `Active`.
   - Failure or lack of action: blocked at the end of the deadline.
5. The history preserves original payment, dispute and payment recovery.

### Journey J — Consult history and NFS-e

1. The Manager opens Subscription.
2. The system displays the most recent charges.
3. The Manager opens a record and consults billing period, value, payment method and
   status.
4. If the receipt and NFS-e are available, you can download them.
5. If the invoice is pending, the system explains the failure without blocking access.

### Journey K — Reactivate on hold

1. The Manager enters an ice cream shop that has been locked for less than 90 days.
2. The system shows the preserved data, the future operational-disposal date and
   the offer, while keeping Subscription and My Account available until operational disposal.
3. The Manager completes a new payment.
4. After confirmation, the system cancels the scheduled operational disposal and reactivates all
   modules in up to 60 seconds.
5. Users, products, inventory, orders and settings reappear unchanged.

### Journey L — Operationally dispose after 90 days

1. The system notifies Managers 30, 7 and 1 day before the operational-disposal date.
2. After completing 90 days, try to cancel any remaining recurrence in the
   Asaas.
3. Asaas responds:
   - Success: the authorized operational lifecycle removes eligible operational and access data.
   - Failure: keeps the ice cream shop blocked, preserves data, alerts the operation and
     try again.
4. Minimum tax records are moved or maintained in the segregated file by
   five years.
5. Operational backups age and expire within 30 days.

### Journey M — Asaas unavailability

1. A query or financial operation fails due to external unavailability.
2. Scoops preserves the last committed state of the subscription.
3. An active ice cream shop remains active; a blocked one remains blocked.
4. The requested action remains pending or fails safely without assuming
   success.
5. The system reconciles the state when the provider comes back and applies the transition to
   up to 60 seconds after confirmation.

### Journey N — Upgrade to Scoops Fiscal

1. A Manager of an `Active` `Scoops Completo` subscription selects
   `Change plan`.
2. The system shows `Scoops Fiscal`, the amount due today for the rest of the
   cycle, the prorated invoice quota and the unchanged renewal date.
3. The Manager confirms.
4. Asaas processes the upgrade-difference charge:
   - Success: the plan becomes `Scoops Fiscal`, invoicing becomes available and
     the next renewal charges R$199.90.
   - Pending: the plan remains `Scoops Completo` and the system shows the
     upgrade as pending.
   - Failure: the plan remains `Scoops Completo` and the Manager can try again.
5. The system issues NFS-e for the difference and records the change in the
   audit.

### Journey O — Downgrade to Scoops Completo

1. A Manager of an `Active` `Scoops Fiscal` subscription selects `Change plan`.
2. The system shows the end date of the paid period, explains that invoicing
   stops then without a refund, and that the last cycle's overage is still
   charged.
3. The Manager confirms.
4. The system schedules the downgrade and shows its effective date:
   - Before that date, the Manager can cancel the scheduled downgrade.
   - On that date, the plan becomes `Scoops Completo`, new invoices stop and the
     renewal charges R$99.90.
5. Pending contingency invoices are still transmitted, and Managers can still
   cancel issued invoices within the legal deadlines.

### Journey P — Exceed the invoice quota

1. A `Scoops Fiscal` establishment issues invoices through Tax during a cycle.
2. The Subscription screen shows invoices issued, the quota and the estimated
   overage.
3. At 80% and 100% of the quota, all active Managers receive a notice in the
   product and by email.
4. Invoicing continues beyond the quota.
5. When the cycle closes, the system charges R$0.10 for each invoice beyond the
   quota:
   - Success: the charge appears in the history with its detail and NFS-e.
   - Failure: the subscription enters `In tolerance` and follows Journey E.

### Journey Q — Request early access to Scoops Fiscal

1. While `Scoops Fiscal` is unavailable, a Manager opens plan selection or the
   Subscription page and sees `Scoops Fiscal` marked `Coming soon`.
2. The Manager selects `Request early access`.
3. The Manager answers the questions and selects `Send request`:
   - Success: the request is saved, the card shows `Request sent on <date>`,
     and the Scoops team receives the alert email.
   - Already sent: the card shows the existing request's date and sender.
   - Failure: the answers are kept and the Manager can retry.
4. The plan, charges and access stay unchanged.
5. The journey ends.

---

## 8. Out of Scope

- Payments made by ice cream shop customers at the POS.
- Cash, change, bleeding, supply and sales reconciliation.
- Issuing tax documents for the ice cream shop's orders or sales, which Tax
  owns; Billing only sells, enables and meters it through `Scoops Fiscal`.
- Permanent free plan.
- More than two paid plans, or plans with custom quotas.
- Invoice issuance during the trial.
- Annual, semi-annual or loyalty subscription.
- Charge per user, product, order, movement or storage; the `Scoops Fiscal`
  invoice overage is the only usage-based charge.
- Refunds or credits for a downgrade or for unused invoices.
- Carrying unused invoices over to the next cycle.
- Coupons, promotional discounts, referrals, credits and personalized prices.
- Add-ons and modules sold separately.
- Subscription pause.
- Monthly bill, debit, cash or manual Pix.
- Payment in installments.
- Export of operational data during lockdown.
- Own financial backoffice at Scoops.
- Billing recovery via WhatsApp, SMS or call.
- Multiple ice cream shops in a single subscription.
- Corporate contracts, consolidated billing and commercial negotiation.
- Proportional refund for renewals or partially used periods.
- Restoration of ice cream parlor after operational deletion completed.

### Discarded during definition

- **Freemium:** discarded; there will only be temporary trial and paid subscription.
- **Price of R$49.90:** initially replaced by R$59.90 due to vertical
  positioning and the impact of subscription revenue.
- **Price of R$59.90:** replaced by the approved R$79.90 monthly offer; the
  14-day trial without a payment method remains unchanged.
- **Single `Complete Scoops` plan at R$79.90:** replaced on 2026-11-28 by
  `Scoops Completo` at R$99.90 and `Scoops Fiscal` at R$199.90, so invoicing can
  be sold without raising the price for establishments that do not need it.
  No subscriber existed under the previous offer.
- **Multiple plans:** first dropped to reduce comparison, permissions and
  migrations in MVP; reversed to exactly two plans when invoicing was added.
- **Invoicing in `Scoops Completo` at a flat price:** discarded because each
  invoice has a provider cost that a flat price cannot cover for busy
  establishments.
- **Fair-use invoice limit without overage:** discarded; overage applies from
  the launch of `Scoops Fiscal`, with no transitional rule.
- **Hard stop at the invoice quota:** discarded because an establishment must
  be able to document every sale.
- **Overage added to the next monthly charge:** replaced by a separate overage
  charge so the plan price stays fixed.
- **Free NF-e outside the quota:** discarded; every issued NFC-e counts
  toward the same quota, and Tax issues no NF-e.
- **Excluding cancelled invoices from the quota:** discarded; cancelled
  invoices count, and usage never decreases within a cycle.
- **Calendar-month quota:** replaced by the subscription's billing cycle.
- **Full quota on a mid-cycle upgrade:** replaced by a quota prorated by the
  same fraction as the upgrade charge.
- **Upgrade at the next renewal or with a restarted cycle:** replaced by an
  immediate upgrade charging the prorated difference.
- **Immediate downgrade, with or without credit:** replaced by a downgrade at
  the end of the paid period without refund.
- **Invoicing during the trial:** discarded because invoices are real tax
  documents and require the establishment's certificate.
- **Selling `Scoops Fiscal` before Tax invoicing exists:** discarded; the plan
  is sold only once invoicing is available.
- **Previous rule — not announcing `Scoops Fiscal` before Tax invoicing
  exists:** replaced by a `Coming soon` card with an early-access request
  (PRQ-21), so demand is validated before Tax is built.
- **A WhatsApp link to the founder's number as the request:** discarded because
  unsent messages cannot be measured and it exposes a personal number; requests
  are recorded in Scoops and alert the team by email.
- **A request disguised as a purchase:** discarded because a Manager must never
  believe they bought a plan that does not exist yet.
- **Charging invoices issued before a first-payment refund:** discarded; the
  refund stays in full.
- **Waiving a block for unpaid overage:** discarded; overage follows the same
  tolerance and blocking rules as renewals.
- **Annual plan:** postponed until retention and price data is available.
- **Require payment method in test:** discarded to reduce the barrier to
  entry and prevent unexpected charges.
- **Preserve remaining days when subscription:** discarded; confirmed payment
  ends the test and immediately starts the monthly cycle.
- **Card only:** replaced by card and Automatic Pix.
- **Monthly manual Pix:** replaced by Automatic Pix to maintain renewal
  appellant.
- **AvocadoPay:** maintained as a future alternative; Asaas was chosen by
  maturity, Sandbox and documented coverage of the required flow.
- **Appmax:** discarded in MVP because documentation was not identified
  unequivocal public statement of Pix Automatic in the sources consulted.
- **Immediate cancellation:** replaced by cancellation at the end of the period already
  paid.
- **Signature pause:** discarded; cancellation and resubscribing cover the
  initial need.
- **Immediate blocking due to default:** replaced by tolerance of seven
  days.
- **Immediate blocking due to chargeback:** replaced by a period of seven days to
  payment recovery.
- **Reactivate access when cancellation in Asaas fails:** discarded; to
  ice cream shop remains locked and data is preserved.
- **Keep the complete bank for five years:** discarded; just the file
  minimum tax remains a legal obligation.
- **Backups for 35 days:** replaced by maximum retention of 30 days.
- **Delete absolutely all records:** replaced by preservation
  segregated from the fiscal and financial minimum required by law.
