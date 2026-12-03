# Tax Product Requirements Document

## 1. Executive Summary

Tax is the Scoops module that owns the establishment's own tax documents. It records the issuer
setup, the tax profiles the establishment's accountant defines, and which profile each sellable
product uses. Using that data, it issues an NFC-e for every sale registered in PDV while invoicing
is active, cancels the NFC-e when the order is canceled within the legal window, keeps note
numbering clean, and gives the Manager each month's XML files for the accountant. In the
interface the module is called `Fiscal`.

Tax is available only to establishments on the Billing `Scoops Fiscal` plan. Its users are the
Manager, who sets up invoicing and fixes what blocks it, and the Operator, who sells, identifies
the buyer when needed and sees each order's invoice status in PDV. Issuance is automatic and starts
right after the order is registered. Every document is an NFC-e (model 65). It identifies the buyer
by CPF when the buyer asks, and always for remote orders and for sales at or above the state
limit; a buyer identified by CNPJ gets no NFC-e, because it cannot be issued to a company. That
identification is stored only with its note and never becomes a customer record. Invoicing turns on only when the whole catalog is classified, and a product that later
loses its classification cannot be sold, so no sale waits for a late note.

Tax classifies products and issues documents, but it never calculates taxes; the invoicing
provider calculates document totals. PDV keeps the sale, MRP keeps the catalog and stock, and
Billing keeps the plan and meters the documents that Tax reports. The provider, Focus NFe, sits
behind a Tax-owned boundary.

## 2. Problem and Opportunity

Establishments that must document their counter sales issue invoices outside Scoops today, with
a separate system or by hand. Each sale is typed twice, and stock and tax records drift apart.
Issuing the NFC-e from the registered order removes that retyping and keeps the document
consistent with the sale. Billing sells this capability as `Scoops Fiscal`, with its price,
1,000-document quota and overage defined in the Billing PRD; this PRD does not repeat them.

Until this module existed, the fiscal rules were split across three PRDs: issuance in PDV,
product classification in MRP, and the plan in Billing. The next tax change, the IBS/CBS
reform for Simples Nacional issuers, would have touched all three. Tax gives every fiscal rule
one owner, keeps PDV focused on the sale and MRP focused on stock, and lets the reform land in a
single PRD.

Every NFC-e item must carry a product code, an NCM, a CFOP, a Simples Nacional CSOSN, the goods
origin and the PIS and COFINS situations, plus a CEST when the product's NCM is listed in
[Convênio ICMS 142/2018](https://www.confaz.fazenda.gov.br/legislacao/convenios/2018/CV142_18),
which requires it "ainda que a operação não esteja sujeita ao regime de substituição tributária".
According to the [Focus NFe NFC-e reference](https://doc.focusnfe.com.br/reference/emitir_nfce.md),
every item of every request carries its own tax fields, and the provider offers no product
catalog. The [Focus NFe tax page](https://doc.focusnfe.com.br/docs/os-tributos.md) and its
[field reference](https://campos.focusnfe.com.br/nfe/NotaFiscalXML.html) report that the provider
calculates the document totals and the approximate tax total (Lei 12.741), so a Simples Nacional
establishment needs classification codes, not tax rates. Source-based inference: ice cream under
NCM 2105.00 is listed with CEST 23.001.00 in several states
([SC rule](https://www.legisweb.com.br/legislacao/?id=94072)), while the
[SEFAZ-SP reply 32227/2025](https://legislacao.fazenda.sp.gov.br/Paginas/RC32227_2025.aspx) shows
that the tax treatment depends on the state and the product's use. The classification must
therefore come from the establishment's accountant, and Scoops must not suggest it.

The legal frame is national:
[Ajuste SINIEF 19/2016](https://www.confaz.fazenda.gov.br/legislacao/ajustes/2016/AJ_019_16)
requires the NFC-e to be authorized before the taxable event, the buyer to be identified by CPF or
CNPJ when the buyer asks and when the sale reaches the state limit, and the DANFE NFC-e to be
printed unless the buyer agrees to receive it electronically. Ajuste SINIEF 9/2026, in force since
3 August 2026, also requires CPF or CNPJ and the address for non-face-to-face sales. Micro and small
companies must document every sale
([LC 123/2006, art. 26](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm)).

### Competitive reference

Saipos, a food-service POS, documents its fiscal module in its
[help center](https://intercom.help/meajuda-saipos/pt-BR/collections/19755254-fiscal):

- According to the source, named "Dados fiscais" records hold NCM, CEST, origin, CFOP, CST or
  CSOSN and PIS/COFINS, are linked to menu categories, and a product can only switch which record
  it uses ([registration and linking](https://intercom.help/meajuda-saipos/pt-BR/articles/17020855-como-cadastrar-e-vincular-dados-fiscais-impostos)).
- The source reports no NCM validation before SEFAZ; errors appear as rejections 777, 778 and 806
  ([issuance errors](https://intercom.help/meajuda-saipos/pt-BR/articles/17020852-principais-erros-na-emissao-de-nfc-e-e-como-resolve-los)).
- An NFC-e can be canceled within 30 minutes; after that the merchant is sent to the accountant
  ([cancellation](https://intercom.help/meajuda-saipos/pt-BR/articles/17020861-como-cancelar-um-cupom-fiscal-emitido)),
  and Saipos issues no return document
  ([return](https://intercom.help/meajuda-saipos/pt-BR/articles/17020849-como-emitir-nota-fiscal-de-devolucao)).
- XML files can be exported by period and are emailed to the accountant monthly
  ([fiscal module](https://intercom.help/meajuda-saipos/pt-BR/articles/17020850-modulo-fiscal)).
- Delivery invoices require a registered customer and address; NF-e is only a conversion of an
  NFC-e for a registered customer
  ([conversion](https://intercom.help/meajuda-saipos/pt-BR/articles/17020848-como-converter-um-cupom-fiscal-em-nf-e-danfe)).

Scoops follows the same profile model with the NCM inside the profile, but validates NCM, CEST,
CSOSN and CFOP while the Manager types them, so common SEFAZ rejections are stopped before any
sale. It identifies remote buyers on the note itself, without a customer registry, and issues no
NF-e and no return document. Its price for issuance is included in `Scoops Fiscal`. Not publicly
identified: the price of Saipos's fiscal module.

## 3. Target Audience

### Primary audience

- Managers of ice cream and açaí shops on `Scoops Fiscal`, taxed under Simples Nacional or as
  MEI, who must issue NFC-e for their sales and rely on an accountant for tax decisions.

### Secondary audiences

- Operators, who register the sales that receive invoices, identify the buyer when needed and
  see each order's invoice status in PDV.
- The establishment's accountant, who does not use Scoops but supplies the tax profiles' codes and
  receives the monthly XML files from the Manager.

### Non-audience

- Establishments under Lucro Presumido or Lucro Real.
- Establishments that need NF-e (model 55), interstate sales or a customer registry.
- Establishments on `Scoops Completo` or in the trial, which use the PDV without invoicing.

### Context of use

Managers set up the issuer and the profiles once, usually with the accountant's instructions at
hand, and return when a product needs a profile and at the end of each month. Operators work at
the counter under time pressure; a counter sale needs no extra step unless the buyer asks for
their CPF, and a remote order needs the buyer's CPF and address.

### Pains and needs

- Typing each sale again in another system, and stock and tax records that disagree.
- Invoices rejected by SEFAZ for codes that do not exist or do not fit the regime, with cryptic
  reasons.
- Typing the same tax codes for dozens of products that share a few tax treatments.
- Not knowing which sales were left without an invoice, and why.
- Collecting XML files order by order for the accountant.

### Jobs to Be Done

- When I register a counter sale, I want its NFC-e issued and printed automatically, so that I
  never type the sale twice.
- When a buyer asks for their CPF on the note, I want to type it in the cart, so that the note
  carries it without creating a customer record.
- When I take an order by phone or delivery, I want to record the buyer's CPF and address,
  so that the order receives a valid NFC-e.
- When my establishment moves to `Scoops Fiscal`, I want to record my accountant's tax treatments
  once and apply them to many products at a time, so that invoicing can start quickly.
- When I type a tax code, I want to know at once whether it is valid for my regime, so that SEFAZ
  does not reject an invoice later.
- When an invoice is rejected, I want to see why and retry after fixing the data, so that the
  sale ends up documented.
- When I cancel an order within the legal window, I want its NFC-e canceled in the same action,
  so that stock and tax records keep matching.
- When the month closes, I want one file with every XML of the month, so that I can send it to
  my accountant.

## 4. Objectives and Success Metrics

### Objectives

- Document every sale registered while invoicing is active at the moment of the sale, without
  slowing the counter.
- Never sell a product whose note could not be issued, and never issue a note later than the sale
  except in SEFAZ contingency.
- Let a Manager classify the whole catalog with a few tax profiles and bulk assignment, without
  Scoops choosing any tax treatment.
- Keep the stock and tax records consistent when orders are canceled, and hand the accountant
  what Scoops cannot undo.

### Success metrics

- Order registration in `Scoops Fiscal` establishments meets PDV's 3-second registration goal.
- No order has more than one authorized document, and no order registered while invoicing was
  inactive is invoiced later.
- The share of invoiced orders authorized without Manager action, and the time from `Rejected` to
  `Authorized`, measured for every `Scoops Fiscal` establishment.
- The time from a complete issuer setup to `Invoicing active`, which depends on classifying the
  catalog.
- The number of sale attempts blocked by a product without a complete tax profile, per
  establishment and month.
- SEFAZ rejections caused by an invalid NCM, CEST, CSOSN or CFOP staying near zero.
- The share of orders marked `No invoice`, by reason, per establishment and month.
- The share of `Scoops Fiscal` establishments that download at least one monthly XML archive.

## 5. Requirements

### PRQ-01 — Fiscal Area and Access

**Outcome:** Managers of a `Scoops Fiscal` establishment reach every fiscal setting from one
`Fiscal` area, and no one else can read or change fiscal settings.

**Actors:** Manager, Operator

**Consumes:** Manager and Operator profiles and establishment isolation from Identity; the
current plan and commercial-access state from Billing PRQ-05 and PRQ-19; pending-obligation
access and the invoicing state from PRQ-08; product completeness counts from PRQ-04.

**Provides:** authorization for fiscal settings, profile assignment, invoice retries,
cancellation retries and XML downloads, consumed by PRQ-02, PRQ-03, PRQ-04, PRQ-06, PRQ-07 and
PRQ-09.

#### Capabilities

- **Availability:** the `Fiscal` area exists only while the current plan is `Scoops Fiscal` and
  operational access is full, and during the pending obligations of PRQ-08. It does not exist on
  `Scoops Completo` or during the trial.
- **Manager only:** only Managers can open the area, change the issuer setup, profiles or product
  tax data, retry invoices or download XML files.
- **Operators:** Operators identify the buyer at checkout, see each order's invoice status in PDV
  and see a product's tax data read-only on the MRP product page; they cannot change or retry
  anything.
- **Server authority:** every fiscal read and change is authorized on the server; hiding an
  action in the interface is never the only control.
- **Multi-tenancy:** every fiscal fact belongs to one establishment and cannot be seen or used by
  another.

#### Experience

- **Navigation:** the sidebar shows `Fiscal` to Managers only. The area is one page with pill
  tabs `Issuer`, `Tax profiles`, `Products` and `XML files`; on mobile the tabs use short labels
  and remain at least 44px tall.
- **Status pill:** the page header shows the invoicing state of PRQ-08 on every tab:
  `Invoicing active`, `Invoicing off`, or, when products lack a complete profile,
  `Invoicing off · N products without a tax profile` before activation and
  `Invoicing active · N products blocked from sale` after it, both in the warning color with an
  icon and a link to `Products` filtered by `No tax profile`.
- **Accessibility:** tabs are keyboard operable with the selected tab announced, and status is
  never conveyed by color alone.

---

### PRQ-02 — Issuer Setup

**Outcome:** A Manager registers the issuer data that NFC-e requires, and Scoops always knows
whether that setup is complete.

**Actors:** Manager, System

**Consumes:** fiscal-area authorization from PRQ-01; the current plan from Billing PRQ-05 and
PRQ-19; issuer registration from the invoicing provider.

**Provides:** issuer facts, the establishment's tax regime and state, and issuer-setup
completeness, consumed by PRQ-03, PRQ-05, PRQ-06, PRQ-07 and PRQ-08.

#### Capabilities

- **Issuer data:** the setup holds the issuer's CNPJ, state, state registration and tax regime.
- **Tax regime:** only Simples Nacional, including MEI, is accepted. Any other regime is refused
  with its reason and keeps the setup incomplete.
- **A1 certificate:** the Manager uploads the establishment's A1 e-CNPJ certificate file with its
  password. The issuer CNPJ is read from the certificate and cannot be typed. A certificate that
  cannot be opened, belongs to another CNPJ or has expired keeps or makes the setup incomplete.
- **CSC token:** the setup holds the CSC token identifier and value that NFC-e requires.
- **Numbering:** the setup holds the NFC-e series and next number. A change cannot set a number
  already used in that series.
- **Provider registration:** the System registers the issuer with the invoicing provider behind
  a Tax-owned provider boundary. A provider refusal keeps the setup incomplete with its reason.
- **Completeness:** the issuer setup is complete only when every required item is valid and the
  provider accepted the issuer; otherwise it is incomplete and names what is missing. Whether
  invoicing is active also depends on the catalog, under PRQ-08.
- **Secrets:** the certificate file, its password and the CSC value are never shown back in full,
  never exposed to Operators and never included in order or invoice views.

#### Experience

- **Tab:** `Issuer` groups `Company`, `A1 digital certificate`, `CSC token` and `NFC-e
  numbering`.
- **Incomplete:** a persistent warning lists the missing items, each marked `Missing`, and states
  that sales registered while invoicing is off are not documented by Scoops and are never invoiced
  later.
- **Catalog pending:** when the issuer is complete but products still lack a profile, the tab
  states how many and links to `Products`.
- **Saving:** each field saves when the Manager leaves it, with saved and failed feedback, and a
  failed save keeps the typed value for retry.
- **Validation:** errors appear beside their field, including the unsupported-regime message.
- **Certificate:** shows the certificate holder, CNPJ and expiry date, and offers `Replace`.
- **Numbering:** warns that the series and number should change only on the accountant's
  request.
- **Responsiveness:** the tab works on desktop, tablet and mobile without hiding fields.
- **Accessibility:** fields have labels, errors are announced, and secrets have show and hide
  controls with accessible names.

---

### PRQ-03 — Tax Profiles

**Outcome:** A Manager records each tax treatment the accountant defines once, as a named tax
profile holding every code an invoice item needs, and reuses it across products.

**Actors:** Manager

**Consumes:** fiscal-area authorization from PRQ-01; the establishment's tax regime and state from
PRQ-02; the official NCM, CEST and CFOP tables, the Convênio ICMS 142/2018 annexes and the NFC-e
validation rules for CSOSN and CFOP, kept by Scoops as reference data.

**Provides:** tax profiles, their completeness and their usage, consumed by PRQ-04 and MRP PRQ-01
and PRQ-11.

#### Capabilities

- **Fields:** a profile has a Name, which is trimmed, mandatory and unique within the
  establishment without case sensitivity, and these codes:
  - **NCM:** eight digits that exist in the official NCM table when saved; the official
    description is shown with the code.
  - **CEST:** seven digits that exist in the official CEST table for the profile's NCM. It is
    required whenever the NCM is listed in the annexes of Convênio ICMS 142/2018, whether or not
    the operation is under ICMS-ST, and not accepted otherwise.
  - **CSOSN:** one of the codes the NFC-e accepts for Simples Nacional: `102`, `103`, `300`,
    `400` or `500`, and `900` only in states that accept it. An MEI may use only `102` or `300`.
  - **CFOP:** one of the in-state output codes the NFC-e accepts, combined with the CSOSN as the
    NFC-e validation rules allow. An MEI may use only `5102`.
  - **Origin:** an official goods-origin code from `0` to `8`; required for every regime,
    including MEI.
  - **PIS situation** and **COFINS situation:** official situation codes; both required while the
    NFC-e layout requires them.
  - **IBS/CBS situation** and **tax classification (`cClassTrib`):** official tax-reform codes,
    optional until the date on which they become mandatory for Simples Nacional and MEI issuers,
    and required from that date.
- **Accepted codes as reference data:** the accepted CSOSN, CFOP and combinations come from the
  NFC-e technical notes in force (rejections 383, 386, 725, 782 and 337 of
  [NT 2026.002](https://www.reformatributaria.com/wp-content/uploads/2026/05/NT_2026.002_v1.00.pdf),
  read from a third-party copy). A new technical note updates them without reopening this
  requirement.
- **Reform date:** the mandatory date is an authoritative fact, not a product decision. When this
  PRD was revised it was unconfirmed:
  [NT 2025.002 v1.53](https://www.reformatributaria.com/wp-content/uploads/2026/10/NT_2025.002_v1.53_RTC_NF-e_IBS_CBS_IS.pdf)
  defers the Simples rules to a later note, the
  [joint RFB and CGIBS schedule](https://cgibs.gov.br/receita-federal-e-comite-gestor-do-ibs-publicam-o-cronograma-de-implementacao-dos-documentos-fiscais-eletronicos)
  sets 1 January 2027 for Simples documents, and the Receita announced on 11 November 2026 that
  some Simples obligations move to 1 March 2027
  ([secondary report](https://jornalcontabil.com.br/noticia/simples-nacional-receita-adia-emissao-de-notas-fiscais-para-marco-de-2027/)).
  The date is configured, not hard-coded.
- **Completeness:** a profile is complete when every code required on the current date is filled
  and every code is still accepted by the reference data. A table or rule update, or the reform
  date, can make a complete profile incomplete.
- **Classification only:** a profile holds codes, never tax rates or values.
- **No suggested treatment:** Scoops creates no profile and proposes no code. Every profile and
  every code is a Manager's decision, normally taken from the accountant.
- **Editing:** a change applies to every product that uses the profile from the next issuance
  attempt, including retries of `Rejected` invoices. Documents already authorized or issued in
  contingency never change. Making a profile incomplete blocks its products from sale under
  PRQ-04.
- **Deletion:** an unused profile may be deleted after confirmation. A profile used by any product
  cannot be deleted until no product uses it.
- **Plan changes:** after a downgrade, profiles are kept unchanged and hidden, and they return as
  they were if the establishment moves back to `Scoops Fiscal`.

#### Experience

- **List:** `Tax profiles` lists each profile's Name, NCM with its description, CEST, CFOP, CSOSN,
  PIS/COFINS, the number of products using it and its completeness. An incomplete profile shows
  `Incomplete` with the missing or no longer accepted codes, as text and icon. Each row offers
  `Edit` and `Remove`.
- **Dialog:** the create and edit dialog groups the codes under Product (NCM and CEST), ICMS,
  PIS/COFINS and IBS/CBS. Each code is a searchable selector that offers only the codes accepted
  for the establishment's regime and state, with their official descriptions. The CEST field
  appears as required as soon as the NCM needs one. Before the reform date, the IBS/CBS group
  states that it becomes required on a date still to be confirmed; from that date it is marked
  required.
- **Validation:** an NCM or CEST that does not exist, a CSOSN and CFOP that cannot be combined, or a
  duplicate name, is shown beside its field, and failure keeps the entered values without closing
  the dialog.
- **Profile in use:** editing a profile used by products states, before saving, how many products
  it changes, that only future invoices are affected, and, when the change makes it incomplete,
  that those products will be blocked from sale. Removing a profile in use is refused with the
  number of products using it and a link to `Products` filtered by that profile. Removing an
  unused profile uses the destructive confirmation pattern.
- **Empty state:** explains that profiles hold the tax treatments the accountant defines and
  offers `New profile`. Loading, error and retry states are distinct.
- **Responsiveness and accessibility:** the tab and dialogs work on desktop, tablet and mobile,
  are keyboard operable and label every field.

---

### PRQ-04 — Product Tax Data

**Outcome:** Every invoiceable product has a complete tax profile before it can be sold while
invoicing is active, and issuance can read each item's codes at every attempt.

**Actors:** Manager, Operator

**Consumes:** fiscal-area authorization from PRQ-01; tax profiles and their completeness from
PRQ-03; the invoicing state from PRQ-08; sellable-item facts (Portion sizes, Resale products and
brands, priced Accompaniments, names, categories and status) from MRP PRQ-11; product registration
and product-page hosting from MRP PRQ-01 and PRQ-05.

**Provides:** current product tax data, item codes, barcodes, completeness and sale blocking,
consumed by PRQ-01, PRQ-06, PRQ-08, PDV PRQ-02 and PRQ-07, and MRP PRQ-01 and PRQ-11.

#### Capabilities

- **Invoiceable products:** a product needs tax data when it is a Portion, a Resale, or an
  Accompaniment with at least one link or global setting priced above zero. An Accompaniment sold
  only at a zero price, and products that are only Ingredient or Manufacturable, need none; their
  zero-priced items are left off the invoice as part of the item sold.
- **Profile:** each invoiceable product uses exactly one tax profile, or none yet.
- **Completeness:** an invoiceable product's tax data is complete when it uses a complete
  profile. Item codes always exist, and barcodes never affect completeness.
- **Sale blocking:** while invoicing is active, an invoiceable product without complete tax data
  cannot be sold: PDV shows it disabled with `No tax profile`, refuses to add it to a cart, and
  refuses to register an order that contains it. A paid Accompaniment without complete tax data
  is disabled as an option; the Portion stays sellable. Blocking never applies while invoicing is
  off.
- **Required at registration:** on `Scoops Fiscal`, registering a Portion, a Resale or an
  Accompaniment with a price above zero requires a tax profile. The registration validates the
  chosen profile before the product is saved. If Tax cannot validate it, the registration is
  refused with `Could not validate the tax profile. Try again.` and the form keeps what was typed.
  If the assignment still fails after the product is saved, the product stays blocked from sale
  and its product page shows why.
- **Becoming invoiceable later:** a product that becomes invoiceable through a category change or
  a first price above zero, without a profile, is blocked from sale until it gets one; the MRP
  change that causes it states this before saving.
- **Bulk assignment:** a Manager can assign one profile to many selected products at once. Only
  complete profiles can be chosen. The chosen profile is assigned to every selected invoiceable
  product, replacing any profile it had; selected products that already have that profile are
  skipped. The result reports how many products changed and how many were skipped, and the
  assignment applies to every selected product or to none.
- **Assign from the sale:** a Manager can assign a profile to a blocked product directly from its
  PDV card, with the same dialog as the bulk assignment for one product.
- **Item codes:** Tax generates a code for every sellable item when MRP reports it: each Portion
  size, each brand of a By-brand Resale, a Single-stock Resale product and an Accompaniment
  product. The code is unique within the establishment and never changes when the product, size
  or brand is renamed. Codes exist on every plan but are shown only on `Scoops Fiscal`.
- **Replacing a code:** a Manager may replace an item code with another of 1 to 60 letters,
  digits, dots or hyphens, unique within the establishment without case sensitivity. The new code
  applies to future issuance attempts only; documents already issued keep the code they were
  issued with.
- **Barcode:** a Single-stock Resale product, or each brand of a By-brand Resale, may have one
  optional GTIN barcode with 8, 12, 13 or 14 digits and a valid check digit. `SEM GTIN` is sent
  only for items without a barcode. Portions and Accompaniments have no barcode.
- **Invoice unit:** the invoice unit is derived, not entered: a Portion size, a Resale package and
  an Accompaniment are invoiced as `UN`, with the quantity sold.
- **Category changes:** a product that stops being invoiceable keeps its tax data, which is no
  longer required or shown, and uses it again if it becomes invoiceable.
- **Read at issuance:** issuance reads the current profile, item codes and barcodes at every
  attempt. Tax keeps no history of tax-data changes; each issued document retains what was sent.
- **Plan changes:** after a downgrade, product tax data is kept unchanged and hidden.

#### Experience

- **Products tab:** lists every invoiceable product with its category, profile, item code,
  barcode when it applies, and a `Complete` or `No tax profile` badge, as text and icon. A
  `No tax profile` filter, a profile filter and a name search narrow the list. While invoicing is
  active, a product without a profile also states that it is blocked from sale.
- **Selection:** selecting products shows a selection bar with the count and `Assign tax profile`.
- **Assign dialog:** lists the profiles with their NCM, CFOP and CSOSN, with a search field by
  name or NCM, and `Create another profile`. No profile is preselected, and the confirm action,
  `Assign to N products`, stays disabled until one is chosen. Failure keeps the selection for a
  retry.
- **Row edit:** `Edit` on a product opens a dialog to choose its profile and edit its item codes
  and barcodes. Replacing a code states that documents already issued keep the previous code. A
  Resale barcode field reminds the Manager that `SEM GTIN` is only for products without a
  barcode.
- **Product page:** on `Scoops Fiscal`, the Settings tab of an invoiceable product in MRP shows a
  `Tax data` card with the completeness badge, the profile selector with `Manage profiles`, and
  the product's sellable items, each with its code and, for Resale, its barcode. A product that
  is not invoiceable shows a short note that it needs no tax data.
- **Registration:** the MRP registration form shows a required `Tax profile` select under a
  `Tax data` heading that states it is needed to sell the product and issue its invoices.
- **Operators:** see the card read-only, without selectors, editing or `Manage profiles`.
- **Saving:** card and inline fields save on blur, with saved and failed feedback per field.
- **Responsiveness and accessibility:** the list becomes cards on narrow screens, every control
  is keyboard operable and labeled, and completeness is never conveyed by color alone.

---

### PRQ-05 — Buyer Identification and Invoice Eligibility

**Outcome:** Every order registered while invoicing is active carries the buyer identification
the law requires, and either receives an NFC-e or is marked `No invoice` with the legal reason.

**Actors:** Operator, Manager, System

**Consumes:** the sale type, buyer identification, total and registered-order fact from PDV
PRQ-08 and PRQ-17; the issuer's state from PRQ-02; the invoicing state from PRQ-08; per-state
reference data kept by Scoops: the limit above which an NFC-e must identify the buyer and whether
the state accepts NFC-e for home delivery.

**Provides:** the identification rules PDV PRQ-17 applies at checkout, and each order's
eligibility, `Invoice` or `No invoice` with its reason, with the buyer identification for the
note, consumed by PRQ-06 and PDV PRQ-18.

#### Capabilities

- **Sale type:** while invoicing is active, every order is a `Counter sale`, the default, or a
  `Remote order`, placed by phone, app or message. A remote order is either `Delivery` or
  `Pickup` at the counter.
- **Optional identification:** any order may carry the buyer's CPF, typed when the buyer asks for
  it. The number is validated by its check digits before registration.
- **Company buyer:** a buyer who asks for the note with a CNPJ gets no NFC-e, because the provider
  states that an NFC-e can no longer be issued to a CNPJ (November 2025). The Operator types the
  CNPJ in the same field; it is validated by its check digits, satisfies the identification the
  remote-order and state-limit rules require, and makes the order `No invoice` with the reason
  `Company buyer needs an NF-e`.
- **Remote order:** a remote order requires the buyer's CPF or CNPJ and the buyer's address, as
  non-face-to-face sales require under Ajuste SINIEF 9/2026. The address has postal code, street,
  number, optional complement, district, city and state, and is validated before registration.
- **State limit:** an order whose total is equal to or above the issuer state's limit requires the
  buyer's CPF or CNPJ before registration.
- **Limits as reference data:** each state's limit is an authoritative fact kept by Scoops, not a
  product decision. Ajuste SINIEF 19/2016 sets R$10,000 nationally; states may set lower limits,
  such as R$1,000 in Pernambuco according to
  [SEFAZ-PE](https://www.sefaz.pe.gov.br/Noticias/Paginas/Vendedores-ficam-obrigados-a-identificar-CPF-e-CNPJ-na-nota-eletr%C3%B4nica.aspx),
  and NT 2026.002 creates a per-state table. Minas Gerais raised its limit from R$3,000 to
  R$10,000 in 2022 (secondary source). A changed limit updates the rule without reopening this
  requirement.
- **No invoice:** an order is `No invoice`, with its reason, only when:
  - it is a remote `Delivery` order in a state that does not accept NFC-e for home delivery,
    with the reason `The state does not allow NFC-e for delivery`;
  - the buyer's address is outside the issuer's state, with the reason
    `Address outside the state`, because the NFC-e covers in-state sales only;
  - the buyer is identified by CNPJ, with the reason `Company buyer needs an NF-e`.
- **Identification stays required:** a remote order still requires the CPF or CNPJ and the
  address when it ends `No invoice`. With no note to hold them, they only decide eligibility and
  are not stored.
- **Stored with the note only:** the buyer's CPF or CNPJ and address are stored only with the
  order's invoice. They are not part of the order snapshot, order search or any customer record,
  and are never offered for reuse in another order.
- **Final:** eligibility is decided when the order is registered and never changes. A
  `No invoice` order is never sent to SEFAZ, never reported to Billing and never invoiced later.

#### Experience

- **Where it shows:** PDV PRQ-17 shows the sale type, the remote-order choices, the identification
  field and the address form in the cart, applying these rules, and PDV PRQ-18 shows the
  `No invoice` reason in order details.
- **Required identification:** when the total reaches the state limit, the cart marks the CPF or
  CNPJ field required and states the limit.
- **No invoice:** order details state the reason and that the establishment must document the
  sale another way.

---

### PRQ-06 — Invoice Issuance

**Outcome:** Every eligible order receives its NFC-e at the moment of the sale, its DANFE is
printed unless the buyer declines it, and a Manager can fix and retry a rejected invoice.

**Actors:** System, Manager, Operator

**Consumes:** the registered-order fact and order snapshot from PDV PRQ-08 and PRQ-09; eligibility
and buyer identification from PRQ-05; issuer facts from PRQ-02; product tax data, item codes and
barcodes from PRQ-04; retry authorization from PRQ-01; the invoicing state from PRQ-08;
transmission, authorization, offline contingency and number voiding from the invoicing provider.

**Provides:** per-order invoice status and document facts, consumed by PRQ-07, PRQ-09, PDV
PRQ-10, PRQ-15, PRQ-16 and PRQ-18; issued-document facts consumed by Billing PRQ-20.

#### Capabilities

- **Automatic trigger:** the System starts issuance for every eligible order registered while
  invoicing is active, right after the order's registration completes. The Operator takes no
  extra action.
- **Never blocks registration:** a delay, rejection or provider failure never delays or undoes a
  registered order.
- **Complete data at registration:** PDV refuses to register an order with an invoiceable item
  that lacks complete tax data (PRQ-04), so issuance never waits for a Manager to classify a
  product.
- **No late invoices:** an order registered while invoicing was inactive has no invoice and is
  never invoiced later.
- **Document type:** every document is an NFC-e (model 65). It carries the buyer's CPF when the
  order has one, and the buyer's address and the non-face-to-face presence indicator for
  remote orders.
- **Content:** items, quantities, prices, discounts and totals come from the order snapshot, and
  the document total equals the order total. Accompaniments sold at a zero price are left off the
  document, which changes neither its total nor the order.
- **Item data:** each item carries its profile's codes, its item code and its barcode or
  `SEM GTIN`, read from PRQ-04.
- **Statuses:** an invoice is `Pending`, `In contingency`, `Authorized` or `Rejected` with the
  SEFAZ reason; PRQ-07 adds `Canceled` and `Cancellation rejected`.
- **Contingency:** when SEFAZ is unavailable, the provider issues the document in offline
  contingency. The System transmits it as soon as SEFAZ is available again, and by the first
  business day after issue at the latest; it then becomes `Authorized`, or `Rejected` with its
  reason.
- **Retry:** a Manager can retry a `Rejected` invoice of a registered order. A retry reuses the
  same order and reads the current issuer and tax data.
- **Idempotence:** an order has at most one valid sale document. Repeated triggers, retries or
  provider responses never issue a second document for the same order; when a contingency
  document and a normal one both exist, PRQ-07 cancels the extra one by substitution.
- **Numbering:** documents use the series and numbers of PRQ-02. Numbers left unused by rejected
  or discarded documents are voided automatically through the provider by the 10th day of the
  following month, except in states where voiding no longer exists (AC, BA and SP from
  1 November 2026, under Ajuste SINIEF 38/2026, kept as reference data).
- **DANFE printing:** the DANFE NFC-e prints automatically on the PDV device once the document is
  `Authorized` or `In contingency`. The `Print receipt` option is on by
  default, and the Operator turns it off when the buyer declines the printed receipt, except for a
  contingency document, which is always printed because it counts as issued only when printed.
- **Document access:** an authorized document keeps its number, series, access key and
  authorization time. Users who can view the order can print its DANFE again. Only Managers can
  download its XML, which holds the buyer's identification and address, and the server enforces
  it.
- **Billing facts:** each order's NFC-e is reported to Billing PRQ-20 once, when it is first
  authorized or issued in contingency. A contingency document later rejected keeps that report,
  and issuing the same order again is not reported again. An order whose only document was
  rejected outside contingency, or that is `No invoice`, is never reported.

#### Experience

- **Where it shows:** PDV shows the invoice status on the order-registered view and in order
  details as it changes, without reloading, and prints the DANFE (PDV PRQ-16 and PRQ-18).
- **Per status:** `Rejected` shows the SEFAZ reason in plain language and, for Managers,
  `Issue again`; `Pending` and `In contingency` state that no action is needed. Operators see that
  a Manager must fix a rejection.
- **Accessibility:** status changes are announced and statuses are not conveyed by color alone.

---

### PRQ-07 — Invoice Cancellation

**Outcome:** Cancelling an order within the legal window also cancels its NFC-e with no extra
step, duplicate contingency documents are canceled automatically, and after the window the
Manager and the accountant are told the return must be handled outside Scoops.

**Actors:** System, Manager

**Consumes:** the canceled-order fact from PDV PRQ-15; invoice facts from PRQ-06; issuer facts
from PRQ-02; retry authorization from PRQ-01; pending-obligation access from PRQ-08; the legal
cancellation window of the issuer's state, kept by Scoops as reference data; cancellation and
cancellation by substitution from the invoicing provider.

**Provides:** invoice-cancellation facts and the list of orders canceled after the window,
consumed by PRQ-09 and PDV PRQ-10, PRQ-15 and PRQ-18.

#### Capabilities

- **Trigger:** when an order with an authorized NFC-e is canceled in PDV, the System cancels the
  document automatically while the legal window is open, and the invoice becomes `Canceled`.
- **Window as reference data:** the window is set by each state, 30 minutes at most under Ajuste
  SINIEF 19/2016, and is kept per state, not as a product decision.
- **After the window:** the order is canceled in PDV, and its NFC-e stays `Authorized` with the
  notice `Cancellation window closed — the return must be handled with the accountant`. Scoops
  issues no return document. The XML stays available, the order is listed for the accountant
  under PRQ-09, and the Billing count does not change.
- **Not yet authorized:** a `Pending` or `In contingency` document of a canceled order is
  canceled once it is authorized, if the window is still open; otherwise it follows
  `After the window`.
- **Never authorized:** a `Rejected` invoice of a canceled order is discarded, never sent, and its
  number is voided under PRQ-06.
- **Cancellation by substitution:** when a document authorized normally and a contingency
  document cover the same order, the System cancels the one that is not kept by substitution,
  within the 168 hours the rule allows.
- **Justification:** the cancellation sends the justification SEFAZ requires; when the order's
  cancellation reason is missing or too short, the System sends a standard justification.
- **Independence:** the PDV cancellation is final. A failure cancelling the document never
  reverts the order cancellation or its stock outcomes.
- **Failure:** a refused cancellation shows `Cancellation rejected` with its reason, and a Manager
  can retry it while the window is open. When the window closes before a successful retry, the
  document follows `After the window`.
- **Idempotence:** an authorized document is canceled at most once.
- **Billing facts:** canceling a document does not withdraw its earlier report to Billing.

#### Experience

- **Confirmation:** the PDV cancellation dialog states whether the NFC-e will be canceled, or,
  after the window, that it will stay authorized and the return must be handled with the
  accountant.
- **Result:** order details show `Canceled`, or `Authorized` with the window-closed notice.
- **Failure:** order details show the rejection reason and, for Managers, `Try again`.
- **Accessibility:** the outcome and any failure are announced and not conveyed by color alone.

---

### PRQ-08 — Invoicing Entitlement and Pending Obligations

**Outcome:** Invoicing turns on only when the establishment pays for `Scoops Fiscal`, has a
complete issuer setup and has classified its whole catalog, and documents already issued can
still be honored after a block or downgrade.

**Actors:** System, Manager, Operator

**Consumes:** current-plan and commercial-access facts from Billing PRQ-05 and PRQ-19; issuer-setup
completeness from PRQ-02; product completeness from PRQ-04.

**Provides:** the invoicing state consumed by PRQ-01, PRQ-04, PRQ-05, PRQ-06, PDV PRQ-02, PRQ-07,
PRQ-08, PRQ-17 and PRQ-18; pending-obligation access consumed by PRQ-01, PRQ-07, PRQ-09 and PDV PRQ-10
and PRQ-15.

#### Capabilities

- **Activation:** invoicing becomes active only when the current plan is `Scoops Fiscal`,
  operational access is full, the issuer setup is complete and every invoiceable product has
  complete tax data. The same rule applies again after any period in which invoicing was off.
- **Staying active:** once active, invoicing stays active when a product later loses its complete
  tax data; that product is blocked from sale under PRQ-04 instead.
- **Turning off:** invoicing turns off when the plan or access no longer allows it, or when the
  issuer setup becomes incomplete, for example when the certificate expires.
- **Decision time:** whether an order is invoiced is decided by the state at the moment PDV
  registers it.
- **While off on `Scoops Fiscal`:** sales continue without invoices and without sale blocking; they
  are not documented by Scoops and are never invoiced later.
- **Other plans:** on `Scoops Completo` and during the trial, PDV and MRP show no fiscal controls.
- **Block or downgrade:** when the subscription is blocked or leaves `Scoops Fiscal`, no new
  invoice is started and no `Rejected` invoice can be issued again. An order registered while
  invoicing was active still completes its issuance: a `Pending` invoice is still authorized and
  reported to Billing, documents already issued in contingency are still transmitted, and numbers
  already left unused are still voided.
- **Pending obligations:** after a block or downgrade, Managers can still open orders that have
  documents, print their DANFE, download their XML, cancel them in PDV so that PRQ-07 cancels
  their documents within the window, and download the monthly XML archives. While blocked, this
  access is limited to those orders and archives.

#### Experience

- **Invoicing off warning:** on `Scoops Fiscal` while invoicing is off, PDV `New sale` shows a
  persistent, short warning that sales are not being documented. For Managers it links to
  `Fiscal` and names what is missing, the issuer setup or `N products without a tax profile`; for
  Operators it asks them to tell a Manager.
- **After leaving Fiscal:** orders with documents keep their invoice card; the sale-type and
  identification controls are no longer shown, and the `Fiscal` area offers only `XML files`.
- **Accessibility:** the warning is exposed as a status message and is not conveyed by color
  alone.

---

### PRQ-09 — Monthly XML Archive

**Outcome:** A Manager downloads, in one file, every XML and list the establishment's accountant
needs for a month, and the files stay available for as long as the law requires.

**Actors:** Manager

**Consumes:** fiscal-area authorization from PRQ-01; invoice facts from PRQ-06; cancellation facts
and the list of orders canceled after the window from PRQ-07; pending-obligation access from
PRQ-08.

**Provides:** the monthly XML archive, used outside Scoops by the accountant; the XML files
retained after operational disposal, consumed by Billing PRQ-14.

#### Capabilities

- **Content:** the archive of a month holds the XML of every NFC-e authorized in that month, the
  cancellation XML of every NFC-e canceled in it, and a list of the orders canceled in that month
  after the cancellation window, with their NFC-e numbers, for the accountant to handle the
  returns.
- **Month:** documents belong to the month of their authorization or cancellation, in the
  establishment's time zone.
- **Current month:** the current month can be downloaded at any time and is marked partial.
- **Excluded:** `Pending`, `In contingency`, `Rejected` and `No invoice` orders have no XML and are
  not in the archive.
- **Format:** one ZIP file per month.
- **Retention:** Scoops keeps every XML for at least five years from the first day of the year
  after its issue, even after a downgrade, a block or Billing's operational disposal. The Manager
  downloads the archives in `Fiscal` until the disposal; while the account is blocked this is an
  explicit exception to Billing's no-export rule (Billing PRQ-13). Before the disposal, Billing
  warns the Manager to download the archives. At the disposal, the XML files move to Billing's
  segregated tax archive (Billing PRQ-14), where authorized Scoops staff deliver them on request of
  the establishment or its accountant and delete them at the end of the period. Source-based inference: the issuer
  must keep the XML for the period set by tax law (Ajuste SINIEF 19/2016 and LC 123/2006,
  art. 26), which follows the five-year assessment and collection periods of the CTN.

#### Experience

- **Tab:** `XML files` lists the months that have documents, newest first, each with the number
  of authorized and canceled documents, the number of orders canceled after the window, and
  `Download ZIP`; the current month is marked `Partial`.
- **Empty state:** explains that the monthly files appear after the first NFC-e is authorized.
- **Feedback:** the download shows progress and a retryable error.
- **Responsiveness and accessibility:** the list works on mobile with labeled buttons, and each
  download button names its month.

---

## 6. Product Dependency Graph

An edge `A --> B` means B consumes a product capability or authoritative fact provided by A.

```mermaid
flowchart LR
    Identity["Identity module"]
    Billing["Billing module"]
    PDV["PDV module"]
    MRP["MRP module"]
    Provider["Invoicing provider"]
    R01["PRQ-01 Fiscal area and access"]
    R02["PRQ-02 Issuer setup"]
    R03["PRQ-03 Tax profiles"]
    R04["PRQ-04 Product tax data"]
    R05["PRQ-05 Identification and eligibility"]
    R06["PRQ-06 Invoice issuance"]
    R07["PRQ-07 Invoice cancellation"]
    R08["PRQ-08 Entitlement and obligations"]
    R09["PRQ-09 Monthly XML archive"]

    Identity --> R01
    Billing --> R01
    Billing --> R02
    Billing --> R08
    Provider --> R02
    Provider --> R06
    Provider --> R07
    PDV --> R05
    PDV --> R06
    PDV --> R07
    MRP --> R04
    R01 --> R02
    R01 --> R03
    R01 --> R04
    R01 --> R06
    R01 --> R07
    R01 --> R09
    R02 --> R03
    R02 --> R05
    R02 --> R06
    R02 --> R07
    R02 --> R08
    R03 --> R04
    R03 --> MRP
    R04 --> R01
    R04 --> R06
    R04 --> R08
    R04 --> PDV
    R04 --> MRP
    R05 --> R06
    R05 --> PDV
    R06 --> R07
    R06 --> R09
    R06 --> PDV
    R06 --> Billing
    R09 --> Billing
    R07 --> R09
    R07 --> PDV
    R08 --> R01
    R08 --> R04
    R08 --> R05
    R08 --> R06
    R08 --> R07
    R08 --> R09
    R08 --> PDV
```

PDV provides the registered-order fact, order snapshot, sale type, buyer identification and
canceled-order fact; it applies the identification rules and the sale blocking at checkout, and
shows the invoice status, the `No invoice` reason, the DANFE and the invoicing-off warning. MRP
provides the sellable items and hosts the required registration profile field and the `Tax data`
card. Billing provides the plan and access state and consumes the issued-document facts that meter
the `Scoops Fiscal` quota.

## 7. User Journeys

### Journey A — Manager turns invoicing on

1. The Manager of a `Scoops Fiscal` establishment opens `Fiscal`, which starts on `Issuer`.
2. The system shows `Invoicing off` and lists what is missing.
3. The Manager selects the state, enters the state registration and chooses the tax regime.
4. The Manager uploads the A1 certificate and types its password.
5. The Manager enters the CSC token and reviews the NFC-e series and next number.
6. Each field saves when the Manager leaves it, and the system validates:
   - Success: the field is saved; once every item is valid and the provider accepts the issuer,
     the setup is complete.
   - Failure: the field shows its error, such as an unsupported regime, a wrong certificate
     password or a certificate of another CNPJ, and the setup stays incomplete.
7. If products still lack a profile, the pill reads `Invoicing off · N products without a tax
   profile`, and the Manager classifies them as in Journeys B and C.
8. When the last product is classified, the pill changes to `Invoicing active`, and orders
   registered from then on are invoiced.
9. The journey ends.

### Journey B — Manager records the accountant's tax profiles

1. The Manager opens `Tax profiles`, which shows the empty state and `New profile`.
2. The Manager creates a profile, such as `Ice cream`, with the NCM, the CEST when the NCM needs
   one, CFOP, CSOSN, origin, PIS and COFINS codes the accountant supplied, and the IBS/CBS codes
   when known.
3. The system validates:
   - Success: the profile is listed as complete, or as incomplete with its missing codes.
   - Failure: a duplicate name, an NCM not in the official table, a missing CEST, or a CSOSN and
     CFOP that cannot be combined is shown beside its field, and the dialog keeps the entered
     values.
4. The Manager repeats the steps for other treatments, such as `Açaí` and `Soft drink (resale)`.
5. The journey ends.

### Journey C — Manager classifies the catalog in bulk

1. The Manager opens `Products` and applies the `No tax profile` filter.
2. The Manager selects the products of one treatment and chooses `Assign tax profile`.
3. The system lists the profiles; the Manager searches by name or NCM and chooses one.
4. The Manager confirms:
   - Success: the profile is assigned, skipped products are counted, and the filtered list
     refreshes.
   - Failure: nothing changes and the selection is kept for a retry.
5. The Manager repeats the steps for the other treatments.
6. The journey ends when the `No tax profile` filter returns no products.

### Journey D — Manager registers a product on Scoops Fiscal

1. The Manager registers a Portion, a Resale or a paid Accompaniment in MRP.
2. The `Tax data` section requires a tax profile.
3. The Manager picks one and registers the product:
   - Success: the product is created with its profile and can be sold.
   - Failure: a missing profile is shown beside the field and nothing is saved.
4. Later, the Manager can change the profile in the product's `Tax data` card.
5. The journey ends.

### Journey E — Operator sells at the counter

1. With invoicing active, the Operator assembles the cart in PDV; the sale type stays
   `Counter sale`.
2. If the buyer asks, the Operator types their CPF; an invalid number blocks registration until it
   is fixed or removed. A CNPJ makes the order `No invoice` as a company buyer, and the cart says so
   before registration.
3. The Operator registers the order, and PDV confirms registration at once.
4. The system issues the NFC-e, the status changes from `Pending` to `Authorized` on screen, and
   the DANFE prints automatically.
5. If the buyer declined the receipt, the Operator had turned off `Print receipt`, and nothing
   prints.
6. The journey ends.

### Journey F — Operator registers a remote order

1. With invoicing active, the Operator assembles a phone or delivery order and selects
   `Remote order`, then `Delivery` or `Pickup`.
2. The cart requires the buyer's CPF or CNPJ and address.
3. The Operator fills them in, and the system validates:
   - Success: the order can be registered.
   - Failure: errors appear beside each field and registration stays blocked.
4. The Operator registers the order, and the system issues an identified NFC-e as in Journey E.
5. In a state that does not accept NFC-e for delivery, a `Delivery` order instead shows
   `No invoice` with the reason, and the cart had stated it before registration.
6. The journey ends.

### Journey G — Counter sale at or above the state limit

1. The Operator assembles a large counter order whose total reaches the issuer state's limit.
2. The cart marks the CPF or CNPJ field required and states the limit.
3. The Operator types the buyer's number and registers the order.
4. The system issues an identified NFC-e as in Journey E.
5. The journey ends.

### Journey H — Product that lost its tax profile

1. A profile becomes incomplete, for example on the IBS/CBS date, while invoicing is active.
2. The `Fiscal` pill reads `Invoicing active · N products blocked from sale`.
3. In PDV, the affected products show `No tax profile` and are disabled.
4. An Operator sees that a Manager must fix it.
5. A Manager selects the product's card, chooses a complete profile in the assign dialog, or
   completes the profile in `Tax profiles`.
6. The products become sellable again.
7. The journey ends.

### Journey I — Invoice is rejected and a Manager retries

1. SEFAZ rejects an order's invoice.
2. The order stays registered; its invoice shows `Rejected` and the reason.
3. A Manager corrects the cause, such as the issuer setup or a tax profile.
4. The Manager selects `Issue again`.
5. The system issues the document for the same order:
   - Success: the invoice becomes `Authorized`.
   - Failure: it stays `Rejected` with the new reason.
6. Numbers left unused by the rejection are voided automatically by the 10th of the next month
   where the state still requires it.
7. The journey ends.

### Journey J — SEFAZ is unavailable

1. The Operator registers an order while SEFAZ is unavailable.
2. The provider issues the NFC-e in offline contingency, the invoice shows `In contingency`, and
   the contingency DANFE prints automatically, even if `Print receipt` was turned off.
3. When SEFAZ is available again, the system transmits the document automatically:
   - Success: the invoice becomes `Authorized`.
   - Failure: it becomes `Rejected` and continues as Journey I.
4. If a normal document was also authorized for the same order, the system cancels the extra one
   by substitution.
5. The journey ends.

### Journey K — Manager cancels an invoiced order within the window

1. The Manager cancels an order with an authorized NFC-e in PDV.
2. The confirmation dialog states that the NFC-e will be canceled.
3. After the order cancellation succeeds, the system cancels the document:
   - Success: the invoice shows `Canceled`.
   - Failure: the order stays canceled, the invoice shows `Cancellation rejected` with the
     reason, and the Manager can select `Try again` while the window is open.
4. The journey ends.

### Journey L — Manager cancels an invoiced order after the window

1. The Manager cancels an order whose NFC-e is past the legal cancellation window.
2. The confirmation dialog states that the NFC-e will stay authorized and that the return must be
   handled with the accountant.
3. The order is canceled; the invoice stays `Authorized` with the window-closed notice, its XML
   remains available, and the order is listed in the month's archive for the accountant.
4. The journey ends.

### Journey M — Selling while invoicing is off

1. A `Scoops Fiscal` establishment has an incomplete issuer setup or unclassified products.
2. PDV `New sale` warns that sales are not being documented; Managers see what is missing and a
   link to `Fiscal`, and Operators are asked to tell a Manager.
3. Orders are registered as usual, without invoices and without sale blocking.
4. After invoicing becomes active, only orders registered from then on are invoiced.
5. The journey ends.

### Journey N — Manager tries to remove a profile in use

1. The Manager selects `Remove` on a profile used by products.
2. The system refuses, states how many products use the profile and links to `Products`
   filtered by it.
3. The Manager follows the link and assigns another profile to those products, as in Journey C.
4. Back on `Tax profiles`, the profile is unused, and the Manager removes it after confirmation.
5. The journey ends.

### Journey O — Manager downloads the month's XML files

1. At the start of a month, the Manager opens `XML files`.
2. The system lists the months with documents, the current one marked `Partial`.
3. The Manager selects `Download ZIP` for the previous month:
   - Success: the ZIP with the month's authorized and cancellation XMLs and the list of orders
     canceled after the window is saved.
   - Failure: an error is shown and the Manager can retry.
4. The Manager sends the file to the accountant outside Scoops.
5. The journey ends.

### Journey P — Invoicing after a Billing block or downgrade

1. The establishment's subscription is blocked or leaves `Scoops Fiscal`.
2. The system stops issuing and retrying invoices, and still transmits contingency documents and
   voids unused numbers.
3. A Manager opens an order that has a document, prints its DANFE or downloads its XML, or
   downloads a month's archive from `XML files`.
4. If the sale must be undone within the window, the Manager cancels the order, and the journey
   continues as Journey K.
5. The journey ends.

## 8. Out of Scope

- A customer registry: buyer identification is stored only with its note and never reused.
- NF-e (model 55), including company buyers who need an NF-e and interstate sales.
- Return documents after the cancellation window; the accountant handles the return.
- Invoicing for establishments under Lucro Presumido or Lucro Real.
- Tax calculation of any kind, including ICMS, ICMS-ST, PIS, COFINS, IBS and CBS values or rates.
- Automatic suggestion of NCM, CEST, CFOP, CSOSN or tax profiles.
- Linking tax profiles to categories so that products inherit them.
- Invoicing orders after registration when invoicing was inactive or the order was `No invoice`,
  including mass issuance for a period.
- Manual invoices not tied to a registered order, and documents for operations other than PDV
  sales, such as transfers or production.
- Correction letters and manual voiding of number ranges.
- Electronic delivery of the DANFE or XML to the buyer, and automatic monthly email of XML files
  to the accountant.
- Fiscal reports, and every export other than the single-invoice XML and the monthly XML
  archive.
- Importing suppliers' invoices.
- SAT and other state-specific fiscal devices.
- Spreadsheet import or export of tax profiles and product tax data.
- A change history of tax profiles and product tax data; issued documents retain what was sent.

### Discarded during definition

- **Fiscal rules split across PDV and MRP:** replaced by one Tax module that owns the issuer,
  profiles, classification, issuance, cancellation and XML files, because the next tax change
  would otherwise touch three PRDs.
- **Name `Fiscal` or `Invoicing` for the module:** discarded; `Fiscal` is ambiguous in English and
  `Invoicing` collides with Billing's own NFS-e. The interface still says `Fiscal`.
- **Classification screens inside the MRP product list:** replaced by a `Products` tab in the
  `Fiscal` area, with the `Tax data` card kept on the MRP product page.
- **Separate `Fiscal settings` page with profiles linked from Products:** replaced by one
  `Fiscal` area with pill tabs.
- **Previous rule — no customer data on any note:** replaced by an optional CPF or CNPJ on request,
  required for remote orders and for sales at or above the state limit, because Ajuste SINIEF
  19/2016 requires identification when the buyer asks and Ajuste SINIEF 9/2026 requires it for
  non-face-to-face sales.
- **Previous rule — remote orders and above-limit sales marked `No invoice`:** replaced by
  identified NFC-e, because micro and small companies must document every sale and a second
  system would be the only alternative.
- **CPF saved as a reusable customer:** discarded because it reintroduces customer registration.
- **NF-e for company buyers or for delivery in states that refuse NFC-e:** discarded because it
  brings back the whole NF-e flow for edge cases; those deliveries are `No invoice` with the reason.
- **Ignoring states that refuse NFC-e for delivery and letting SEFAZ reject the note:**
  discarded because the shop would learn the reason only after the sale.
- **Recording the sale type through the sales channel:** discarded because channels are pricing
  rules and would make Tax depend on PDV's price configuration.
- **A per-sale `Issue invoice` switch, as in Saipos:** discarded because no reason would be
  recorded and forgotten switches would leave sales undocumented.
- **Previous rule — sell products without tax data and hold their invoices:** replaced by blocking
  their sale, because the NFC-e must be authorized at the sale and a note issued hours later is
  rejected or misdated.
- **Turning invoicing on as soon as the issuer is valid:** discarded because every unclassified
  product would stop selling at once.
- **A grace period for unclassified products:** discarded because those sales would still get late
  notes.
- **Turning invoicing off for the whole shop when one product loses its profile:** discarded
  because one table update could stop every note.
- **Previous rule — optional profile at registration:** replaced by a required profile, because
  an optional one only creates products that cannot be sold.
- **NCM and CEST on each product:** replaced by NCM and CEST in the profile, because an ice cream
  shop has few NCMs and the same codes would be typed dozens of times.
- **A profile NCM with per-product overrides:** discarded because it creates two places for the
  same data.
- **Every tax code on every product, or establishment-wide defaults with overrides:** discarded
  because own-production and bought-in ICMS-ST products need different codes.
- **Tax data on free accompaniments or on ingredients:** discarded because they are never
  invoiced separately and a missing profile on a free topping would block the sale.
- **Tax data visible on `Scoops Completo`:** discarded because no invoice is issued there.
- **NCM checked by format only, or only warned when unknown:** discarded because a nonexistent NCM
  is SEFAZ's most common rejection.
- **Previous rule — CEST only under ICMS-ST, every CSOSN of the Simples table, any `5xxx` CFOP and
  optional origin for MEI:** replaced by the codes the NFC-e actually accepts, because the others
  are rejected by SEFAZ.
- **Leaving IBS/CBS out until the reform date is confirmed, or requiring it at once:** discarded;
  invoices would be rejected from the mandatory date, or Managers would fill codes not yet needed.
- **A default profile for every new product:** discarded because it would silently assign a tax
  treatment the Manager never chose.
- **Deleting a profile in use, or replacing it during deletion:** discarded for a refused deletion
  plus bulk assignment, so no destructive action blocks sales by accident.
- **Interstate CFOP `6xxx`:** discarded because interstate sales are out of scope.
- **All tax regimes from the start:** postponed; Lucro Presumido and Lucro Real need CST codes and
  more ICMS fields while the provider's tax calculation is unconfirmed.
- **Simples Nacional without MEI:** discarded because MEI shops that issue voluntarily would be
  turned away.
- **Hidden item codes, or codes the Manager must type:** discarded for a generated code the
  Manager may replace, so invoices work at once and can match the accountant's codes.
- **No barcode, or a required barcode for Resale:** discarded for an optional, validated barcode
  with `SEM GTIN` only for products without one.
- **A separate Fiscal tab on the MRP product page:** discarded for a `Tax data` card in Settings.
- **Previous rule — automatic return NF-e after the window:** replaced by keeping the NFC-e
  authorized with a notice and listing the order for the accountant, because Scoops issues no
  NF-e.
- **Blocking order cancellation after the window:** discarded because a mistaken sale from the day
  before could not be fixed.
- **Leaving number voiding, substitution and post-window cancellations to the accountant:**
  discarded because they are mechanical and gaps or duplicate notes would go unnoticed.
- **Previous rule — DANFE printed only on request:** replaced by automatic printing with
  `Print receipt` on by default and turned off for buyers who decline, because the law requires the printed receipt by default
  and a contingency note counts as issued only when printed.
- **Negative `Don't print` checkbox:** replaced by `Print receipt` on by default, because an
  unchecked-to-print control forces the Operator to read a double negative at the counter.
- **Always printing with no way to skip:** discarded because it wastes paper when the buyer
  declines the receipt.
- **Single-invoice XML only:** replaced by a monthly ZIP, because collecting files order by order
  does not work for the accountant.
- **Monthly XML email to the accountant:** postponed; it depends on Communication and delivery
  care.
- **Register the order only after the invoice is authorized:** discarded because a provider delay
  would stop the counter; complete data is guaranteed at registration instead.
- **Invoice orders after the setup is completed:** discarded because the documents would be issued
  after the sale, which the law does not allow.
- **Block the PDV until invoicing is active:** discarded because a new subscriber could not sell on
  day one.
- **Hide products without a tax profile:** discarded for showing them disabled with the reason, so
  the Manager can fix them from the sale.

### Risks and assumptions

- **Legal review:** these rules were checked against Ajuste SINIEF 19/2016, Convênio ICMS
  142/2018 and LC 123/2006 on official sites, and against NFC-e technical notes read from a
  third-party copy. The establishment's accountant or the provider must confirm the final codes,
  limits and windows.
- **NFC-e to a CNPJ:** the provider's FAQ said in November 2025 that an NFC-e can no longer be
  issued to a CNPJ buyer, while Ajuste SINIEF 19/2016 requires CPF or CNPJ on request. This PRD
  follows the provider: a CNPJ buyer gets `No invoice` under PRQ-05. If the provider confirms that
  a CNPJ is accepted, the `Company buyer` rule is revisited.
- **Reform date:** the IBS/CBS mandatory date for Simples Nacional and MEI is unconfirmed between
  1 January 2027 and 1 March 2027.
- **PIS and COFINS after 2027:** whether the NFC-e layout keeps the PIS and COFINS situation
  fields for Simples issuers after the reform is unverified.
- **Remote pickup:** whether a remote order picked up at the counter uses the non-face-to-face
  presence indicator is an inference; to be confirmed with an accountant.
- **Late retries:** a `Rejected` note issued again after the sale carries the retry time; how long
  after the sale a retry is acceptable is to be confirmed with an accountant.
- **Address outside the state:** marking such remote orders `No invoice` is an assumption, since
  the NFC-e covers in-state sales only.
- **GTIN rules:** some states may enforce barcodes on resale items; Scoops keeps the barcode
  optional with a reminder.
- **XML retention:** keeping XML files after Billing's operational disposal changes Billing's
  retention rule, which must be aligned.
- **Reference data upkeep:** the NCM, CEST and CFOP tables, the Convênio 142/2018 annexes, the
  accepted codes, the state limits, the delivery rule, the cancellation windows and the voiding
  rule change over time and must be kept current.
- **Provider capabilities:** whether one provider account can hold several establishments,
  whether the issuer's certificate and CSC can be registered through the API, and whether
  automatic voiding and cancellation by substitution are offered, are to be confirmed with Focus
  NFe.
