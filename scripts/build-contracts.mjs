// Builds the client agreement PDFs from pricing.json and the clause text below.
// Usage: node scripts/build-contracts.mjs
// Writes contracts/advisory-agreement.pdf, contracts/development-agreement.pdf and
// contracts/business-associate-agreement.pdf. Rates come from pricing.json so they stay in step with pricing.pdf.
// Requires Node 18+ and a Chromium-based browser (Chrome or Edge). Set CHROME_PATH to override detection.
// These are templates, not legal advice: have a Michigan attorney review them before first use.
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, h2, header, page, printToPdf } from './pdf-common.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'pricing.json'), 'utf8'));
const outDir = join(root, 'contracts');
mkdirSync(outDir, { recursive: true });

// Consultant's legal entity and assumed name (DBA), both filed with Michigan LARA.
const CONSULTANT = 'Midwest Data Works LLC';
const DBA = 'The Data Lab';
const CONSULTANT_SIG = `${CONSULTANT} d/b/a ${DBA}`;
const CONSULTANT_FULL = `${CONSULTANT}, a Michigan limited liability company doing business as ${DBA}`;
const COUNTY = 'Kent County, Michigan';

const extraCss = `
  @page { @bottom-center { content: "Page " counter(page) " of " counter(pages); font: 8pt Calibri, "Segoe UI", Arial, sans-serif; color: #55636c; } }
  body { font-size: 9.8pt; line-height: 1.34; }
  h2 { margin-top: 12px; }
  .intro { margin: 10px 0 4px; }
  .fields { display: grid; grid-template-columns: 150px 1fr; gap: 7px 10px; margin: 6px 0 4px; }
  .fields b { color: var(--accent-dark); }
  .blank { display: inline-block; border-bottom: 1px solid #8a979e; min-width: 220px; height: 1.15em; vertical-align: bottom; }
  .fields .blank { display: block; min-width: 0; }
  .opts { display: grid; gap: 6px; margin: 4px 0 6px; }
  .opt { display: grid; grid-template-columns: 18px 110px 1fr; align-items: baseline; gap: 8px; border: 1px solid var(--rule); border-left: 4px solid var(--accent); border-radius: 5px; padding: 6px 10px; break-inside: avoid; }
  .box { width: 12px; height: 12px; border: 1.5px solid var(--ink); border-radius: 2px; display: inline-block; transform: translateY(2px); }
  .opt .lbl { font-weight: 700; }
  .opt .price { font-weight: 700; color: var(--accent-dark); }
  .lines { margin: 4px 0 2px; }
  .lines div { border-bottom: 1px solid #8a979e; height: 20px; }
  ol.clauses { list-style: none; padding: 0; margin: 0; }
  ol.clauses > li { margin: 0 0 4px; break-inside: avoid-page; }
  .num { font-weight: 700; color: var(--accent-dark); margin-right: 4px; }
  .ttl { font-weight: 700; }
  .caps { font-size: 9.2pt; }
  .sig { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; margin-top: 10px; break-inside: avoid; }
  .sig h3 { margin: 0 0 4px; font-size: 10.5pt; color: var(--accent-dark); text-transform: uppercase; letter-spacing: 0.08em; }
  .sig .row2 { display: grid; grid-template-columns: 100px 1fr; gap: 0 8px; align-items: end; margin-top: 13px; }
  .sig .row2 span:last-child { border-bottom: 1px solid #8a979e; height: 1.2em; }
  .sig .row2 span.fixed { border: 0; height: 1.2em; font-weight: 700; font-size: 9pt; white-space: nowrap; }
  .sigwrap { break-inside: avoid; }
  .note { margin-top: 10px; color: var(--muted); font-size: 8.8pt; }
`;

// Header band reused from the pricing sheet, without the stat tiles.
const head = (title) => header({ name: data.name, title, stats: [], contact: data.contact });

const blank = (w) => `<span class="blank"${w ? ` style="min-width:${w}px"` : ''}></span>`;
const lines = (n) => `<div class="lines">${'<div></div>'.repeat(n)}</div>`;

// Renders numbered sections. Each clause is [title, html] or a bare html string; html is trusted text written here.
let sectionNo = 0;
function section(icon, title, clauses) {
  sectionNo += 1;
  const n = sectionNo;
  const items = clauses.map((c, i) => {
    const [t, body] = Array.isArray(c) ? c : [null, c];
    return `<li><span class="num">${n}.${i + 1}</span>${t ? `<span class="ttl">${t}.</span> ` : ''}${body}</li>`;
  }).join('');
  return `${h2(icon, `${n}. ${esc(title)}`)}<ol class="clauses">${items}</ol>`;
}

// Signature block. A named entity is printed; otherwise the signer writes the entity name in. Signers sign "By" for the entity.
function sigBlock(who, entity, rows) {
  const ent = entity
    ? `<div class="row2"><span>Entity</span><span class="fixed">${esc(entity)}</span></div>`
    : '<div class="row2"><span>Entity</span><span></span></div>';
  return `<div><h3>${who}</h3>${ent}${['By (signature)', 'Name', 'Title', ...rows].map((l) => `<div class="row2"><span>${l}</span><span></span></div>`).join('')}</div>`;
}

function signatures() {
  return `<div class="sigwrap">${h2('award', 'Signatures')}
  <p>By signing below, each party agrees to this Agreement, including the Engagement Selection and Exhibit A, as of the Effective Date. Each signer signs on behalf of the entity named, not individually.</p>
  <div class="sig">${sigBlock('Client', null, ['Date', 'Email for notices'])}${sigBlock('Consultant', CONSULTANT_SIG, ['Date', 'Email for notices'])}</div></div>`;
}

function engagementSelection(track, dev) {
  const opts = track.tiers.map((t) => `<div class="opt"><span class="box"></span><span class="lbl">${esc(t.label)}</span>
    <span><span class="price">${esc(t.price)} ${esc(t.unit)}</span> &middot; ${esc(t.detail)}${t.effective ? ` (${esc(t.effective)})` : ''}${t.label === 'Monthly' ? `<br>Hours per month selected (up to 40): ${blank(60)}` : ''}</span></div>`).join('');
  const fixed = dev ? `<div class="opt"><span class="box"></span><span class="lbl">Fixed price</span>
    <span><span class="price">$${blank(90)}</span> for the scope described below. Unless stated otherwise below, 50% is invoiced at signing and 50% on Acceptance of the final Deliverable.</span></div>` : '';
  return `${h2('chart', 'Engagement Selection')}
  <p>Client selects the following engagement (check one):</p>
  <div class="opts">${opts}${fixed}</div>
  <div class="fields">
    <b>Start Date</b>${blank()}
    <b>Client project contact</b>${blank()}
  </div>
  <p style="margin-top:8px"><b style="color:var(--accent-dark)">Scope and initial focus</b> (what Client wants help with; may be refined by email as the work proceeds${dev ? '; for a fixed-price engagement, list the Deliverables and any payment schedule' : ''}):</p>
  ${lines(dev ? 5 : 4)}`;
}

function agreement(kind) {
  sectionNo = 0;
  const dev = kind === 'development';
  const track = data.tracks.find((t) => (dev ? t.name !== 'Advisory' : t.name === 'Advisory'));
  const title = dev ? 'Development Services Agreement' : 'Advisory Services Agreement';
  const product = dev ? 'Deliverables' : 'Work Product';
  const adHoc = track.tiers.find((t) => t.label === 'Ad hoc');

  const parties = `<p class="intro">This ${title} (the "Agreement") is entered into as of the Effective Date below between
    <b>${esc(CONSULTANT_FULL)}</b> ("Consultant"), and the client named below ("Client"). Client and Consultant are each a "party".</p>
  <div class="fields">
    <b>Client legal name</b>${blank()}
    <b>Address</b>${blank()}
    <b>Effective Date</b>${blank()}
  </div>`;

  const services = dev ? [
    ['Services', 'Consultant will design, build, test and document the data solutions described in the Engagement Selection, which may include platform migrations, data pipelines, data models, quality measures, dashboards, CI/CD and knowledge transfer (the "Services"). The code, configuration, notebooks, documentation and other materials Consultant creates for Client under this Agreement are the "Deliverables".'],
    ['Changes', 'Either party may propose changes to the scope. A change takes effect only when both parties agree to it in writing; email is sufficient. Changes may affect the schedule, the hours required and, for a fixed-price engagement, the price.'],
    ['Client environment', 'Consultant will perform the Services in Client\'s own Azure tenant, Databricks workspace and code repositories, using accounts Client provides. Consultant will not copy Client Data to Consultant\'s own systems or devices unless Client authorizes it in writing.'],
    ['Production', 'Client decides whether and when any Deliverable is promoted to production. Client is responsible for approving production changes, for backups and disaster recovery, and for operating and maintaining Deliverables after handoff.'],
    ['Acceptance', 'Client will review each Deliverable within five (5) business days after Consultant delivers it and will either accept it or give Consultant written notice describing how it materially fails to meet the agreed scope. Consultant will correct any such failure and redeliver, and the review period will restart for the corrected items. A Deliverable is accepted ("Acceptance") when Client accepts it, when the review period ends without such notice, or when Client uses it in production, whichever happens first.'],
    ['Validation and compliance', 'Client is responsible for validating the accuracy of data, measures and reports before relying on them for clinical, financial, billing or regulatory purposes, including any submission to CMS, payers, registries or accreditation bodies. Consultant does not provide legal, regulatory, clinical or medical advice, and Client is responsible for its own compliance determinations.'],
  ] : [
    ['Services', 'Consultant will provide the advisory services described in the Engagement Selection and others Client reasonably requests within that scope, which may include platform strategy, Azure and Databricks architecture guidance, design and code reviews, migration roadmaps, governance and Unity Catalog design, and vendor and tooling evaluations (the "Services"). The reports, diagrams, roadmaps, review notes and other materials Consultant prepares for Client are the "Work Product".'],
    ['Advisory role', 'Consultant acts in an advisory capacity only. Client\'s team is responsible for building, testing, deploying and operating any systems. Client keeps sole authority over, and responsibility for, every decision on whether and how to act on Consultant\'s recommendations.'],
    ['No compliance advice', 'Consultant does not provide legal, regulatory, clinical, billing or medical advice. Recommendations that touch HIPAA, CMS or payer reporting, quality measures or similar obligations are technical input only. Client is responsible for its own compliance determinations and should consult its counsel or compliance staff.'],
    ['Changes', 'Work outside the scope in the Engagement Selection requires both parties\' written agreement; email is sufficient. Hands-on development work is covered by a separate Development Services Agreement.'],
  ];

  const clientResp = [
    ['Cooperation', 'Client will give Consultant timely access to the systems, data, documentation, people and decisions reasonably needed to perform the Services, and will name a project contact who can make decisions for Client.'],
    ['Accounts and access', 'Client will provision named accounts for Consultant with the least privilege needed and multi-factor authentication, and will revoke them when the Agreement ends. Consultant will follow Client\'s reasonable written security and acceptable-use policies that Client provides in advance.'],
    ['Rights to data', 'Client represents that it has all rights, consents and authorizations needed to provide its data, including any patient or member data ("Client Data"), to Consultant for the Services.'],
    ['Client delays', 'Consultant is not responsible for delays or added cost caused by Client\'s failure to meet these responsibilities. Weekly and monthly fees remain due even if Client does not use the hours in a period.'],
    ['Third-party costs', 'Client pays directly for all cloud consumption, software licenses and subscriptions (including Microsoft Azure and Databricks) used in connection with the Services. Consultant will use reasonable efforts to flag work likely to raise those costs significantly, but is not responsible for consumption charges incurred in Client\'s accounts.'],
  ];

  const minimum = dev
    ? `Ad hoc work is billed at ${esc(adHoc.price)} per hour with a two-hour minimum per work request, then in 30-minute increments.`
    : `Ad hoc work is billed at ${esc(adHoc.price)} per hour in one-hour increments, with any part of an hour billed as a full hour.`;
  const fees = [
    ['Fees', `Client will pay the fees for the engagement selected in the Engagement Selection, at the rates shown there. ${minimum}`],
    ['Hour blocks', 'A weekly engagement covers up to 10 hours during the seven days beginning on the Start Date. A monthly engagement covers the number of hours Client selects in the Engagement Selection, up to 40 hours, in each monthly period, beginning on the Start Date and on the same day of each following month. The monthly fee is the number of hours selected multiplied by the monthly engagement\'s hourly rate. Unused hours do not carry over and are not refunded. Work beyond a block\'s cap is scheduled into the next period, or, if Client approves in writing, billed at the ad hoc rate.'],
    ['Invoicing', `Weekly and monthly fees are invoiced in advance at the start of each period. Ad hoc work is invoiced at the end of each calendar month with a summary of hours.${dev ? ' Fixed-price fees are invoiced as stated in the Engagement Selection.' : ''} Invoices are due within fifteen (15) days of the invoice date. Payments are to be made to ${CONSULTANT}.`],
    ['Late payment', 'Overdue amounts bear interest at 1.5% per month or the highest rate allowed by law, whichever is lower. If any amount is more than fifteen (15) days past due, Consultant may suspend the Services after five (5) days\' written notice until the account is paid in full. Client will pay Consultant\'s reasonable costs of collecting overdue amounts, including attorneys\' fees.'],
    ['Disputed invoices', 'Client must notify Consultant in writing of any good-faith invoice dispute, with reasonable detail, within ten (10) days of the invoice date, and must pay the undisputed portion on time. Invoices not disputed within that period are deemed accepted.'],
    ['Expenses and taxes', 'Consultant will not incur reimbursable expenses without Client\'s prior written approval; approved expenses, including travel, are billed at cost. Client is responsible for any sales, use or similar taxes on the Services, other than taxes on Consultant\'s income.'],
    ['Rate changes', 'Consultant may change its rates for future periods with at least thirty (30) days\' written notice. Rates for a period already invoiced do not change.'],
  ];

  const term = [
    ['Term', 'This Agreement begins on the Effective Date and continues until terminated. An ad hoc engagement continues until either party ends it. A weekly engagement ends at the end of its seven-day period unless the parties agree in writing to another week. A monthly engagement renews automatically each month.'],
    ['Termination for convenience', `Either party may end an ad hoc engagement at any time by written notice. Either party may end a monthly engagement with thirty (30) days' written notice; fees for the notice period remain due.${dev ? ' Client may end a fixed-price engagement by written notice and will pay for all work performed up to the termination date, at the ad hoc rate, up to the fixed price.' : ''}`],
    ['Termination for cause', 'Either party may terminate this Agreement by written notice if the other party materially breaches it and does not cure the breach within ten (10) days after written notice (five (5) days for non-payment), or if the other party becomes insolvent, makes an assignment for the benefit of creditors or becomes subject to bankruptcy proceedings. Termination related to the Business Associate Agreement is governed by that agreement.'],
    ['Effect of termination', `Client will pay all fees earned and approved expenses incurred through the effective date of termination. Prepaid weekly and monthly fees are not refundable, except that if Client terminates for Consultant's uncured material breach, Consultant will refund the prepaid fees for the unused part of the current period, pro rata. Once Client has paid all amounts due, Consultant will deliver any ${product.toLowerCase()} in progress. Each party will return or destroy the other's Confidential Information, and Client will revoke Consultant's access.`],
    ['Survival', 'Sections on payment, ownership, confidentiality, protected health information, warranties and disclaimers, limitation of liability, indemnification, disputes and general terms survive termination.'],
  ];

  const ip = [
    ['Client ownership', `Upon Client's payment in full of the fees for the Services under which they were created, Consultant assigns to Client all of Consultant's right, title and interest in the ${product} created specifically for Client. Until then, Client may use the ${product} for internal evaluation only.`],
    ['Consultant Materials', `Consultant keeps all rights in the tools, templates, code libraries, frameworks, methods and know-how it owned before this Agreement or develops independently of it ("Consultant Materials"). To the extent Consultant Materials are included in the ${product}, Consultant grants Client a perpetual, irrevocable, royalty-free, non-exclusive license to use, copy and modify them as part of the ${product} for Client's own business purposes.`],
    ['General knowledge', 'Nothing in this Agreement prevents Consultant from using the general skills, knowledge, ideas and techniques it uses or learns in performing the Services, as long as it does not disclose Client\'s Confidential Information.'],
    ['Third-party components', `Any open-source or third-party components included in the ${product} are licensed under their own terms.`],
    ['Client Data', 'Client Data remains Client\'s property at all times. Consultant gains no rights in Client Data other than to use it to perform the Services.'],
  ];

  const conf = [
    ['Definition', '"Confidential Information" means non-public information a party discloses to the other in connection with this Agreement that is marked confidential or that a reasonable person would understand to be confidential, including Client Data, system designs, security information, pricing and business plans.'],
    ['Obligations', 'The receiving party will use the other party\'s Confidential Information only to perform or receive the Services, will protect it with at least reasonable care, and will disclose it only to its personnel and advisers who need to know it and are bound by confidentiality obligations at least as protective as these.'],
    ['Exclusions', 'Confidential Information does not include information that is or becomes public through no fault of the receiving party, was known to the receiving party without restriction before disclosure, is lawfully received from a third party without restriction, or is independently developed without use of the other party\'s Confidential Information.'],
    ['Required disclosure', 'A party may disclose Confidential Information when required by law or court order, after giving the other party prompt notice (where lawful) and reasonable help in seeking protective treatment.'],
    ['Duration', 'These obligations continue for three (3) years after this Agreement ends, and for as long as the information remains a trade secret. Protected health information is also governed by Section 7 and the Business Associate Agreement, without time limit.'],
    ['Publicity', 'Consultant will not use Client\'s name or logo in marketing or publicly identify Client as a client without Client\'s prior written consent.'],
  ];

  const phi = [
    ['Minimum necessary', 'The parties intend to limit Consultant\'s exposure to protected health information ("PHI") as defined by HIPAA. Where practical, Client will provide de-identified, synthetic or limited data, and in all cases only the minimum necessary for the Services.'],
    ['Business Associate Agreement', 'Before Consultant creates, receives, maintains or transmits any PHI on Client\'s behalf, the parties will sign a Business Associate Agreement, either Consultant\'s form attached as Exhibit A or another form the parties agree on (the "BAA"). Client will not give Consultant access to PHI before the BAA is signed. If Consultant encounters PHI before then, it will stop, notify Client and may suspend the affected work until the BAA is in place.'],
    ['Handling', 'Consultant will access PHI only within Client\'s environment and as permitted by the BAA, and will not store PHI on its own systems or devices.'],
    ['Precedence', 'If this Agreement and the BAA conflict on the handling of PHI, the BAA controls.'],
  ];

  const warranty = dev ? [
    ['Performance', 'Consultant warrants that it will perform the Services in a professional and workmanlike manner consistent with generally accepted industry standards.'],
    ['Defect correction', 'If, within thirty (30) days after Acceptance of a Deliverable, Client reports in writing that the Deliverable does not materially conform to the agreed scope, Consultant will correct the nonconformity at no additional charge, and the time spent will not count against Client\'s hours. This does not cover problems caused by changes made by anyone other than Consultant, changes to source systems, data or third-party platforms, or use outside the agreed scope. This correction is Client\'s sole and exclusive remedy for breach of the warranties in this Section.'],
  ] : [
    ['Performance', 'Consultant warrants that it will perform the Services in a professional and workmanlike manner consistent with generally accepted industry standards. If Client notifies Consultant in writing within thirty (30) days after Services are performed that they did not meet this standard, Consultant will, at its option, re-perform the deficient Services or refund the fees paid for them. This is Client\'s sole and exclusive remedy for breach of this warranty.'],
  ];
  warranty.push(
    ['Authority', 'Each party warrants that it has the authority to enter into this Agreement and that the person signing for it is authorized to do so.'],
    ['Disclaimer', `<span class="caps">EXCEPT AS EXPRESSLY STATED IN THIS AGREEMENT, THE SERVICES AND ${product.toUpperCase()} ARE PROVIDED "AS IS", AND CONSULTANT DISCLAIMS ALL OTHER WARRANTIES, EXPRESS OR IMPLIED, INCLUDING WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT. CONSULTANT DOES NOT GUARANTEE ANY PARTICULAR RESULT, COST SAVING, PERFORMANCE LEVEL OR REGULATORY OUTCOME, OR THAT ${dev ? 'DELIVERABLES WILL BE ERROR-FREE OR' : 'ANY RECOMMENDATION WILL BE SUITABLE FOR CLIENT OR'} THAT THIRD-PARTY PLATFORMS, INCLUDING MICROSOFT AZURE AND DATABRICKS, WILL BE AVAILABLE OR UNCHANGED.</span>`],
  );

  const liability = [
    ['No indirect damages', '<span class="caps">NEITHER PARTY WILL BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY OR PUNITIVE DAMAGES, OR FOR LOST PROFITS, REVENUE, DATA OR BUSINESS OPPORTUNITY, ARISING OUT OF THIS AGREEMENT, EVEN IF ADVISED OF THEIR POSSIBILITY.</span>'],
    ['Cap', '<span class="caps">EACH PARTY\'S TOTAL LIABILITY ARISING OUT OF OR RELATING TO THIS AGREEMENT, INCLUDING THE BAA, UNDER ANY THEORY, WILL NOT EXCEED THE FEES PAID BY CLIENT UNDER THIS AGREEMENT IN THE SIX (6) MONTHS BEFORE THE EVENT GIVING RISE TO THE CLAIM.</span>'],
    ['Exceptions', 'The limits in this Section do not apply to Client\'s obligation to pay fees, or to a party\'s fraud or willful misconduct.'],
    ['Data', 'Client is responsible for maintaining backups of its data and systems. Consultant is not liable for loss or corruption of data that Client\'s backups would have allowed Client to restore.'],
    ['Basis of the bargain', 'The parties agree that these limits are a fair allocation of risk and an essential basis of the fees.'],
  ];

  const indemnity = [
    ['By Client', `Client will defend and indemnify Consultant against third-party claims, and resulting losses, damages and reasonable attorneys' fees, arising from (a) Client Data or Client's instructions, (b) Client's use, modification or deployment of the ${product} or of Consultant's recommendations, including in clinical, billing or regulatory processes, or (c) Client's violation of law.`],
    ['By Consultant', `Consultant will defend and indemnify Client against third-party claims, and resulting losses, damages and reasonable attorneys' fees, to the extent caused by Consultant's willful misconduct or by a claim that ${product} created by Consultant infringe a third party's U.S. intellectual property rights, excluding claims arising from Client materials, third-party or open-source components, or modifications not made by Consultant.`],
    ['Procedure', 'The party seeking indemnity must notify the other promptly in writing, let the other control the defense and settlement (no settlement may impose obligations on the indemnified party without its consent), and provide reasonable cooperation. Indemnity obligations are subject to Section 9.'],
  ];

  const relationship = [
    ['Independent contractor', 'Consultant is an independent contractor, not an employee, partner or agent of Client. Consultant controls the means, methods and schedule of its work, supplies its own equipment, is responsible for its own taxes and insurance, and is not eligible for Client\'s employee benefits. Neither party can bind the other.'],
    ['Limited liability entity', `Consultant is ${CONSULTANT}, a limited liability company. Client's claims arising out of this Agreement may be brought only against ${CONSULTANT}, and not against its members, managers, employees or agents individually.`],
    ['Non-exclusive', 'Consultant may provide services to other clients, including healthcare organizations, as long as it complies with its confidentiality obligations.'],
  ];

  const disputes = [
    ['Governing law', 'This Agreement is governed by the laws of the State of Michigan, without regard to its conflict-of-laws rules.'],
    ['Negotiation first', 'Before starting a lawsuit, the parties will try in good faith to resolve any dispute through discussion between decision-makers for thirty (30) days. This does not apply to collection of unpaid fees or to requests for urgent injunctive relief.'],
    ['Venue', `The state and federal courts located in ${COUNTY} have exclusive jurisdiction over any dispute arising out of this Agreement, and each party consents to their jurisdiction. The prevailing party in any action is entitled to recover its reasonable attorneys' fees and costs.`],
    ['Jury waiver and time limit', '<span class="caps">EACH PARTY WAIVES ITS RIGHT TO A JURY TRIAL TO THE EXTENT PERMITTED BY LAW.</span> Any claim arising out of this Agreement, other than for unpaid fees, must be brought within one (1) year after the claim arises.'],
  ];

  const general = [
    ['Entire agreement', 'This Agreement, including the Engagement Selection and, once signed, the BAA, is the entire agreement between the parties on its subject and replaces all prior proposals and understandings. Terms in any Client purchase order, vendor portal or invoice-processing system have no effect, even if accepted electronically.'],
    ['Amendments and waivers', 'Except for scope and schedule changes agreed by email under Section 1, this Agreement may be changed only in a writing signed by both parties. A failure to enforce a provision is not a waiver of it.'],
    ['Assignment', 'Neither party may assign this Agreement without the other\'s written consent, except to a successor in a merger or sale of substantially all of its business that assumes this Agreement in writing.'],
    ['Force majeure', 'Neither party is liable for delays caused by events beyond its reasonable control, such as outages of third-party platforms, natural disasters, illness or government action, other than delays in paying money.'],
    ['Notices', 'Notices under this Agreement must be in writing and may be sent by email to the addresses in the signature block, effective when sent, or by mail to a party\'s address. Either party may update its notice address by notice.'],
    ['Severability', 'If any provision is held unenforceable, it will be enforced to the maximum extent permitted and the rest of this Agreement remains in effect.'],
    ['Counterparts and e-signatures', 'This Agreement may be signed in counterparts and by electronic signature, each of which is treated as an original.'],
  ];

  const body = `${head(title)}
  <main>
  ${parties}
  ${engagementSelection(track, dev)}
  ${section(dev ? 'code' : 'user', 'Services', services)}
  ${section('building', 'Client Responsibilities', clientResp)}
  ${section('chart', 'Fees and Payment', fees)}
  ${section('layers', 'Term and Termination', term)}
  ${section('cap', 'Ownership', ip)}
  ${section('check', 'Confidentiality', conf)}
  ${section('check', 'Protected Health Information', phi)}
  ${section('award', 'Warranties', warranty)}
  ${section('layers', 'Limitation of Liability', liability)}
  ${section('check', 'Indemnification', indemnity)}
  ${section('user', 'Relationship', relationship)}
  ${section('building', 'Disputes', disputes)}
  ${section('layers', 'General', general)}
  ${signatures()}
  <p class="note">Exhibit A: Business Associate Agreement (separate document, signed before any PHI is shared). Questions? <a href="mailto:${esc(data.contact.email)}">${esc(data.contact.email)}</a></p>
  </main>`;

  printToPdf(page(`${data.name} - ${title}`, body, extraCss), join(outDir, `${kind}-agreement.pdf`));
}

function baa() {
  sectionNo = 0;
  const title = 'Business Associate Agreement';
  const body = `${head(`Exhibit A · ${title}`)}
  <main>
  <p class="intro">This ${title} (the "BAA") is entered into as of the BAA Effective Date below between <b>${esc(CONSULTANT_FULL)}</b> ("Business Associate"),
  and the client named below ("Client"), and supplements the Advisory or Development Services Agreement between them (the "Agreement").
  Client is a covered entity, or a business associate of a covered entity, under HIPAA. If Client is itself a business associate, Business Associate acts as its subcontractor
  and the obligations below apply accordingly.</p>
  <div class="fields">
    <b>Client legal name</b>${blank()}
    <b>Agreement it supplements</b><span><span class="box"></span> Advisory &nbsp;&nbsp; <span class="box"></span> Development &nbsp;&nbsp; dated <span class="blank" style="display:inline-block;min-width:140px"></span></span>
    <b>BAA Effective Date</b>${blank()}
  </div>
  ${section('layers', 'Definitions', [
    'Terms used but not defined in this BAA, such as Breach, Data Aggregation, Designated Record Set, Disclosure, Health Care Operations, Individual, Minimum Necessary, Required By Law, Secretary, Security Incident, Subcontractor, Unsecured Protected Health Information and Use, have the meanings given in the HIPAA Rules.',
    '"HIPAA Rules" means the Privacy, Security, Breach Notification and Enforcement Rules at 45 C.F.R. Parts 160 and 164, as amended, including by the HITECH Act.',
    '"Protected Health Information" or "PHI" has the meaning given in 45 C.F.R. 160.103, limited to information Business Associate creates, receives, maintains or transmits on behalf of Client.',
  ])}
  ${section('check', 'Obligations of Business Associate', [
    'Business Associate will not use or disclose PHI other than as permitted or required by this BAA or as Required By Law.',
    'Business Associate will use appropriate safeguards, and comply with Subpart C of 45 C.F.R. Part 164 with respect to electronic PHI, to prevent use or disclosure of PHI other than as provided by this BAA. Business Associate will access PHI only within Client\'s systems and will not store PHI on its own systems or devices unless Client authorizes it in writing.',
    'Business Associate will report to Client any use or disclosure of PHI not provided for by this BAA of which it becomes aware, including Breaches of Unsecured PHI as required by 45 C.F.R. 164.410 and any Security Incident of which it becomes aware, without unreasonable delay and in no case later than ten (10) business days after discovery. The report will include the information required by 45 C.F.R. 164.410(c) to the extent available, supplemented as it becomes available.',
    'The parties agree that this Section is notice of, and no further report is required for, unsuccessful Security Incidents such as pings, port scans, denied log-in attempts and similar events that do not result in unauthorized access, use or disclosure of PHI.',
    'In accordance with 45 C.F.R. 164.502(e)(1)(ii) and 164.308(b)(2), Business Associate will ensure that any Subcontractors that create, receive, maintain or transmit PHI on its behalf agree in writing to the same restrictions, conditions and requirements that apply to Business Associate. Business Associate will not use Subcontractors for PHI without Client\'s prior written consent.',
    'Within fifteen (15) business days of Client\'s request, Business Associate will make available PHI in a Designated Record Set as necessary for Client to meet its obligations under 45 C.F.R. 164.524, make any amendment to such PHI that Client directs under 45 C.F.R. 164.526, and provide the information required for Client to give an accounting of disclosures under 45 C.F.R. 164.528. Business Associate will forward to Client any such request it receives directly from an Individual.',
    'To the extent Business Associate carries out any of Client\'s obligations under Subpart E of 45 C.F.R. Part 164, it will comply with the requirements of Subpart E that apply to Client in performing them.',
    'Business Associate will make its internal practices, books and records relating to PHI available to the Secretary for purposes of determining compliance with the HIPAA Rules.',
  ])}
  ${section('user', 'Permitted Uses and Disclosures', [
    'Business Associate may use and disclose PHI only as necessary to perform the services set out in the Agreement, and only in a manner that would not violate Subpart E of 45 C.F.R. Part 164 if done by Client.',
    'Business Associate will request, use and disclose only the Minimum Necessary PHI, consistent with Client\'s minimum necessary policies and procedures.',
    'Business Associate may use and disclose PHI as Required By Law, and may use PHI for its proper management and administration or to carry out its legal responsibilities, and may disclose it for those purposes only if the disclosure is Required By Law or Business Associate obtains reasonable assurances as described in 45 C.F.R. 164.504(e)(4).',
    'Business Associate will not de-identify PHI, use PHI for Data Aggregation, or sell or market PHI, except as Client directs in writing and the HIPAA Rules allow.',
  ])}
  ${section('building', 'Obligations of Client', [
    'Client will notify Business Associate of any limitation in its notice of privacy practices, any change in or revocation of an Individual\'s permission, and any restriction on the use or disclosure of PHI that Client has agreed to, to the extent it may affect Business Associate\'s use or disclosure of PHI.',
    'Client will not ask Business Associate to use or disclose PHI in any manner that would not be permissible under Subpart E of 45 C.F.R. Part 164 if done by Client.',
    'Client will provide only the Minimum Necessary PHI, and will use de-identified or limited data where practical.',
  ])}
  ${section('chart', 'Term and Termination', [
    'This BAA begins on the BAA Effective Date and ends when the Agreement ends and all PHI has been returned or destroyed as provided below.',
    'If Client determines that Business Associate has violated a material term of this BAA, Client may give written notice describing the violation. If Business Associate does not cure it within thirty (30) days, Client may terminate this BAA and the Agreement.',
    'When this BAA ends, Business Associate will return to Client or destroy all PHI it still maintains in any form, and will keep no copies. If return or destruction is infeasible, Business Associate will extend the protections of this BAA to that PHI and limit further use and disclosure to the purposes that make return or destruction infeasible, for as long as it maintains the PHI.',
    'Business Associate\'s obligations under this Section survive termination.',
  ])}
  ${section('layers', 'Miscellaneous', [
    'A reference in this BAA to a section of the HIPAA Rules means the section as in effect or as amended. The parties will amend this BAA as necessary for compliance with changes to the HIPAA Rules.',
    'Any ambiguity in this BAA will be resolved to permit compliance with the HIPAA Rules. If this BAA conflicts with the Agreement on the handling of PHI, this BAA controls; otherwise the Agreement, including its limitation of liability, governing law and dispute terms, applies.',
    'Nothing in this BAA gives any rights or remedies to anyone other than the parties.',
  ])}
  <div class="sigwrap">${h2('award', 'Signatures')}
  <div class="sig">${sigBlock('Client', null, ['Date'])}${sigBlock('Business Associate', CONSULTANT_SIG, ['Date'])}</div></div>
  </main>`;

  printToPdf(page(`${data.name} - ${title}`, body, extraCss), join(outDir, 'business-associate-agreement.pdf'));
}

agreement('advisory');
agreement('development');
baa();
