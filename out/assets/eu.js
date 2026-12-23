(function(){
  'use strict';

  var el = document.getElementById('eu-data');
  if (!el || !el.textContent) return;
  var EU;
  try { EU = JSON.parse(el.textContent); } catch (e) { return; }
  if (!EU || !EU.budget || !EU.parties) return;

  var A = (typeof window !== 'undefined' && window.AER) ? window.AER : null;
  if (!A) return;

  var esc = A.esc;
  var fmtC = A.fmtEurCompact;
  var fmtE = A.fmtEurExact;
  var fmtP = A.fmtPct;
  var arr = A.arr;
  var tbl = A.table;

  function isNl(){ return A.getLang ? A.getLang() === 'nl' : false; }

  function mShort(m){ return m == null ? 'n/a' : fmtC(m * 1e6); }
  function mExact(m){ return m == null ? 'n/a' : fmtE(Math.round(m * 1e6)); }
  function nfInt(x){ return x == null ? 'n/a' : new Intl.NumberFormat('en-GB').format(x); }

  function safeUrl(u){
    if (typeof u !== 'string') return null;
    var s = u.trim();
    return /^https?:\/\//i.test(s) ? s : null;
  }

  function orgLinks(obj, labelHtml, opts){
    var o = obj || {};
    var opt = opts || {};
    var tr = safeUrl(o.tr_url);
    var web = safeUrl(o.website_url);
    var appf = safeUrl(o.appf_url);
    var primary = tr || web || appf;
    var nameHtml = primary
      ? '<a class="org-name-link" href="' + esc(primary) + '" target="_blank" rel="noopener noreferrer">' + labelHtml + '</a>'
      : (opt.noBold ? labelHtml : '<b>' + labelHtml + '</b>');
    var chips = [];
    if (tr) {
      chips.push('<a class="org-chip tr" href="' + esc(tr) + '" target="_blank" rel="noopener noreferrer" title="' + esc(isNl() ? 'EU-Transparantieregister' : 'EU Transparency Register') + '">TR ↗</a>');
    }
    if (web) {
      chips.push('<a class="org-chip web" href="' + esc(web) + '" target="_blank" rel="noopener noreferrer" title="' + esc(isNl() ? 'Officiële website' : 'Official website') + '">web ↗</a>');
    }
    if (appf && (!tr || opt.showAppf)) {
      chips.push('<a class="org-chip appf" href="' + esc(appf) + '" target="_blank" rel="noopener noreferrer" title="' + esc(isNl() ? 'APPF-register' : 'APPF statutory register') + '">APPF ↗</a>');
    }
    return nameHtml + (chips.length ? '<span class="org-links">' + chips.join('') + '</span>' : '');
  }

  function oeilChip(url, label){
    var u = safeUrl(url);
    if (!u) return '';
    return '<a class="org-chip oeil" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" title="' + esc(isNl() ? 'EP Wetgevingsobservatorium (OEIL)' : 'EP Legislative Observatory (OEIL)') + '">' + esc(label || 'OEIL ↗') + '</a>';
  }

  function eurlexChip(url, label){
    var u = safeUrl(url);
    if (!u) return '';
    return '<a class="org-chip eurlex" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" title="EUR-Lex Official Text">' + esc(label || 'EUR-Lex ↗') + '</a>';
  }

  var MS_NAMES = {
    AT: ['Austria', 'Oostenrijk'], BE: ['Belgium', 'België'], BG: ['Bulgaria', 'Bulgarije'],
    HR: ['Croatia', 'Kroatië'], CY: ['Cyprus', 'Cyprus'], CZ: ['Czechia', 'Tsjechië'],
    DK: ['Denmark', 'Denemarken'], EE: ['Estonia', 'Estland'], FI: ['Finland', 'Finland'],
    FR: ['France', 'Frankrijk'], DE: ['Germany', 'Duitsland'], EL: ['Greece', 'Griekenland'],
    HU: ['Hungary', 'Hongarije'], IE: ['Ireland', 'Ierland'], IT: ['Italy', 'Italië'],
    LV: ['Latvia', 'Letland'], LT: ['Lithuania', 'Litouwen'], LU: ['Luxembourg', 'Luxemburg'],
    MT: ['Malta', 'Malta'], NL: ['Netherlands', 'Nederland'], PL: ['Poland', 'Polen'],
    PT: ['Portugal', 'Portugal'], RO: ['Romania', 'Roemenië'], SK: ['Slovakia', 'Slowakije'],
    SI: ['Slovenia', 'Slovenië'], ES: ['Spain', 'Spanje'], SE: ['Sweden', 'Zweden']
  };
  function msName(code){
    var p = MS_NAMES[code];
    return p ? (isNl() ? p[1] : p[0]) : code;
  }

  /* ---------- Masthead sources & footer ---------- */
  A.renderSourcesStrip('eu-srcstrip', EU.sources || []);
  var foot = document.getElementById('eu-foot');
  if (foot) {
    foot.textContent = 'European Union ledger · ' + (EU.sources || []).length + ' official sources · ' +
      (EU.generated_at || '') + ' · no network requests';
  }

  /* ---------- Bilingual dictionary & glossary ---------- */
  if (A.registerGlossary) {
    A.registerGlossary({
      eu_ceiling_paid: {
        en: { term: 'Ceiling vs. Final Paid (EP Grants)', body: 'The European Parliament publishes a maximum awarded ceiling first and settles the final amount paid 1–2 years later. For 2024 and 2025, only ceilings exist; final amounts remain unpublished (null), never € 0. A final printed as 0** is an interim first part: the document fixes the total after its 2024 closing procedure.' },
        nl: { term: 'Plafond vs. definitief betaald (EP-subsidies)', body: 'Het Europees Parlement publiceert eerst het toegekende maximumplafond en stelt het definitieve bedrag 1–2 jaar later vast. Voor 2024 en 2025 bestaan alleen plafonds; betalingen zijn niet gepubliceerd (null), nooit € 0.' }
      },
      eu_appf_cap: {
        en: { term: 'APPF Donor Cap & Immediate Disclosure', body: 'Under Regulation (EU, Euratom) No 1141/2014, European political parties and foundations may accept at most € 18,000 per donor per year. Donations exceeding € 12,000 must be disclosed immediately on APPF tables; annual accounts list all legal-person donors and member contributions.' },
        nl: { term: 'APPF-donatieplafond & directe melding', body: 'Onder Verordening (EU, Euratom) nr. 1141/2014 geldt een maximum van € 18.000 per donateur per jaar. Donaties boven € 12.000 worden direct gemeld; jaarrekeningen tonen bijdragen en rechtspersonen.' }
      },
      eu_tor: {
        en: { term: 'Allocated Spending vs. Own Resources (Port-of-Entry Effect)', body: 'Member State allocated expenditure excludes administration, external action, and unallocated funds. Meanwhile Traditional Own Resources (customs duties) are booked where goods enter the Single Market (such as Rotterdam or Antwerp), not where final consumers live.' },
        nl: { term: 'Toegerekende uitgaven vs. eigen middelen (Rotterdam-effect)', body: 'Aan lidstaten toegerekende uitgaven laten bestuur, buitenlands beleid en niet-toegerekende posten weg. Douanerechten worden geboekt in het land van binnenkomst (zoals Rotterdam of Antwerpen), niet waar eindconsumenten wonen.' }
      },
      eu_tr_brackets: {
        en: { term: 'Transparency Register Cost Brackets vs. Total Budgets', body: 'Companies and associations report EU lobbying spending in euro cost brackets; consultancies report EU representation turnover. By contrast, NGOs, think tanks and universities report totalBudget — their full organisational operating budget, shown separately so it is never mistaken for lobbying spend.' },
        nl: { term: 'Kostenklassen Transparantieregister vs. totale begrotingen', body: 'Bedrijven en koepels melden EU-lobbykosten in bandbreedtes; adviesbureaus melden EU-lobbyomzet. Ngo’s en denktanks melden echter totalBudget — hun totale organisatiebegroting, die hier strikt apart blijft van lobbyuitgaven.' }
      },
      eu_fts_grain: {
        en: { term: 'FTS Legal-Commitment Grain', body: 'Each Financial Transparency System row is one legal commitment against a budget line, not an annual cash transfer. Deduplicating by (legal commitment, beneficiary) avoids multi-line double counting (€ 95.3 bn dedup. vs. € 135 bn printed row sum).' },
        nl: { term: 'FTS-verplichtingenniveau', body: 'Elke FTS-regel is een juridische verplichting tegenover een begrotingslijn, geen losse kasbetaling. Ontdubbelen per (verplichting, ontvanger) voorkomt dubbeltelling (€ 95,3 mld ontdubbeld vs. € 135 mld als gedrukt).' }
      },
      eu_interest_class: {
        en: { term: 'Statutory Interest Classes & Cost Split', body: 'In the EU Transparency Register, every organisation declares whether it promotes its own/member commercial interests, advances clients’ interests, or does not represent commercial interests. Non-commercial registrants (5,065 orgs, including most NGOs and think tanks) report their total organisational budget instead of EU lobbying <code>&lt;costs&gt;</code>, so their lobbying spend column reads € 0 while EP passes, FTE, Commission Forums and EP Intergroups enable direct comparison.' },
        nl: { term: 'Wettelijke belangenklassen & kostensplitsing', body: 'In het EU-Transparantieregister meldt elke organisatie of zij eigen/ledenbelangen, klantbelangen of geen commerciële belangen behartigt. Niet-commerciële instellingen (5.065 org., waaronder de meeste ngo’s en denktanks) melden hun totale begroting in plaats van lobbykosten, zodat hun commerciële lobbyuitgaven € 0 bedragen.' }
      },
      eu_battlegrounds: {
        en: { term: 'Legislative Battlegrounds Method', body: 'Each of the 13 major EU legislative dossiers counts organisations whose <code>&lt;EULegislativeProposals&gt;</code> XML field matches explicit legislative keywords (e.g. AI Act, CSRD, Fit for 55, Mercosur, EDF, CSAM / Chat Control). Organisations active on several files appear in each matching battleground; every dossier links directly to its EP OEIL procedure file.' },
        nl: { term: 'Methode wetgevingsdossiers', body: 'Elk van de 13 grote EU-wetgevingsdossiers telt organisaties waarvan het XML-veld <code>&lt;EULegislativeProposals&gt;</code> expliciete trefwoorden bevat (zoals AI Act, CSRD, Fit for 55, Mercosur, EDF, CSAM / Chat Control). Elk dossier linkt rechtstreeks naar het EP OEIL-proceduredossier.' }
      },
      eu_codex_qmv: {
        en: { term: 'Qualified Majority Voting (QMV) & Blocking Minority', body: 'Under Art. 16 TEU, Council QMV requires 55% of Member States (15 of 27) representing at least 65% of the EU population. A blocking minority requires at least 4 Member States representing more than 35% of the EU population—meaning a handful of large capitals can stall a file indefinitely.' },
        nl: { term: 'Gekwalificeerde meerderheid (QMV) & blokkerende minderheid', body: 'Onder art. 16 VEU vereist QMV in de Raad 55% van de lidstaten (15 van 27) die samen minstens 65% van de EU-bevolking vertegenwoordigen. Voor een blokkerende minderheid zijn minstens 4 lidstaten met ruim 35% van de bevolking nodig.' }
      },
      eu_codex_csam: {
        en: { term: 'CSAM / Encryption Case Study (COM(2022) 209)', body: 'Proposed in May 2022 as 2022/0155(COD), the draft Child Sexual Abuse Regulation triggered one of Brussels’ largest multi-camp mobilisations (150 TR registrants, 407 EP passes). All actor camps, counts, and quotes are pulled strictly from the official EU Transparency Register without inferred motives.' },
        nl: { term: 'CSAM / Encryptie-casestudy (COM(2022) 209)', body: 'Het voorstel 2022/0155(COD) uit mei 2022 zorgde voor een van de grootste mobilisaties in Brussel (150 organisaties, 407 EP-passen). Alle kampen, aantallen en citaten komen rechtstreeks uit het EU-Transparantieregister zonder toegeschreven motieven.' }
      }
    });
  }

  function irMeta(key){
    if (key === 'non_commercial') return { cls: 'teal', en: 'Non-commercial', nl: 'Niet-commercieel' };
    if (key === 'client_advocacy') return { cls: 'gold', en: 'Client-advocacy', nl: 'Klantbelangen' };
    return { cls: 'accent', en: 'Commercial / Member', nl: 'Commercieel / Leden' };
  }
  function irBadge(key){
    var m = irMeta(key);
    return '<span class="eu-badge ' + m.cls + '">' + esc(isNl() ? m.nl : m.en) + '</span>';
  }
  var CAMP_META = {
    'Business & Corporate':   { color: '#9a2c25', nl: 'Bedrijfsleven & koepels' },
    'NGOs & Civic':           { color: '#2f6c6d', nl: 'Ngo’s & maatschappelijk' },
    'Consultancies & Law':    { color: '#a8823f', nl: 'Advies & advocatuur' },
    'Trade Unions':           { color: '#5b4b8a', nl: 'Vakbonden & beroepsorg.' },
    'Think Tanks & Academia': { color: '#3b6998', nl: 'Denktanks & wetenschap' },
    'Public, Faith & Other':  { color: '#7a8086', nl: 'Publiek, kerk & overig' }
  };
  function campLabel(name){ var c = CAMP_META[name]; return (isNl() && c) ? c.nl : name; }
  function campColor(name){ var c = CAMP_META[name]; return c ? c.color : '#7a8086'; }

  if (A.registerI18n) {
    A.registerI18n({
      en: {
        eu_kicker: 'European Union: budget, parties, think tanks, lobbying & beneficiaries · 2000–2026',
        eu_dek: 'What the European Union appropriates across all 27 Member States, what European parties, donations and think tanks move, who lobbies Brussels, and who wins Commission contracts — <b>every figure carries its source and the rung it survives</b>.',
        eunav_budget: 'Budget & Funds',
        eunav_parties: 'Parties & Donations',
        eunav_tt: 'Think Tanks & Foundations',
        eunav_lob: 'Lobbying Register',
        eunav_codex: 'Brussels Codex',
        eunav_fts: 'FTS Beneficiaries',
        eunav_sources: 'Audits & Sources',
        eu_year_lbl: 'Budget year',
        eu_scope_lbl: 'Scope',
        eu_sc_total: 'EU Total',
        eu_sc_eu27: 'EU-27 Allocated',
        eu_sc_ngeu: 'NextGenerationEU',
        eu_sc_noneu: 'External / Non-EU',
        eu_grp_lbl: 'Explore by',
        eu_lvl_h: 'MFF Headings (7)',
        eu_lvl_f: 'Major EU Funds',
        eu_lvl_ms: '27 Member States',
        eu_leg_reg: 'MFF / allocated spending',
        eu_leg_ngeu: 'NGEU recovery share / own resources',
        eu_bud_hint: 'Bubble area is proportional to spending in the selected mode. Click any MFF heading, EU fund, or Member State for its full dossier.',
        eu_flow_h3: 'a · Total EU budget: expenditure, NextGenerationEU & own resources (2000–2025)',
        eu_flow_sub: 'Commission DG BUDG · CC BY 4.0',
        eu_ms_h3: 'b · All 27 Member States: allocated EU spending vs. own-resources contribution',
        drawer_eu_bud: 'Show full EU headings, flagship funds & 27-Member-State budget tables',
        eu_p_h2: 'European political parties: Parliament grants, member contributions & corporate donations',
        eu_p_meta: 'FINDING-010 · PROBE-011, 015, 017–019 · 2004–2026',
        eu_met_lbl: 'Size by',
        eu_m_2025: '2025 EP Ceiling',
        eu_m_cmax: 'Cumulative Ceiling',
        eu_m_cfin: 'Cumulative Paid',
        eu_m_contrib: 'Member Contributions (22–24)',
        eu_m_donations: 'Corporate Donations',
        eu_p_hint: 'Bubble area is proportional to the selected amount. Red ring marks unpaid ceiling or private-donation share. Click any European party for grants, affiliated foundation & donors.',
        eu_p_yr_h3: 'a · Parliament grant ceiling vs. final paid by year (2004–2025)',
        eu_p_yr_sub: '2024–2025 payments unpublished',
        eu_p_don_yr_h3: 'b · APPF contributions & donations (2022–2026)',
        eu_p_don_yr_sub: '2025–26 = immediate >€ 12 k',
        eu_p_spec_h3: 'c · Political spectrum: 2025 EP public grants vs. APPF private donations by EP group',
        eu_p_spec_sub: 'Ordered left → right along European Parliament seating · Parties + affiliated foundations',
        eu_p_topdon_h3: 'd · Top legal-person donors to European parties & foundations (2022–2026)',
        eu_p_topdon_sub: 'Summed across APPF disclosures · € 18 k annual legal cap',
        eu_p_ledger_h3: 'e · Disclosed legal-person donations register (2022–2026)',
        drawer_eu_parties: 'Show full 19-party EP ledger & legacy 2004–2011 comparison tables',
        eu_tt_h2: 'EU think tanks & European political foundations',
        eu_tt_meta: 'EP FOUNDATIONS (15) + TRANSPARENCY REGISTER CAT. IV (746)',
        eu_tt_track: 'Track',
        eu_tt_m_f: 'Party Foundations (EP + APPF)',
        eu_tt_m_a: 'Independent Think Tanks (EP Passes)',
        eu_tt_m_g: 'Research Institutes (EU Grants)',
        eu_tt_hint: 'Click any European political foundation or Transparency Register think tank for funding, grants, EP access passes & declared contributors.',
        eu_tt_aff_h3: 'a · Party ↔ political foundation pairing (2025 EP ceilings & 2022–24 APPF)',
        eu_tt_ctry_h3: 'b · Category IV think tanks by head-office country',
        eu_tt_ir_h3: 'c · Statutory interest class (Category IV, 746 institutes)',
        eu_tt_foc_h3: 'd · Self-declared policy focus (derived from goals & legislative proposals)',
        eu_tt_reg_h3: 'e · Independent think tanks & research institutes in the EU Transparency Register',
        eu_tt_reg_sub: 'Top Category IV bodies by EP access & declared grants · budgets are total org budgets, not lobbying spend',
        drawer_eu_tt: 'Show full 15 European political foundations table (EP 2008–2025)',
        eu_l_h2: 'EU lobbying: registered interest groups, spending brackets & Parliament access',
        eu_l_meta: 'PROBE-020 · TRANSPARENCY REGISTER (JUNE 2026) · CC BY 4.0',
        eu_lob_sz: 'Size categories by',
        eu_lob_mc: 'Declared Lobby Spend (Midpoint)',
        eu_lob_mo: 'Organisations (17,424)',
        eu_lob_mp: 'EP Accredited Passes (8,958)',
        eu_lob_hint: 'Click any Transparency Register category to inspect organisations, FTE lobbyists, EP passes & declared EU spend.',
        eu_lob_int_h3: 'a · Most-lobbied EU policy fields',
        eu_lob_ctry_h3: 'b · Lobbying organisations by head-office country (Top 15)',
        eu_lob_ir_h3: 'c · Who each lobbyist legally represents (17,424 registrants)',
        eu_lob_ch_h3: 'd · How camps push policy: 4 institutional access channels',
        eu_bg_h3: 'e · EU legislative battlegrounds: which actor camps push which EU laws',
        eu_bg_sub: 'Deterministic scan of self-declared <EULegislativeProposals> across 17,424 registrants',
        eu_bg_met: 'Measure by',
        eu_bg_mp: 'EP Passes (Apples-to-Apples)',
        eu_bg_mf: 'FTE Lobbyists',
        eu_bg_mo: 'Organisations',
        eu_bg_mc: 'Commercial Spend (€)',
        eu_lob_sp_h3: 'f · Top 40 organisations by self-declared EU lobbying spend',
        eu_lob_sp_sub: 'Intermediary cost brackets & consultancy turnover (excl. non-lobbying NGO operating budgets)',
        drawer_eu_lob: 'Show Top 25 EU lobbying consultancies, law firms & self-employed intermediaries',
        eu_f_h2: 'Commission Financial Transparency System: EU-wide contracts & grants (2024)',
        eu_f_meta: 'PROBE-013, 016 · 106,358 RECORDS · CC BY 4.0',
        eu_f_ngo_lbl: '2024 FTS contracted commitments by legal class (deduplicated per legal commitment)',
        eu_f_ngo_sub: 'Direct & indirect Commission management (excludes Member State shared management)',
        eu_f_dg_h3: 'a · Top Commission DGs & Executive Agencies',
        eu_f_prog_h3: 'b · Top EU programmes in 2024 FTS (deduplicated)',
        eu_f_ben_h3: 'c · Top 40 beneficiaries in the 2024 Commission FTS export',
        eu_f_ben_sub: 'Deduplicated per legal commitment & beneficiary · city/country only',
        drawer_eu_fts: 'Show all EU-27 & top global beneficiary countries (2024 FTS)',
        eu_c_h2: 'The 6-rung chain, European Court of Auditors & methodology',
        eu_c_meta: 'SCOPE-EU · PROBE-012, 014 · ECA CC BY 4.0',
        eu_c_lede: 'Every euro in the European layer is graded on the same six-rung transparency vocabulary: appropriation, budget adjustments, instrument, named recipient, final expenditure, and independent audit finding.',
        eu_eca_h3: 'What the European Court of Auditors publishes (Rung 6)',
        eu_eca_sub: 'Annual Report 2024 (557 pp.) & Special Report 32/2026',
        eu_scope_h4: 'Scope, methodological limits & caveats',
        eu_scope_list: '<li><b>Shared-management funds (CAP, Cohesion):</b> Member State-managed agricultural and structural funds (€100+ bn/yr) sit in the Commission DG BUDG 2000–2025 workbook by country, but outside FTS beneficiary rows (direct/indirect management only).</li><li><b>EP grant ceiling vs. payment lag:</b> Parliament publishes maximum ceilings first and final settled payments 1–2 years later; 2024–2025 final payments remain unpublished (<code>null</code>), never €0.</li><li><b>APPF donation limits:</b> Donations are capped at €18,000 per donor per year, and gifts above €12,000 trigger immediate APPF disclosure. Natural-person small donor names are redacted at source and excluded here.</li><li><b>Transparency Register brackets:</b> Lobbying costs and consultancy turnover are self-reported cost ranges; non-profit &amp; think-tank <code>totalBudget</code> covers entire organisational budgets and is shown separately.</li>',
        eu_s_h2: 'Provenance & downloadable artifacts',
        eu_guide_timeline: '<b>How to read this:</b> Teal bars show the regular 7-year EU budget (MFF); red caps show pandemic recovery funds (NextGenerationEU); the black line tracks national contributions and customs duties paid in.',
        eu_guide_ms: '<b>How to read this:</b> Compare the teal bar (EU spending allocated inside that country) against the red bar (own resources remitted to Brussels). Click any country to open its 2000–2025 breakdown.',
        eu_deep_bud_sum: 'Go deeper: institutional mechanics & why it matters',
        eu_deep_bud_body: '<p><b>Why gross contributions distort “net payer” debates:</b> Customs duties (Traditional Own Resources) are booked at the port where goods first clear EU customs—such as Rotterdam or Antwerp—even when final consumers live in Germany or France. Meanwhile, EU-27 allocated spending excludes EU-wide administration, external aid, and Horizon grants managed centrally.</p><p><b>Why NGEU matters:</b> From 2021 to 2025, NextGenerationEU added temporary debt-financed recovery grants on top of the regular Multiannual Financial Framework (MFF), shifting net flows sharply toward Southern and Eastern Member States.</p>',
        eu_guide_spectrum: '<b>How to read this:</b> Groups sit left-to-right along European Parliament seating. The top bar compares public EP grant ceilings (parties + foundations); the lower bar compares private member-party contributions and corporate donations.',
        eu_deep_par_sum: 'Go deeper: institutional mechanics & why it matters',
        eu_deep_par_body: '<p><b>How EU party money works:</b> Under Regulation (EU, Euratom) No 1141/2014, European parties receive up to 90% of reimbursable expenditure from the EP budget based on seat share, while raising at least 10% from national member-party fees and capped private donations (€ 18,000/donor/year).</p><p><b>Why the gap between ceiling and paid exists:</b> Parliament awards a maximum ceiling upfront and settles the final payout 1–2 years later once audited accounts prove co-financing and eligible costs. That is why 2024–2025 final payments remain unpublished (<code>null</code>).</p>',
        eu_guide_tt: '<b>How to read this:</b> Category IV covers 746 think tanks and research institutes. The left chart splits statutory legal interest class (most are non-commercial); the right chart counts self-declared policy topics in Transparency Register filings.',
        eu_deep_tt_sum: 'Go deeper: institutional mechanics & why it matters',
        eu_deep_tt_body: '<p><b>Two distinct ecosystems:</b> Party foundations (like WMCES, FEPS, or ELF) receive statutory EP grants and mirror the ideological families of the Parliament. Independent Category IV think tanks (like Bruegel, CEPS, or EPC) rely on member fees, corporate/foundation sponsors, and competitive EU research grants—and must disclose any single contributor exceeding € 10,000 and 10% of budget.</p><p><b>Why total budgets are not lobbying spend:</b> Non-commercial Category IV registrants report their entire institutional <code>totalBudget</code> rather than Brussels advocacy costs.</p>',
        eu_guide_channels: '<b>How to read this:</b> Left shows the legal split across all 17,424 registrants—non-commercial groups report total org budgets instead of lobbying spend. Right compares 4 measurable access channels across 6 actor camps: EP passes, Commission Forums, EP Intergroups, and commercial spend.',
        eu_guide_bg: '<b>How to read this:</b> Each bar is one active EU legislative dossier, coloured by the share of each actor camp (Business, NGOs, Consultancies, Unions, Think Tanks, Public). Switch between EP Passes, FTEs, Orgs, and Commercial Spend, and click any dossier to inspect named actors, verbatim goals, and official OEIL links.',
        eu_deep_lob_sum: 'Go deeper: institutional mechanics & why it matters',
        eu_deep_lob_body: '<p><b>Why euro spend alone misleads:</b> Because the EU Transparency Register only requires commercial lobbyists and client-advocacy consultancies to declare EU representation <code>&lt;costs&gt;</code>, non-commercial NGOs and think tanks appear as € 0 in commercial spend. Comparing <b>EP accredited passes</b>, <b>Commission-supported forums</b>, and <b>EP Intergroups</b> restores an apples-to-apples view of institutional access.</p><p><b>Two lobbying strategies:</b> Corporate associations and consultancies concentrate on Parliament badges (120.7 passes per 100 consultancies) and technical amendments, while NGOs anchor Commission stakeholder forums (48.3%) and Trade Unions anchor EP Intergroups (26.4%).</p>',
        eu_guide_fts: '<b>How to read this:</b> The bar splits € 95.3 bn in deduplicated 2024 Commission contracts and grants by statutory legal class: Private/Public/Other bodies, Other Non-Profit (NFPO) research/agencies, and NGOs. Excludes Member State-managed CAP and Cohesion funds.',
        eu_deep_fts_sum: 'Go deeper: institutional mechanics & why it matters',
        eu_deep_fts_body: '<p><b>Why FTS row sums mislead by 42%:</b> When a single multi-line Horizon or NDICI grant spans three budget lines, the FTS CSV repeats the full legal commitment amount on every row (€ 135 bn row sum). Deduplicating by <code>(legal commitment, beneficiary)</code> recovers the true € 95.3 bn contracted total.</p><p><b>Direct/indirect vs. shared management:</b> FTS covers funds managed directly by Commission DGs or indirectly via agencies like GIZ and AFD—not CAP farm subsidies or Cohesion structural funds managed by national ministries.</p>',
        eu_cx_h2: 'Brussels Codex: how EU laws are shaped, contested & passed',
        eu_cx_meta: '5 STAGES · 4 FAULT LINES · CASE STUDY COM(2022) 209',
        eu_cx_lede: 'How does a draft from a Brussels Directorate-General turn into binding law across 27 countries—and why do votes split along lines other than Left vs. Right? This Codex maps the <b>5-stage legislative machine</b>, the <b>4 structural fault lines</b>, and a live empirical case study of the <b>CSAM / Encryption Regulation (Chat Control)</b>.',
        eu_cx_s1_h3: 'a · How Brussels moves a law: the 5-stage legislative machine',
        eu_cx_s1_sub: 'Ordinary Legislative Procedure (Art. 294 TFEU)',
        eu_guide_codex_stages: '<b>How to read this:</b> Click any stage in the pipeline from Commission drafting to Trilogue adoption to inspect formal Treaty powers, active Transparency Register influence channels, and where amendments actually stick.',
        eu_cx_s2_h3: 'b · Why votes move: 4 fault lines beyond Left vs. Right',
        eu_cx_s2_sub: 'Cross-cutting cleavages across EP coalitions and the 27 Member States',
        eu_guide_codex_faults: '<b>How to read this:</b> Party families (Left ↔ Right) rarely explain EU legislative outcomes alone. Most deadlocks in Brussels occur when one of these four structural axes cuts across party lines or splits Member State capitals.',
        eu_cx_s3_h3: 'c · Live flagship case study: CSAM / Encryption Regulation (“Chat Control”)',
        eu_cx_s3_sub: 'COM(2022) 209 · 2022/0155(COD)'
      },
      nl: {
        eu_kicker: 'Europese Unie: begroting, partijen, denktanks, lobby & ontvangers · 2000–2026',
        eu_dek: 'Wat de Europese Unie in alle 27 lidstaten begroot, wat Europese partijen, donaties en denktanks ontvangen, wie in Brussel lobbyt en wie Commissiecontracten wint — <b>elk cijfer draagt zijn bron en de trede die het haalt</b>.',
        eunav_budget: 'Begroting & fondsen',
        eunav_parties: 'Partijen & donaties',
        eunav_tt: 'Denktanks & stichtingen',
        eunav_lob: 'Lobbyregister',
        eunav_codex: 'Brusselse Codex',
        eunav_fts: 'FTS-ontvangers',
        eunav_sources: 'Controles & bronnen',
        eu_year_lbl: 'Begrotingsjaar',
        eu_scope_lbl: 'Reikwijdte',
        eu_sc_total: 'EU-totaal',
        eu_sc_eu27: 'EU-27 toegerekend',
        eu_sc_ngeu: 'NextGenerationEU',
        eu_sc_noneu: 'Extern / Buiten EU',
        eu_grp_lbl: 'Verken op',
        eu_lvl_h: 'MFK-rubrieken (7)',
        eu_lvl_f: 'Grote EU-fondsen',
        eu_lvl_ms: '27 Lidstaten',
        eu_leg_reg: 'MFK / toegerekende uitgaven',
        eu_leg_ngeu: 'NGEU-aandeel / eigen middelen',
        eu_bud_hint: 'Bubbeloppervlakte is evenredig met het bedrag in de gekozen modus. Klik op een MFK-rubriek, EU-fonds of lidstaat voor het dossier.',
        eu_flow_h3: 'a · Totale EU-begroting: uitgaven, NextGenerationEU & eigen middelen (2000–2025)',
        eu_flow_sub: 'Europese Commissie DG BUDG · CC BY 4.0',
        eu_ms_h3: 'b · Alle 27 lidstaten: toegerekende EU-uitgaven vs. eigen middelen',
        drawer_eu_bud: 'Toon alle EU-rubrieken, vlaggenschipfondsen & tabel met 27 lidstaten',
        eu_p_h2: 'Europese politieke partijen: EP-subsidies, lidbijdragen & bedrijfsdonaties',
        eu_p_meta: 'FINDING-010 · PROBE-011, 015, 017–019 · 2004–2026',
        eu_met_lbl: 'Grootte op',
        eu_m_2025: 'EP-plafond 2025',
        eu_m_cmax: 'Cumulatief plafond',
        eu_m_cfin: 'Cumulatief betaald',
        eu_m_contrib: 'Lidbijdragen (22–24)',
        eu_m_donations: 'Bedrijfsdonaties',
        eu_p_hint: 'Oppervlakte is evenredig met het gekozen bedrag. Rode ring toont het onbetaalde plafond of aandeel donaties. Klik op een Europese partij voor dossier & donateurs.',
        eu_p_yr_h3: 'a · Parlementair subsidieplafond vs. definitief betaald per jaar (2004–2025)',
        eu_p_yr_sub: 'betalingen 2024–2025 niet gepubliceerd',
        eu_p_don_yr_h3: 'b · APPF-bijdragen & donaties (2022–2026)',
        eu_p_don_yr_sub: '2025–26 = directe melding >€ 12 k',
        eu_p_spec_h3: 'c · Politiek spectrum: EP-subsidies 2025 vs. APPF-donaties per fractiefamilie',
        eu_p_spec_sub: 'Links → rechts langs het Europees Parlement · Partijen + gelieerde stichtingen',
        eu_p_topdon_h3: 'd · Grootste rechtspersoon-donateurs aan EU-partijen & stichtingen (2022–2026)',
        eu_p_topdon_sub: 'Opgeteld over APPF-overzichten · wettelijk plafond € 18 k/jaar',
        eu_p_ledger_h3: 'e · Gemelde donaties van rechtspersonen (2022–2026)',
        drawer_eu_parties: 'Toon alle 19 EP-partijen & historische edities 2004–2011',
        eu_tt_h2: 'EU-denktanks & Europese politieke stichtingen',
        eu_tt_meta: 'EP-STICHTINGEN (15) + TRANSPARANTIEREGISTER CAT. IV (746)',
        eu_tt_track: 'Spoor',
        eu_tt_m_f: 'Partijstichtingen (EP + APPF)',
        eu_tt_m_a: 'Onafhankelijke denktanks (EP-passen)',
        eu_tt_m_g: 'Onderzoeksinstellingen (EU-subsidies)',
        eu_tt_hint: 'Klik op een Europese politieke stichting of geregistreerde denktank voor subsidies, EP-toegangspassen & gemelde financiers.',
        eu_tt_aff_h3: 'a · Koppeling partij ↔ politieke stichting (EP 2025 & APPF 2022–24)',
        eu_tt_ctry_h3: 'b · Categorie IV-denktanks per land van vestiging',
        eu_tt_ir_h3: 'c · Wettelijke belangenklasse (Categorie IV, 746 instellingen)',
        eu_tt_foc_h3: 'd · Opgegeven beleidsfocus (uit doelstellingen & wetsvoorstellen)',
        eu_tt_reg_h3: 'e · Onafhankelijke denktanks & onderzoeksinstituten in het Transparantieregister',
        eu_tt_reg_sub: 'Top Categorie IV op EP-passen & subsidies · begroting = totale instellingsbegroting, geen lobbybudget',
        drawer_eu_tt: 'Toon volledige tabel met 15 Europese politieke stichtingen (2008–2025)',
        eu_l_h2: 'EU-lobby: geregistreerde belangenbehartigers, kostenklassen & EP-toegang',
        eu_l_meta: 'PROBE-020 · TRANSPARANTIEREGISTER (JUNI 2026) · CC BY 4.0',
        eu_lob_sz: 'Grootte categorieën op',
        eu_lob_mc: 'Opgegeven lobbykosten (midden)',
        eu_lob_mo: 'Organisaties (17.424)',
        eu_lob_mp: 'EP-toegangspassen (8.958)',
        eu_lob_hint: 'Klik op een categorie om organisaties, fte-lobbyisten, EP-passen & gemelde lobbyuitgaven te bekijken.',
        eu_lob_int_h3: 'a · Meest belobbyde EU-beleidsterreinen',
        eu_lob_ctry_h3: 'b · Lobbyorganisaties per land van hoofdkantoor (Top 15)',
        eu_lob_ir_h3: 'c · Wie elke lobbyist wettelijk vertegenwoordigt (17.424 organisaties)',
        eu_lob_ch_h3: 'd · Hoe kampen beleid duwen: 4 institutionele kanalen',
        eu_bg_h3: 'e · EU-wetgevingsdossiers: welke kampen welke EU-wetten beïnvloeden',
        eu_bg_sub: 'Deterministische scan van opgegeven <EULegislativeProposals> over 17.424 organisaties',
        eu_bg_met: 'Meet op',
        eu_bg_mp: 'EP-passen (appels met appels)',
        eu_bg_mf: 'Fte-lobbyisten',
        eu_bg_mo: 'Organisaties',
        eu_bg_mc: 'Commerciële kosten (€)',
        eu_lob_sp_h3: 'f · Top 40 organisaties naar zelf-gemelde EU-lobbyuitgaven',
        eu_lob_sp_sub: 'Kostenklassen van bedrijven/koepels & omzet van adviesbureaus (excl. totale ngo-begrotingen)',
        drawer_eu_lob: 'Toon Top 25 EU-lobbykantoren, advocatenkantoren & zelfstandige adviseurs',
        eu_f_h2: 'Financial Transparency System van de Commissie: EU-brede contracten (2024)',
        eu_f_meta: 'PROBE-013, 016 · 106.358 REGELS · CC BY 4.0',
        eu_f_ngo_lbl: 'FTS-verplichtingen 2024 naar rechtsvorm (ontdubbeld per verplichting)',
        eu_f_ngo_sub: 'Direct en indirect Commissiebeheer (excl. gedeeld beheer door lidstaten)',
        eu_f_dg_h3: 'a · Grootste DG’s & uitvoerende agentschappen van de Commissie',
        eu_f_prog_h3: 'b · Grootste EU-programma’s in FTS 2024 (ontdubbeld)',
        eu_f_ben_h3: 'c · Top 40 ontvangers in de Commissie-export (FTS 2024)',
        eu_f_ben_sub: 'Ontdubbeld per verplichting en ontvanger · alleen stad/land',
        drawer_eu_fts: 'Toon alle EU-27- en wereldwijde ontvangerlanden (FTS 2024)',
        eu_c_h2: 'De 6-tredenketen, Europese Rekenkamer & methodiek',
        eu_c_meta: 'SCOPE-EU · PROBE-012, 014 · ERK CC BY 4.0',
        eu_c_lede: 'Elke euro in de Europese laag wordt getoetst op dezelfde zes treden: begroting, bijstellingen, instrument, genoemde ontvanger, definitieve betaling en onafhankelijke controle.',
        eu_eca_h3: 'Wat de Europese Rekenkamer publiceert (trede 6)',
        eu_eca_sub: 'Jaarverslag 2024 (557 p.) & Speciaal Verslag 32/2026',
        eu_scope_h4: 'Reikwijdte, methodologische grenzen & aandachtspunten',
        eu_scope_list: '<li><b>Gedeeld beheer (GLB, Cohesie):</b> Door lidstaten beheerde landbouw- en structuurfondsen staan per land in het DG BUDG-werkboek 2000–2025, maar buiten de FTS-ontvangerregels.</li><li><b>EP-plafond vs. betalingsvertraging:</b> Het Parlement publiceert eerst maximumplafonds en 1–2 jaar later definitieve betalingen; voor 2024–2025 zijn betalingen niet gepubliceerd (<code>null</code>), nooit €0.</li><li><b>APPF-donatiedrempels:</b> Donaties kennen een wettelijk plafond van €18.000 per donateur per jaar; giften boven €12.000 worden direct gemeld. Namen van natuurlijke personen blijven weggelaten.</li><li><b>Transparantieregister-klassen:</b> Lobbykosten en bureauomzet zijn zelf-gemelde bandbreedtes; <code>totalBudget</code> van ngo’s en denktanks dekt de gehele organisatiebegroting en staat apart vermeld.</li>',
        eu_s_h2: 'Herkomst & downloadbare bestanden',
        eu_guide_timeline: '<b>Leeswijzer:</b> Petrol staven tonen de reguliere 7-jarige EU-begroting (MFK); rode toppen tonen het coronaherstelfonds (NextGenerationEU); de zwarte lijn volgt de afgedragen eigen middelen en douanerechten.',
        eu_guide_ms: '<b>Leeswijzer:</b> Vergelijk de petrol staaf (aan het land toegerekende EU-uitgaven) met de rode staaf (afdracht aan Brussel). Klik op een lidstaat voor het dossier 2000–2025.',
        eu_deep_bud_sum: 'Dieper inzicht: institutionele mechaniek & waarom het telt',
        eu_deep_bud_body: '<p><b>Waarom bruto-afdrachten het “nettobetaler”-debat vertekenen:</b> Douanerechten (traditionele eigen middelen) worden geboekt in de haven van binnenkomst—zoals Rotterdam of Antwerpen—ook als eindconsumenten in Duitsland of Frankrijk wonen. Toegerekende uitgaven laten centraal beheerde begrotingsposten zoals bestuur en extern beleid buiten beschouwing.</p><p><b>Waarom NGEU verschil maakt:</b> Tussen 2021 en 2025 voegde NextGenerationEU tijdelijke herstelsubsidies toe bovenop het reguliere MFK, waardoor geldstromen sterk verschoven richting Zuid- en Oost-Europa.</p>',
        eu_guide_spectrum: '<b>Leeswijzer:</b> Fracties staan van links naar rechts volgens het Europees Parlement. De bovenste staaf vergelijkt publieke EP-subsidieplafonds (partijen + stichtingen); de onderste staaf toont lidbijdragen en bedrijfsdonaties.',
        eu_deep_par_sum: 'Dieper inzicht: institutionele mechaniek & waarom het telt',
        eu_deep_par_body: '<p><b>Hoe EU-partijfinanciering werkt:</b> Onder Verordening (EU, Euratom) nr. 1141/2014 ontvangen Europese partijen tot 90% van hun subsidiabele uitgaven uit de EP-begroting op basis van zetels, mits zij minstens 10% ophalen via nationale lidpartijen en begrensde donaties (€ 18.000/donateur/jaar).</p><p><b>Waarom plafond en betaald verschillen:</b> Het Parlement kent eerst een maximumplafond toe en stelt de definitieve betaling 1–2 jaar later vast na accountantscontrole. Daarom blijven 2024–2025 nog ongepubliceerd (<code>null</code>).</p>',
        eu_guide_tt: '<b>Leeswijzer:</b> Categorie IV omvat 746 denktanks en onderzoeksinstellingen. Links staat de wettelijke belangenklasse (merendeels niet-commercieel); rechts staan de opgegeven beleidsterreinen uit het Transparantieregister.',
        eu_deep_tt_sum: 'Dieper inzicht: institutionele mechaniek & waarom het telt',
        eu_deep_tt_body: '<p><b>Twee gescheiden werelden:</b> Partijstichtingen (zoals WMCES, FEPS of ELF) ontvangen wettelijke EP-subsidies en volgen de politieke families. Onafhankelijke denktanks in Categorie IV (zoals Bruegel, CEPS of EPC) draaien op lidmaatschappen, sponsors en EU-onderzoekssubsidies—en moeten elke financier boven € 10.000 en 10% van het budget melden.</p><p><b>Waarom begroting geen lobbyuitgave is:</b> Niet-commerciële instellingen rapporteren hun totale jaarbegroting (<code>totalBudget</code>) in plaats van lobbykosten.</p>',
        eu_guide_channels: '<b>Leeswijzer:</b> Links staat de wettelijke verdeling over alle 17.424 organisaties—niet-commerciële partijen melden hun totale begroting. Rechts vergelijken we 4 meetbare toegangskanalen over 6 kampen: EP-passen, Commissie-forums, EP-intergroepen en commerciële kosten.',
        eu_guide_bg: '<b>Leeswijzer:</b> Elke staaf is een actief EU-wetgevingsdossier, gekleurd naar het aandeel per kamp. Wissel tussen EP-passen, fte, organisaties en commerciële kosten, en klik op een dossier voor topactoren, letterlijke doelen en de OEIL-link.',
        eu_deep_lob_sum: 'Dieper inzicht: institutionele mechaniek & waarom het telt',
        eu_deep_lob_body: '<p><b>Waarom alleen lobbybudgetten misleiden:</b> Alleen commerciële lobbyisten en adviesbureaus hoeven EU-lobbykosten (<code>&lt;costs&gt;</code>) op te geven; niet-commerciële ngo’s en denktanks staan daardoor op € 0. Door <b>EP-passen</b>, <b>Commissie-forums</b> en <b>EP-intergroepen</b> te vergelijken ontstaat een eerlijker beeld van toegang.</p><p><b>Twee lobbystrategieën:</b> Bedrijfskoepels en adviesbureaus domineren EP-toegangspassen (120,7 passen per 100 bureaus), terwijl ngo’s het sterkst vertegenwoordigd zijn in EU-forums (48,3%) en vakbonden in EP-intergroepen (26,4%).</p>',
        eu_guide_fts: '<b>Leeswijzer:</b> De balk splitst € 95,3 mld aan ontdubbelde Commissiecontracten (2024) naar rechtsvorm: privaat/publiek/overig, overige non-profitorganisaties (NFPO) en ngo’s. Exclusief door lidstaten beheerd GLB en Cohesiefonds.',
        eu_deep_fts_sum: 'Dieper inzicht: institutionele mechaniek & waarom het telt',
        eu_deep_fts_body: '<p><b>Waarom ruwe FTS-totalen 42% te hoog uitvallen:</b> Bij een meerjarige subsidie over meerdere begrotingsregels herhaalt de FTS-export het volledige verplichtingsbedrag op elke regel (€ 135 mld ruwe som). Ontdubbelen op <code>(verplichting, ontvanger)</code> herstelt de werkelijke € 95,3 mld.</p><p><b>Direct/indirect vs. gedeeld beheer:</b> FTS toont gelden die direct door Commissie-DG’s of indirect via agentschappen als GIZ en AFD worden uitgezet—niet landbouw- of structuurfondsen via nationale ministeries.</p>',
        eu_cx_h2: 'Brusselse Codex: hoe EU-wetgeving wordt gevormd, betwist & aangenomen',
        eu_cx_meta: '5 FASEN · 4 BREUKLIJNEN · CASESTUDY COM(2022) 209',
        eu_cx_lede: 'Hoe wordt een ontwerp van een Directoraat-Generaal bindend recht in 27 landen—en waarom lopen stemmen langs andere lijnen dan Links vs. Rechts? Deze Codex toont de <b>5-fasen wetgevingsmachine</b>, de <b>4 structurele breuklijnen</b> en de empirische casestudy van de <b>CSAM / Encryptieverordening (Chat Control)</b>.',
        eu_cx_s1_h3: 'a · Hoe Brussel een wet maakt: de 5-fasen wetgevingsmachine',
        eu_cx_s1_sub: 'Gewone wetgevingsprocedure (art. 294 VWEU)',
        eu_guide_codex_stages: '<b>Leeswijzer:</b> Klik op een fase in de keten van Commissie-ontwerp tot Triloog-akkoord om formele Verdragsmacht, actieve kanalen uit het Transparantieregister en amendementsinvloed te bekijken.',
        eu_cx_s2_h3: 'b · Waarom stemmen verschuiven: 4 breuklijnen voorbij Links vs. Rechts',
        eu_cx_s2_sub: 'Dwarsverbanden binnen EP-coalities en de 27 lidstaten',
        eu_guide_codex_faults: '<b>Leeswijzer:</b> Partijfamilies (Links ↔ Rechts) verklaren zelden de hele uitslag. De meeste blokkades ontstaan wanneer een van deze vier assen dwars door fracties of hoofdsteden snijdt.',
        eu_cx_s3_h3: 'c · Live vlaggenschip-casestudy: CSAM / Encryptieverordening (“Chat Control”)',
        eu_cx_s3_sub: 'COM(2022) 209 · 2022/0155(COD)'
      }
    });
  }

  /* ==========================================================================
     VIEW 1: EU BUDGET, FUNDS & ALL 27 MEMBER STATES
     ========================================================================== */
  var budYear = '2025';
  var budScope = 'total';
  var budLevel = '1'; // '1' Headings, '3' Major Funds, 'ms' Member States
  var budSelId = null;

  function renderBudgetView(){
    var B = EU.budget || {};
    var timeline = B.timeline || [];
    var row = timeline.filter(function(r){ return String(r.year) === budYear; })[0] || timeline[timeline.length - 1];
    var hRows = (B.headings_by_year && B.headings_by_year[budYear]) || [];
    var msRows = (B.member_states && B.member_states[budYear]) || [];

    var kpis = document.getElementById('eu-bud-kpis');
    if (kpis && row) {
      kpis.innerHTML =
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Totale EU-uitgaven (' + row.year + ')' : 'Total EU Expenditure (' + row.year + ')') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(mExact(row.expenditure_total_m)) + '">' + mShort(row.expenditure_total_m) + '</div>' +
          '<div class="kpi-sub">' + esc(row.eu_scope) + ' ' + (isNl() ? 'toegerekend: ' : 'allocated: ') + mShort(row.expenditure_eu_ms_m) + '</div></div>' +
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? 'Eigen middelen & inkomsten' : 'EU Own Resources & Revenue') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(mExact(row.own_resources_total_m)) + '">' + mShort(row.own_resources_total_m) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Begrotingsinkomsten: ' : 'Total revenue: ') + mShort(row.revenue_total_m) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'NextGenerationEU (' + row.year + ')' : 'NextGenerationEU (' + row.year + ')') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(mExact(row.ngeu_total_m)) + '">' + mShort(row.ngeu_total_m) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'EU-27 toegerekend: ' : 'EU-27 allocated: ') + mShort(row.ngeu_eu_ms_m) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Buiten EU & niet-toegerekend' : 'Non-EU & External Action') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(mExact(row.non_eu_m)) + '">' + mShort(row.non_eu_m) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Geoormerkt: ' : 'Earmarked: ') + mShort(row.earmarked_m) + '</div></div>';
    }

    function scopeVal(h){
      if (budScope === 'eu27') return h.eu27_m || 0;
      if (budScope === 'ngeu') return h.ngeu_m || 0;
      if (budScope === 'noneu') return h.non_eu_m || 0;
      return h.total_m || 0;
    }

    var items = [];
    if (budLevel === 'ms') {
      items = msRows.map(function(m){
        var val = (budScope === 'ngeu' ? (m.ngeu_m || 0) : (m.expenditure_m || 0));
        var ownFrac = (m.expenditure_m && m.own_resources_m) ? Math.min(1, m.own_resources_m / (m.expenditure_m + m.own_resources_m)) : 0;
        return {
          id: 'MS:' + m.code,
          label: m.code + ' · ' + msName(m.code),
          shortLabel: m.code + ' ' + msName(m.code),
          value: Math.max(0.1, val),
          valLabel: mShort(val),
          accentShare: ownFrac,
          baseStroke: '#39434b',
          accentStroke: '#9a2c25',
          fill: '#fffdf8',
          tip: m.code + ' ' + msName(m.code) + ' (' + budYear + ')\n' +
            'Allocated:     ' + mExact(m.expenditure_m) + '\n' +
            'Own resources: ' + mExact(m.own_resources_m) + '\n' +
            'NGEU:          ' + mExact(m.ngeu_m),
          kind: 'ms',
          raw: m
        };
      });
    } else {
      var lvlNum = budLevel === '3' ? 3 : 1;
      var pool = hRows.filter(function(r){ return r.level === lvlNum && scopeVal(r) > 0; });
      if (budLevel === '3') {
        pool = pool.slice().sort(function(a, b){ return scopeVal(b) - scopeVal(a); }).slice(0, 18);
      }
      items = pool.map(function(h){
        var val = scopeVal(h);
        var ngeuFrac = (val > 0 && h.ngeu_m) ? Math.min(1, h.ngeu_m / (h.total_m || val)) : 0;
        var cleanL = h.label.replace(/\s*\([^)]*\)/g, '').trim();
        var shortL = h.level === 1 ? ('H' + h.code.replace('.', '')) : cleanL.slice(0, 18);
        return {
          id: h.code,
          label: h.code + ' ' + h.label,
          shortLabel: shortL,
          value: Math.max(0, val),
          valLabel: mShort(val),
          accentShare: ngeuFrac,
          baseStroke: '#39434b',
          accentStroke: '#9a2c25',
          fill: '#fffdf8',
          tip: h.code + ' ' + h.label + '\n' +
            'Total: ' + mExact(h.total_m) + '\n' +
            'EU-27: ' + mExact(h.eu27_m) + '\n' +
            'NGEU:  ' + mExact(h.ngeu_m),
          kind: 'heading',
          raw: h
        };
      });
    }

    if (!items.some(function(x){ return x.id === budSelId; }) && items.length) {
      budSelId = items[0].id;
    }

    var stage = document.getElementById('eu-bud-bubbles');
    var nodes = A.packCircles(items, 540, 390);
    A.renderBubbleSVG(stage, nodes, budSelId, [], function(id){
      budSelId = id;
      renderBudgetView();
    });

    var pills = document.getElementById('eu-bud-pills');
    if (pills) {
      pills.innerHTML = items.map(function(it){
        return '<button type="button" class="bpill' + (it.id === budSelId ? ' selected' : '') + '" data-bid="' + esc(it.id) + '">' + esc(it.shortLabel) + '</button>';
      }).join('');
      arr(pills.querySelectorAll('.bpill')).forEach(function(b){
        b.addEventListener('click', function(){
          budSelId = b.getAttribute('data-bid');
          renderBudgetView();
        });
      });
    }

    var dossier = document.getElementById('eu-bud-dossier');
    var selItem = items.filter(function(x){ return x.id === budSelId; })[0];
    var caveatTxt = isNl()
      ? 'Aan lidstaten toegerekende uitgaven omvatten geen extern optreden, bestuur en niet-toegerekende posten, en traditionele eigen middelen (douanerechten) worden geboekt in het land van binnenkomst (zoals Rotterdam, Antwerpen of Hamburg), niet waar eindconsumenten wonen.'
      : ((B.source && B.source.caveat) || '');

    if (dossier && selItem && selItem.kind === 'ms') {
      var m = selItem.raw;
      var msHist = ((B.member_state_timelines && B.member_state_timelines[m.code]) || []).slice(-6).reverse();
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + esc(msName(m.code) + ' (' + m.code + ')') + '</h3>' +
          '<div class="dossier-sub">' + esc(budYear + ' · Commission DG BUDG') + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Toegerekende uitgaven' : 'Allocated Spending') + '</div><div class="dv" data-tip="' + esc(mExact(m.expenditure_m)) + '">' + mShort(m.expenditure_m) + '</div><div class="ds">' + (m.expenditure_pct_gni != null ? fmtP(m.expenditure_pct_gni, 2) : 'n/a') + ' GNI</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Eigen middelen (afdracht)' : 'Own Resources Paid') + '</div><div class="dv" data-tip="' + esc(mExact(m.own_resources_m)) + '">' + mShort(m.own_resources_m) + '</div><div class="ds">' + (m.own_resources_pct_gni != null ? fmtP(m.own_resources_pct_gni, 2) : 'n/a') + ' GNI</div></div>' +
          '<div class="d-stat"><div class="dl">NextGenerationEU</div><div class="dv" data-tip="' + esc(mExact(m.ngeu_m)) + '">' + mShort(m.ngeu_m) + '</div><div class="ds">' + (isNl() ? 'Herstelfonds' : 'Recovery fund') + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'BNI-grondslag' : 'National GNI') + '</div><div class="dv" data-tip="' + esc(mExact(m.gni_m)) + '">' + mShort(m.gni_m) + '</div><div class="ds">' + (isNl() ? 'Douane: ' : 'Customs: ') + mShort(m.customs_m) + '</div></div>' +
        '</div>' +
        '<div class="d-block"><h4>' + (isNl() ? 'Opbouw eigen middelen (' + budYear + ')' : 'Own-resources breakdown (' + budYear + ')') + '</h4><ul class="d-list">' +
          '<li><span class="d-name">' + (isNl() ? 'BNI-afdracht' : 'GNI-based resource') + '</span><span class="nw">' + mShort(m.gni_resource_m) + '</span></li>' +
          '<li><span class="d-name">' + (isNl() ? 'Douanerechten (TOR)' : 'Customs duties (TOR)') + '</span><span class="nw">' + mShort(m.customs_m) + '</span></li>' +
          '<li><span class="d-name">' + (isNl() ? 'Btw-afdracht' : 'VAT-based resource') + '</span><span class="nw">' + mShort(m.vat_m) + '</span></li>' +
          '<li><span class="d-name">' + (isNl() ? 'Plastic-afdracht' : 'Plastics own resource') + '</span><span class="nw">' + mShort(m.plastics_m) + '</span></li>' +
          (m.rebate_m ? '<li><span class="d-name">' + (isNl() ? 'Korting / forfaitaire vermindering' : 'Lump-sum GNI rebate') + '</span><span class="nw">' + mShort(m.rebate_m) + '</span></li>' : '') +
        '</ul></div>' +
        (msHist.length ? '<div class="d-block"><h4>' + (isNl() ? 'Recente jaren (uitgaven / eigen middelen)' : 'Recent years (allocated / own resources)') + '</h4><ul class="d-list">' +
          msHist.map(function(pt){
            return '<li><span class="d-name"><b>' + pt[0] + '</b></span><span class="nw">' + mShort(pt[1]) + ' / ' + mShort(pt[2]) + '</span></li>';
          }).join('') + '</ul></div>' : '') +
        '<div class="d-note">' + esc(caveatTxt) + '</div>';
    } else if (dossier && selItem) {
      var h = selItem.raw;
      var prefix = h.code.replace(/\.$/, '') + '.';
      var children = hRows.filter(function(r){
        return r.code !== h.code && r.code.indexOf(prefix) === 0 && r.level > h.level;
      }).sort(function(a, b){ return (b.total_m || 0) - (a.total_m || 0); }).slice(0, 6);
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + esc(h.label) + '</h3>' +
          '<div class="dossier-sub">' + esc(budYear + ' · Code ' + h.code.replace(/\.$/, '') + (h.level === 1 ? ' · MFF Heading' : ' · EU Fund / Programme')) + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'EU-totaal' : 'Total EU') + '</div><div class="dv" data-tip="' + esc(mExact(h.total_m)) + '">' + mShort(h.total_m) + '</div><div class="ds">' + (isNl() ? 'Geoormerkt ' : 'Earmarked ') + mShort(h.earmarked_m) + '</div></div>' +
          '<div class="d-stat"><div class="dl">EU-27</div><div class="dv" data-tip="' + esc(mExact(h.eu27_m)) + '">' + mShort(h.eu27_m) + '</div><div class="ds">' + (isNl() ? 'Toegerekend aan lidstaten' : 'Allocated to states') + '</div></div>' +
          '<div class="d-stat"><div class="dl">NGEU</div><div class="dv" data-tip="' + esc(mExact(h.ngeu_m)) + '">' + mShort(h.ngeu_m) + '</div><div class="ds">' + (isNl() ? 'Herstelfonds' : 'Recovery fund') + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Buiten EU' : 'Non-EU') + '</div><div class="dv" data-tip="' + esc(mExact(h.non_eu_m)) + '">' + mShort(h.non_eu_m) + '</div><div class="ds">' + (isNl() ? 'Extern / wereldwijd' : 'External action') + '</div></div>' +
        '</div>' +
        (children.length ? '<div class="d-block"><h4>' + (isNl() ? 'Onderliggende programma’s & fondsen' : 'Programmes & funds inside') + '</h4><ul class="d-list">' +
          children.map(function(c){
            return '<li><span class="d-name" title="' + esc(c.label) + '">' + esc(c.code + ' ' + c.label) + '</span>' +
              '<span class="nw" data-tip="Total: ' + esc(mExact(c.total_m)) + ' | NGEU: ' + esc(mExact(c.ngeu_m)) + '">' + mShort(c.total_m) + '</span></li>';
          }).join('') + '</ul></div>' : '') +
        '<div class="d-note">' + esc(caveatTxt) + '</div>';
    }

    // Total EU 2000-2025 SVG chart (stacked regular MFF + NGEU bars vs. own-resources line)
    var tlCard = document.getElementById('eu-timeline-card');
    if (tlCard && timeline.length) {
      var W = 920, H = 260, pL = 56, pR = 18, pT = 18, pB = 34;
      var innerW = W - pL - pR, innerH = H - pT - pB;
      var maxY = 260000;
      var stepX = innerW / timeline.length;
      var barW = Math.max(8, stepX * 0.62);
      function yPx(v){ return pT + innerH - (Math.min(maxY, Math.max(0, v || 0)) / maxY) * innerH; }

      var gridSvg = [0, 50000, 100000, 150000, 200000, 250000].map(function(gv){
        var yy = yPx(gv).toFixed(1);
        var glbl = gv === 0 ? '€ 0' : ('€ ' + (gv / 1000) + ' bn');
        return '<line x1="' + pL + '" y1="' + yy + '" x2="' + (W - pR) + '" y2="' + yy + '" stroke="' + (gv === 0 ? '#9c9689' : '#e6e1d3') + '" stroke-dasharray="' + (gv === 0 ? 'none' : '3,3') + '" stroke-width="1"/>' +
          '<text x="' + (pL - 8) + '" y="' + (+yy + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" fill="#686d73" font-family="var(--num)">' + glbl + '</text>';
      }).join('');

      var barsSvg = '';
      var linePts = [];
      var dotsSvg = '';
      var ticksSvg = '';
      var hitsSvg = '';

      timeline.forEach(function(r, idx){
        var cx = pL + (idx + 0.5) * stepX;
        var bx = (cx - barW / 2).toFixed(1);
        var tot = r.expenditure_total_m || 0;
        var ng = r.ngeu_total_m || 0;
        var reg = Math.max(0, tot - ng);
        var yRegTop = yPx(reg);
        var yTotTop = yPx(tot);
        var yBase = yPx(0);
        barsSvg += '<rect x="' + bx + '" y="' + yRegTop.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(0, yBase - yRegTop).toFixed(1) + '" fill="#2f6c6d" rx="1"/>';
        if (ng > 0) {
          barsSvg += '<rect x="' + bx + '" y="' + yTotTop.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(0, yRegTop - yTotTop).toFixed(1) + '" fill="#9a2c25" rx="1"/>';
        }
        if (r.own_resources_total_m != null) {
          var oy = yPx(r.own_resources_total_m);
          linePts.push(cx.toFixed(1) + ',' + oy.toFixed(1));
          dotsSvg += '<circle cx="' + cx.toFixed(1) + '" cy="' + oy.toFixed(1) + '" r="3" fill="#14191e" stroke="#fffdf8" stroke-width="1"/>';
        }
        if (r.year === 2000 || r.year % 5 === 0 || r.year === 2025) {
          ticksSvg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="10.5" fill="#525558" font-family="var(--num)" font-weight="' + (r.year === 2025 ? '700' : '400') + '">' + r.year + '</text>';
        }
        var tip = r.year + ' (' + r.eu_scope + ')\n' +
          'Total expenditure: ' + mExact(r.expenditure_total_m) + '\n' +
          'Regular MFF: ' + mExact(reg) + (ng > 0 ? '\nNextGenerationEU: ' + mExact(ng) : '') +
          '\nOwn resources paid: ' + mExact(r.own_resources_total_m);
        hitsSvg += '<rect x="' + (pL + idx * stepX).toFixed(1) + '" y="' + pT + '" width="' + stepX.toFixed(1) + '" height="' + innerH + '" fill="transparent" data-tip="' + esc(tip) + '"/>';
      });

      var lineSvg = linePts.length ? '<polyline fill="none" stroke="#14191e" stroke-width="2" points="' + linePts.join(' ') + '"/>' : '';
      tlCard.innerHTML =
        '<div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:8px;font-family:var(--sans);font-size:11px;color:var(--muted)">' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#2f6c6d;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Reguliere MFK-uitgaven' : 'Regular MFF expenditure') + '</span>' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#9a2c25;border-radius:2px;margin-right:5px"></i>NextGenerationEU (2021–2025)</span>' +
          '<span><i style="display:inline-block;width:14px;height:2px;background:#14191e;vertical-align:middle;margin-right:5px"></i>' + (isNl() ? 'Eigen middelen (lidstaten)' : 'Total own resources paid') + '</span>' +
        '</div>' +
        '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;overflow:visible">' +
          gridSvg + barsSvg + lineSvg + dotsSvg + ticksSvg + hitsSvg +
        '</svg>';
    }

    // All 27 Member States comparison bars (with legend & clickable dossier drill-in)
    var msTag = document.getElementById('eu-ms-year-tag');
    if (msTag) msTag.textContent = budYear + ' · Commission DG BUDG (27 states)';
    var msBox = document.getElementById('eu-ms-bars');
    if (msBox && msRows.length) {
      var maxMs = Math.max.apply(null, msRows.map(function(m){ return Math.max(m.expenditure_m || 0, m.own_resources_m || 0); }));
      msBox.innerHTML =
        '<div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:space-between;margin-bottom:10px;font-family:var(--sans);font-size:11px;color:var(--muted)">' +
          '<div style="display:flex;gap:14px;flex-wrap:wrap">' +
            '<span><i style="display:inline-block;width:10px;height:10px;background:#2f6c6d;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Toegerekende EU-uitgaven' : 'Allocated EU spending') + '</span>' +
            '<span><i style="display:inline-block;width:10px;height:10px;background:#9a2c25;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Afgedragen eigen middelen' : 'Own resources paid') + '</span>' +
          '</div>' +
          '<span>' + (isNl() ? 'Klik op een lidstaat voor het dossier (2000–2025)' : 'Click any Member State to inspect its 2000–2025 dossier') + '</span>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:6px 18px">' +
        msRows.map(function(m){
          var isSel = budLevel === 'ms' && budSelId === ('MS:' + m.code);
          var w1 = maxMs ? (100 * (m.expenditure_m || 0) / maxMs) : 0;
          var w2 = maxMs ? (100 * (m.own_resources_m || 0) / maxMs) : 0;
          return '<div class="eu-ms-row" data-mscode="' + esc(m.code) + '" style="display:grid;grid-template-columns:108px 1fr 145px;gap:8px;align-items:center;padding:3px 6px;background:' + (isSel ? 'rgba(154,44,37,.08)' : 'transparent') + ';border-radius:4px;font-family:var(--sans);font-size:11px">' +
            '<span class="nw" style="font-weight:700">' + esc(m.code) + ' <span style="font-weight:400;color:var(--muted)">' + esc(msName(m.code)) + '</span></span>' +
            '<div style="display:flex;flex-direction:column;gap:2px">' +
              '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + w1.toFixed(1) + '%;height:100%;background:#2f6c6d"></div></div>' +
              '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + w2.toFixed(1) + '%;height:100%;background:#9a2c25"></div></div>' +
            '</div>' +
            '<span class="n" data-tip="Allocated: ' + esc(mExact(m.expenditure_m)) + ' | Own res: ' + esc(mExact(m.own_resources_m)) + '">' +
              mShort(m.expenditure_m) + ' / ' + mShort(m.own_resources_m) + '</span>' +
          '</div>';
        }).join('') + '</div>';
      arr(msBox.querySelectorAll('.eu-ms-row')).forEach(function(rowEl){
        rowEl.addEventListener('click', function(){
          budLevel = 'ms';
          budSelId = 'MS:' + rowEl.getAttribute('data-mscode');
          renderBudgetView();
        });
      });
    }

    var btbl = document.getElementById('eu-bud-table');
    if (btbl) {
      btbl.innerHTML = tbl(
        ['Code', 'MFF Heading / Programme (' + budYear + ')', 'Total EU', 'EU-27 Allocated', 'NGEU', 'Non-EU'],
        hRows.filter(function(r){ return r.level === 1 || (r.level === 3 && (r.total_m || 0) >= 200); }).map(function(r){
          return [
            esc(r.code),
            (r.level === 1 ? '<b>' + esc(r.label) + '</b>' : esc(r.label)),
            '<span class="n" data-tip="' + esc(mExact(r.total_m)) + '">' + mShort(r.total_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(r.eu27_m)) + '">' + mShort(r.eu27_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(r.ngeu_m)) + '">' + mShort(r.ngeu_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(r.non_eu_m)) + '">' + mShort(r.non_eu_m) + '</span>'
          ];
        })
      );
    }

    var mstbl = document.getElementById('eu-ms-table');
    if (mstbl) {
      mstbl.innerHTML = tbl(
        ['Member State (' + budYear + ')', 'Allocated Spending', 'NGEU Share', 'Own Resources Paid', 'Customs (TOR)', 'Own Res. % GNI', 'Allocated % GNI'],
        msRows.map(function(m){
          return [
            '<b>' + esc(m.code) + '</b> · ' + esc(msName(m.code)),
            '<span class="n" data-tip="' + esc(mExact(m.expenditure_m)) + '">' + mShort(m.expenditure_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(m.ngeu_m)) + '">' + mShort(m.ngeu_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(m.own_resources_m)) + '">' + mShort(m.own_resources_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(m.customs_m)) + '">' + mShort(m.customs_m) + '</span>',
            '<span class="n">' + (m.own_resources_pct_gni != null ? fmtP(m.own_resources_pct_gni, 2) : 'n/a') + '</span>',
            '<span class="n">' + (m.expenditure_pct_gni != null ? fmtP(m.expenditure_pct_gni, 2) : 'n/a') + '</span>'
          ];
        })
      );
    }

    var bsrc = document.getElementById('eu-bud-src');
    if (bsrc && B.source) {
      bsrc.innerHTML = 'Source: <a href="' + esc(B.source.url) + '" target="_blank" rel="noopener">' + esc(B.source.title) + '</a> (' + esc(B.source.publisher) + ' · ' + esc(B.source.licence) + ') · <code>out/eu-budget-series.json</code>';
    }

    arr(document.querySelectorAll('#eu-bud-years .ypill')).forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-eyr') === budYear); });
    arr(document.querySelectorAll('#eu-bud-scopes .upill')).forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-escope') === budScope); });
    arr(document.querySelectorAll('#eu-bud-level .mpill')).forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-elvl') === budLevel); });
  }

  arr(document.querySelectorAll('#eu-bud-years .ypill')).forEach(function(b){ b.addEventListener('click', function(){ budYear = b.getAttribute('data-eyr'); renderBudgetView(); }); });
  arr(document.querySelectorAll('#eu-bud-scopes .upill')).forEach(function(b){ b.addEventListener('click', function(){ budScope = b.getAttribute('data-escope'); renderBudgetView(); }); });
  arr(document.querySelectorAll('#eu-bud-level .mpill')).forEach(function(b){ b.addEventListener('click', function(){ budLevel = b.getAttribute('data-elvl'); budSelId = null; renderBudgetView(); }); });

  /* ==========================================================================
     VIEW 2: EUROPEAN POLITICAL PARTIES & APPF DONATIONS
     ========================================================================== */
  var epMetric = '2025';
  var epSelId = null;
  var donQuery = '';
  var donYear = 'all';
  var donCls = 'all';

  function renderDonationsTable(){
    var P = EU.parties || {};
    var D = P.donations || {};
    var allDon = D.named_donations || [];
    var q = donQuery.trim().toLowerCase();
    var filtered = allDon.filter(function(r){
      if (donYear !== 'all' && String(r.year) !== donYear) return false;
      if (donCls !== 'all' && r.recipient_class !== donCls) return false;
      if (!q) return true;
      var hay = (r.donor_name + ' ' + r.recipient_abbr + ' ' + r.recipient_name + ' ' + r.country).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    var cnt = document.getElementById('eu-p-don-count');
    if (cnt) cnt.textContent = filtered.length + ' / ' + allDon.length + (isNl() ? ' meldingen' : ' disclosures');
    var dtbl = document.getElementById('eu-p-donations-table');
    if (dtbl) {
      dtbl.innerHTML = tbl(
        isNl()
          ? ['Jaar', 'Ontvanger', 'Klasse', 'Donateur (rechtspersoon)', 'Land', 'Bedrag', 'Melding']
          : ['Year', 'Recipient', 'Class', 'Donor (legal person)', 'Country', 'Amount', 'Disclosure'],
        filtered.slice(0, 120).map(function(r){
          return [
            '<span class="n">' + r.year + '</span>',
            '<b>' + esc(r.recipient_abbr) + '</b> <span class="muted" style="font-size:11px">' + esc(r.recipient_name) + '</span>',
            esc(r.recipient_class),
            '<span title="' + esc(r.donor_name) + '">' + orgLinks(r, esc(r.donor_norm || r.donor_name)) + '</span>',
            esc(r.country),
            '<span class="n" data-tip="' + esc(fmtE(r.amount_eur)) + '">' + fmtC(r.amount_eur) + '</span>',
            esc(r.disclosure_type === 'immediate_over_12k' ? '>€ 12 k immediate' : 'Annual accounts')
          ];
        })
      );
    }
  }

  function renderPartiesView(){
    var P = EU.parties || {};
    var S = P.summary || {};
    var D = P.donations || {};
    var DS = D.summary || {};
    var list = P.parties_entities_list || [];
    var npTxt = isNl() ? 'niet gepubliceerd' : 'not published';

    var lede = document.getElementById('eu-p-lede');
    if (lede) {
      lede.innerHTML = isNl()
        ? 'Het Europees Parlement kende in 2025 <b>' + fmtC(S.parties_2025_max_eur) + '</b> aan subsidieplafonds toe aan <b>' + S.parties_2025_count + ' Europese partijen</b> (betalingen 2024–2025 zijn nog niet gepubliceerd). Daarbovenop meldde APPF <b>' + fmtC(DS.annual_parties_contrib_eur) + '</b> aan lidbijdragen (2022–2024) en <b>' + DS.named_legal_donations_rows + ' rechtspersoon-donaties</b> (2022–2026).'
        : 'The European Parliament awarded <b>' + fmtC(S.parties_2025_max_eur) + '</b> in 2025 grant ceilings to <b>' + S.parties_2025_count + ' European political parties</b> (2024–2025 final payments remain unpublished). Alongside Parliament funds, APPF accounts record <b>' + fmtC(DS.annual_parties_contrib_eur) + '</b> in member contributions (2022–2024) and <b>' + DS.named_legal_donations_rows + ' named corporate/organisational donations</b> across parties and foundations (2022–2026).';
    }

    var kpis = document.getElementById('eu-p-kpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? '2025 EP-plafonds (partijen)' : '2025 EP Ceilings (Parties)') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(S.parties_2025_max_eur)) + '">' + fmtC(S.parties_2025_max_eur) + '</div>' +
          '<div class="kpi-sub">' + S.parties_2025_count + (isNl() ? ' partijen · betaling ' + npTxt : ' parties · payment not published') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Cumulatief EP betaald (2004–23)' : 'Cumulative EP Paid (2004–23)') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(S.parties_cum_final_eur)) + '">' + fmtC(S.parties_cum_final_eur) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'van ' : 'of ') + fmtC(S.parties_cum_max_eur) + (isNl() ? ' plafond' : ' cumulative ceiling') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'APPF lidbijdragen (2022–24)' : 'APPF Member Contributions (22–24)') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(DS.annual_parties_contrib_eur)) + '">' + fmtC(DS.annual_parties_contrib_eur) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Nationale partijen aan EU-partijen' : 'National parties → European parties') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Bedrijfsdonaties (2022–26)' : 'Named Legal Donations (22–26)') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(DS.named_legal_donations_total_eur)) + '">' + fmtC(DS.named_legal_donations_total_eur) + '</div>' +
          '<div class="kpi-sub">' + DS.named_legal_donations_rows + (isNl() ? ' donaties · ' : ' gifts · ') + DS.distinct_named_donors + (isNl() ? ' donateurs' : ' named donors') + '</div></div>';
    }

    function metricVal(e){
      if (epMetric === 'cum_max') return e.total_max_eur || 0;
      if (epMetric === 'cum_final') return e.total_final_eur || 0;
      if (epMetric === 'contrib') return e.appf_contrib_2022_2024_eur || 0;
      if (epMetric === 'donations') return (e.appf_donations_2022_2024_eur || 0) + (e.appf_donations_2025_2026_eur || 0);
      return e.max_2025_eur || 0;
    }

    function partyShort(e){
      if (e.abbr) return e.abbr;
      var low = (e.name || '').toLowerCase();
      if (low.indexOf('movement for a europe') !== -1) return 'MELD';
      if (low.indexOf('europeans united for democracy') !== -1) return 'EUD';
      if (low.indexOf('direct democracy') !== -1) return 'ADDE';
      if (low.indexOf('alliance européenne') !== -1 || low.indexOf('national movements') !== -1) return 'AEMN';
      if (low.indexOf('peace and freedom') !== -1) return 'APF';
      if (low.indexOf('european alliance for freedom') !== -1) return 'EAF';
      if (low.indexOf('indepen') !== -1) return 'IND/DEM';
      if (low.indexOf('union for europe') !== -1) return 'UEN';
      return e.name.split('(')[0].trim().slice(0, 14);
    }

    var pool = list.filter(function(e){ return metricVal(e) > 0; });
    if (!pool.length) pool = list;
    var items = pool.map(function(e){
      var val = metricVal(e);
      var unpaidFrac = (epMetric === 'cum_max' && e.total_max_eur) ? Math.max(0, 1 - e.total_final_eur / e.total_max_eur) : ((epMetric === '2025' && e.max_2025_eur) ? 1 : 0);
      return {
        id: e.id,
        label: e.name,
        shortLabel: partyShort(e),
        value: Math.max(1, val),
        valLabel: fmtC(val),
        accentShare: unpaidFrac,
        baseStroke: '#39434b',
        accentStroke: '#9a2c25',
        fill: '#fffdf8',
        tip: e.name + '\n2025 ceiling: ' + fmtE(e.max_2025_eur) + '\nCum. paid: ' + fmtE(e.total_final_eur) + '\nAPPF contrib: ' + fmtE(e.appf_contrib_2022_2024_eur),
        raw: e
      };
    });

    if (!items.some(function(x){ return x.id === epSelId; }) && items.length) epSelId = items[0].id;
    A.renderBubbleSVG(document.getElementById('eu-p-bubbles'), A.packCircles(items, 540, 390), epSelId, [], function(id){
      epSelId = id;
      renderPartiesView();
    });

    var pills = document.getElementById('eu-p-pills');
    if (pills) {
      pills.innerHTML = list.map(function(e){
        return '<button type="button" class="bpill' + (e.id === epSelId ? ' selected' : '') + '" data-bid="' + esc(e.id) + '">' + esc(partyShort(e)) + '</button>';
      }).join('');
      arr(pills.querySelectorAll('.bpill')).forEach(function(b){
        b.addEventListener('click', function(){ epSelId = b.getAttribute('data-bid'); renderPartiesView(); });
      });
    }

    var dossier = document.getElementById('eu-p-dossier');
    var sel = list.filter(function(e){ return e.id === epSelId; })[0] || list[0];
    if (dossier && sel) {
      var recentY = sel.years.slice(-6).reverse();
      var partyDons = (D.named_donations || []).filter(function(d){ return d.recipient_class === 'parties' && sel.abbr && d.recipient_abbr === sel.abbr; }).slice(0, 6);
      var appfDonTot = (sel.appf_donations_2022_2024_eur || 0) + (sel.appf_donations_2025_2026_eur || 0);
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + orgLinks(sel, esc(sel.name), { noBold: true, showAppf: true }) + '</h3>' +
          '<div class="dossier-sub">' + esc(sel.min_year + '–' + sel.max_year + (sel.affiliated_foundation ? ' · ' + (isNl() ? 'Stichting: ' : 'Think tank: ') + sel.affiliated_foundation : '')) + '</div>' +
          (sel.ep_group_abbr ? '<div class="eu-badges"><span class="eu-badge teal">' + esc((isNl() ? 'EP-fractie: ' : 'EP group: ') + sel.ep_group_abbr) + '</span>' + (sel.political_family ? '<span class="eu-badge">' + esc(sel.political_family) + '</span>' : '') + '</div>' : '') +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'EP-plafond 2025' : '2025 EP Ceiling') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.max_2025_eur)) + '">' + fmtC(sel.max_2025_eur) + '</div><div class="ds">' + (sel.max_2025_eur == null ? (isNl() ? 'niet actief 2025' : 'not in 2025 list') : 'maximum awarded') + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Cumulatief EP betaald' : 'Cum. EP Paid') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.total_final_eur)) + '">' + fmtC(sel.total_final_eur) + '</div><div class="ds">' + (isNl() ? 'plafond ' : 'of ') + fmtC(sel.total_max_eur) + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Lidbijdragen (22–24)' : 'Member Contrib. (22–24)') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.appf_contrib_2022_2024_eur)) + '">' + fmtC(sel.appf_contrib_2022_2024_eur) + '</div><div class="ds">' + (sel.member_contributors_listed ? sel.member_contributors_listed + (isNl() ? ' leden' : ' member parties') : 'APPF') + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Donaties (22–26)' : 'Donations (22–26)') + '</div><div class="dv" data-tip="2022-24: ' + esc(fmtE(sel.appf_donations_2022_2024_eur)) + ' | 2025-26 >12k: ' + esc(fmtE(sel.appf_donations_2025_2026_eur)) + '">' + fmtC(appfDonTot) + '</div><div class="ds">' + (isNl() ? 'APPF-meldingen' : 'APPF disclosures') + '</div></div>' +
        '</div>' +
        (sel.appf_programme
          ? '<blockquote class="eu-quote">“' + esc(sel.appf_programme) + '”<span class="eu-quote-cite">' + (isNl() ? 'APPF-samenvatting politiek programma (wettelijk register)' : 'APPF statutory political programme summary') + '</span></blockquote>'
          : (sel.ep_group_abbr ? '<div class="d-note">' + (isNl() ? 'Geen samenvattend programma gepubliceerd op de APPF-overzichtspagina (geverifieerd).' : 'No summary programme published on APPF registered-parties page (verified).') + '</div>' : '')) +
        '<div class="d-block"><h4>' + (isNl() ? 'EP-subsidies (plafond → definitief betaald)' : 'EP grants (ceiling → final paid)') + '</h4><ul class="d-list">' +
          recentY.map(function(y){
            var fTxt = y.final_amount_eur == null ? '<span class="na">' + npTxt + '</span>' : '<span class="nw">' + fmtC(y.final_amount_eur) + '</span>';
            return '<li><span class="d-name"><b>' + y.year + '</b></span><span><span class="muted">' + fmtC(y.maximum_awarded_eur) + '</span> → ' + fTxt + '</span></li>';
          }).join('') +
        '</ul></div>' +
        (partyDons.length ? '<div class="d-block"><h4>' + (isNl() ? 'Recente gemelde bedrijfsdonaties' : 'Recent named legal-person donations') + '</h4><ul class="d-list">' +
          partyDons.map(function(d){
            return '<li><span class="d-name" title="' + esc(d.donor_name) + '">' + orgLinks(d, esc(d.year + ' · ' + d.donor_name), { noBold: true }) + '</span><span class="nw">' + fmtC(d.amount_eur) + '</span></li>';
          }).join('') + '</ul></div>' : '');
    }

    var yearly = P.parties_by_year || [];
    var yrBox = document.getElementById('eu-p-yearly-bars');
    if (yrBox && yearly.length) {
      var W = 500, H = 195, pL = 44, pR = 10, pT = 10, pB = 26;
      var iW = W - pL - pR, iH = H - pT - pB;
      var maxY = Math.max.apply(null, yearly.map(function(y){ return y.max_awarded_eur || 0; })) || 50e6;
      var stepX = iW / yearly.length;
      var bw = Math.max(4, stepX * 0.38);
      function py(v){ return pT + iH - (Math.max(0, v || 0) / maxY) * iH; }
      var gSvg = [0, 20e6, 40e6].map(function(v){
        var yy = py(v).toFixed(1);
        return '<line x1="' + pL + '" y1="' + yy + '" x2="' + (W - pR) + '" y2="' + yy + '" stroke="' + (v === 0 ? '#9c9689' : '#e6e1d3') + '" stroke-dasharray="' + (v === 0 ? 'none' : '3,3') + '"/>' +
          '<text x="' + (pL - 6) + '" y="' + (+yy + 3.5).toFixed(1) + '" text-anchor="end" font-size="9.5" fill="#686d73" font-family="var(--num)">' + (v === 0 ? '€0' : ('€' + (v / 1e6) + 'm')) + '</text>';
      }).join('');
      var bSvg = yearly.map(function(y, i){
        var x0 = pL + i * stepX + 2;
        var yM = py(y.max_awarded_eur), hM = Math.max(0, py(0) - yM);
        var paid = y.paid_entities > 0 ? y.final_paid_eur : 0;
        var yF = py(paid), hF = Math.max(0, py(0) - yF);
        var tip = y.year + ' (' + y.entities + ' parties)\nCeiling: ' + fmtE(y.max_awarded_eur) + '\nFinal paid: ' + (y.paid_entities > 0 ? fmtE(y.final_paid_eur) + (y.interim_entities ? ' (' + y.interim_entities + ' interim, printed 0**)' : '') : npTxt);
        var lbl = (y.year % 5 === 0)
          ? '<text x="' + (x0 + bw).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="9.5" fill="#525558" font-family="var(--num)">' + y.year + '</text>' : '';
        return '<rect x="' + x0.toFixed(1) + '" y="' + yM.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hM.toFixed(1) + '" fill="#39434b" rx="1"/>' +
          (hF > 0 ? '<rect x="' + (x0 + bw).toFixed(1) + '" y="' + yF.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hF.toFixed(1) + '" fill="#9a2c25" rx="1"/>' : '') +
          lbl +
          '<rect x="' + (pL + i * stepX).toFixed(1) + '" y="' + pT + '" width="' + stepX.toFixed(1) + '" height="' + iH + '" fill="transparent" data-tip="' + esc(tip) + '"/>';
      }).join('');
      yrBox.innerHTML =
        '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:6px;font-family:var(--sans);font-size:11px;color:var(--muted)">' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#39434b;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Maximum plafond' : 'Maximum awarded ceiling') + '</span>' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#9a2c25;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Definitief betaald' : 'Final paid') + '</span>' +
        '</div>' +
        '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block">' + gSvg + bSvg + '</svg>';
    }

    var appfBox = document.getElementById('eu-p-appf-bars');
    if (appfBox && (D.by_year || []).length) {
      var aby = D.by_year;
      var maxA = Math.max.apply(null, aby.map(function(r){ return Math.max(r.parties_contrib_eur || 0, r.parties_donations_eur || 0, r.foundations_contrib_eur || 0); }));
      appfBox.innerHTML =
        '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:8px;font-family:var(--sans);font-size:11px;color:var(--muted)">' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#2f6c6d;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Lidbijdragen (partijen)' : 'Member contributions (parties)') + '</span>' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#9a2c25;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Gemelde donaties (partijen + stichtingen)' : 'Legal-person & annual donations') + '</span>' +
        '</div>' +
        aby.map(function(r){
          var wc = maxA && r.parties_contrib_eur != null ? (100 * r.parties_contrib_eur / maxA) : 0;
          var wd = maxA ? (100 * ((r.parties_donations_eur || 0) + (r.foundations_donations_eur || 0)) / maxA) : 0;
          var cTxt = r.parties_contrib_eur == null ? '<span class="na">' + (isNl() ? 'alleen >€12k' : '>€12k only') + '</span>' : fmtC(r.parties_contrib_eur);
          var dTot = (r.parties_donations_eur || 0) + (r.foundations_donations_eur || 0);
          return '<div style="display:grid;grid-template-columns:44px 1fr 165px;gap:8px;align-items:center;margin-bottom:7px;font-family:var(--sans);font-size:11px">' +
            '<span style="font-family:var(--num);font-weight:700">' + r.year + '</span>' +
            '<div style="display:flex;flex-direction:column;gap:2px">' +
              '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + wc.toFixed(1) + '%;height:100%;background:#2f6c6d"></div></div>' +
              '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + wd.toFixed(1) + '%;height:100%;background:#9a2c25"></div></div>' +
            '</div>' +
            '<span class="n">' + cTxt + ' / ' + fmtC(dTot) + '</span>' +
          '</div>';
        }).join('');
    }

    var specBox = document.getElementById('eu-p-spectrum');
    if (specBox && (P.by_political_group || []).length) {
      var grps = P.by_political_group;
      var maxEp = Math.max.apply(null, grps.map(function(g){ return g.ep_2025_total_eur || 0; })) || 1;
      var maxPriv = Math.max.apply(null, grps.map(function(g){ return (g.appf_contrib_2022_2024_eur || 0) + (g.appf_donations_2022_2026_eur || 0); })) || 1;
      specBox.innerHTML =
        '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:10px;font-family:var(--sans);font-size:11px;color:var(--muted)">' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#39434b;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'EP-plafond partij (2025)' : 'EP Party ceiling (2025)') + '</span>' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#76828b;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'EP-plafond stichting (2025)' : 'EP Foundation ceiling (2025)') + '</span>' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#2f6c6d;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'APPF-lidbijdragen (2022–24)' : 'APPF member contributions (2022–24)') + '</span>' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#9a2c25;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'APPF-rechtspersoondonaties (2022–26)' : 'APPF legal-person donations (2022–26)') + '</span>' +
        '</div>' +
        grps.map(function(g){
          var wp = 100 * (g.ep_2025_parties_eur || 0) / maxEp;
          var wf = 100 * (g.ep_2025_foundations_eur || 0) / maxEp;
          var wc = 100 * (g.appf_contrib_2022_2024_eur || 0) / maxPriv;
          var wd = 100 * (g.appf_donations_2022_2026_eur || 0) / maxPriv;
          var tip = g.ep_group + ' (' + g.party_abbrs.join(', ') + ')\nEP 2025 total: ' + fmtE(g.ep_2025_total_eur) + '\nMember contrib (22–24): ' + fmtE(g.appf_contrib_2022_2024_eur) + '\nDonations (22–26): ' + fmtE(g.appf_donations_2022_2026_eur);
          return '<div style="display:grid;grid-template-columns:175px 1fr 225px;gap:10px;align-items:center;padding:5px 0;border-bottom:1px solid var(--rule2);font-family:var(--sans);font-size:11.5px" data-tip="' + esc(tip) + '">' +
            '<div><b>' + esc(g.ep_group_abbr) + '</b><div class="muted" style="font-size:10px">' + esc(g.party_abbrs.join(' + ')) + (g.foundation_abbrs.length ? ' · ' + esc(g.foundation_abbrs.join(', ')) : '') + '</div></div>' +
            '<div style="display:flex;flex-direction:column;gap:3px">' +
              '<div style="display:flex;height:7px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + wp.toFixed(1) + '%;background:#39434b"></div><div style="width:' + wf.toFixed(1) + '%;background:#76828b"></div></div>' +
              '<div style="display:flex;height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + wc.toFixed(1) + '%;background:#2f6c6d"></div><div style="width:' + wd.toFixed(1) + '%;background:#9a2c25"></div></div>' +
            '</div>' +
            '<div class="n" style="font-size:11px"><b>' + fmtC(g.ep_2025_total_eur) + '</b> EP · <span style="color:#2f6c6d">' + fmtC(g.appf_contrib_2022_2024_eur) + '</span> · <span style="color:#9a2c25">' + fmtC(g.appf_donations_2022_2026_eur) + '</span></div>' +
          '</div>';
        }).join('');
    }

    var tdTbl = document.getElementById('eu-p-donors-top-table');
    if (tdTbl) {
      tdTbl.innerHTML = tbl(
        isNl()
          ? ['Donateur (rechtspersoon)', 'Land', 'Giften', 'Ontvangende partijen/stichtingen', 'Jaren', 'Totaal (2022–26)']
          : ['Donor (legal person)', 'Country', 'Disclosures', 'Recipients funded', 'Years', 'Total (2022–26)'],
        (D.top_corporate_donors || []).slice(0, 20).map(function(d){
          return [
            orgLinks(d, esc(d.donor)),
            esc(d.country),
            '<span class="n">' + d.donations + '</span>',
            esc((d.recipients || []).join(', ')),
            esc((d.years || []).join(', ')),
            '<span class="n" data-tip="' + esc(fmtE(d.total_eur)) + '">' + fmtC(d.total_eur) + '</span>'
          ];
        })
      );
    }

    renderDonationsTable();

    var ptbl = document.getElementById('eu-p-table');
    if (ptbl) {
      ptbl.innerHTML = tbl(
        ['Party', 'Span', '2025 Ceiling', 'Cum. Ceiling', 'Cum. Paid', 'Member Contrib. (22–24)'],
        list.map(function(e){
          return [
            orgLinks(e, esc(e.name)),
            esc(e.min_year + '–' + e.max_year),
            '<span class="n" data-tip="' + esc(fmtE(e.max_2025_eur)) + '">' + (e.max_2025_eur == null ? '<span class="na">n/a</span>' : fmtC(e.max_2025_eur)) + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(e.total_max_eur)) + '">' + fmtC(e.total_max_eur) + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(e.total_final_eur)) + '">' + fmtC(e.total_final_eur) + '</span>',
            '<span class="n">' + (e.appf_contrib_2022_2024_eur != null ? fmtC(e.appf_contrib_2022_2024_eur) : 'n/a') + '</span>'
          ];
        })
      );
    }
    var ltbl = document.getElementById('eu-p-legacy-table');
    if (ltbl) {
      ltbl.innerHTML = tbl(
        ['Legacy edition', 'Class', 'Rows', 'Entities', 'N/A finals', 'Dash zeros', 'Text-layer check'],
        (P.legacy_sources || []).map(function(s){
          return [
            esc(s.source), esc(s.kind), '<span class="n">' + s.rows + '</span>', '<span class="n">' + s.blocks + '</span>',
            '<span class="n">' + s.na_final_count + '</span>', '<span class="n">' + s.dash_printed_null + '</span>',
            esc(s.text_layer_check.maximum_awarded + ' max, ' + s.text_layer_check.final_amount + ' final')
          ];
        })
      );
    }

    var psrc = document.getElementById('eu-p-src');
    if (psrc) {
      psrc.innerHTML = 'Sources: European Parliament funding PDFs (2004–2025) &amp; <a href="https://www.appf.europa.eu/en/donations-and-contributions" target="_blank" rel="noopener">APPF Contributions &amp; Donations (2022–2026)</a> · <code>out/eu-party-amounts-parties.json</code>, <code>out/eu-party-donations.json</code>';
    }

    arr(document.querySelectorAll('#eu-p-metric .mpill')).forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-epm') === epMetric); });
  }

  arr(document.querySelectorAll('#eu-p-metric .mpill')).forEach(function(b){ b.addEventListener('click', function(){ epMetric = b.getAttribute('data-epm'); renderPartiesView(); }); });
  var donS = document.getElementById('eu-don-search');
  if (donS) donS.addEventListener('input', function(){ donQuery = donS.value || ''; renderDonationsTable(); });
  var donY = document.getElementById('eu-don-year');
  if (donY) donY.addEventListener('change', function(){ donYear = donY.value; renderDonationsTable(); });
  var donC = document.getElementById('eu-don-cls');
  if (donC) donC.addEventListener('change', function(){ donCls = donC.value; renderDonationsTable(); });

  /* ==========================================================================
     VIEW 3: EU THINK TANKS & POLITICAL FOUNDATIONS
     ========================================================================== */
  var ttMode = 'foundations';
  var ttSelId = null;
  var ttQuery = '';
  var ttFocusFilter = 'all';

  function renderThinkTanksRegTable(){
    var TT = (EU.think_tanks && EU.think_tanks.register_think_tanks) || {};
    var pool = TT.top_organisations || [];
    var q = ttQuery.trim().toLowerCase();
    var filtered = pool.filter(function(r){
      if (ttFocusFilter !== 'all' && r.policy_focus !== ttFocusFilter) return false;
      if (!q) return true;
      return (r.name + ' ' + (r.acronym || '') + ' ' + r.country + ' ' + (r.city || '') + ' ' + (r.policy_focus || '')).toLowerCase().indexOf(q) !== -1;
    });
    var tblEl = document.getElementById('eu-tt-reg-table');
    if (tblEl) {
      tblEl.innerHTML = tbl(
        isNl()
          ? ['Organisatie (Categorie IV)', 'Oriëntatie & beleidsfocus', 'Land', 'EP-passen', 'FTE', 'Opgegeven subsidies', 'Totale begroting (org.)']
          : ['Organisation (Category IV)', 'Orientation & Policy Focus', 'Country', 'EP Passes', 'FTE', 'Declared Grants', 'Declared Total Budget'],
        filtered.map(function(t){
          var focusNote = (t.goals_excerpt ? t.goals_excerpt : '') + (t.leg_excerpt ? ' | EU files: ' + t.leg_excerpt : '');
          return [
            '<span title="' + esc(focusNote || t.id) + '">' + orgLinks(t, esc(t.name) + (t.acronym ? ' <span class="muted">(' + esc(t.acronym) + ')</span>' : '')) + '</span>',
            irBadge(t.interest_represented) + (t.policy_focus ? '<div class="muted" style="font-size:10.5px;margin-top:2px">' + esc(t.policy_focus) + '</div>' : ''),
            esc(t.country),
            '<span class="n">' + (t.ep_passes || 0) + '</span>',
            '<span class="n">' + (t.fte || 0) + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(t.eu_grants_eur)) + '">' + (t.eu_grants_eur ? fmtC(t.eu_grants_eur) : '<span class="na">€ 0</span>') + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(t.declared_budget_eur)) + '">' + (t.declared_budget_eur != null ? fmtC(t.declared_budget_eur) : (t.cost_mid_eur != null ? fmtC(t.cost_mid_eur) + ' (cost)' : '<span class="na">n/a</span>')) + '</span>'
          ];
        })
      );
    }
  }

  function renderThinkTanksView(){
    var P = EU.parties || {};
    var S = P.summary || {};
    var D = P.donations || {};
    var DS = D.summary || {};
    var flist = P.foundations_entities_list || [];
    var TT = (EU.think_tanks && EU.think_tanks.register_think_tanks) || {};
    var TTS = TT.summary || {};
    var npTxt = isNl() ? 'niet gepubliceerd' : 'not published';

    var lede = document.getElementById('eu-tt-lede');
    if (lede) {
      lede.innerHTML = isNl()
        ? 'Europese denktanks vallen uiteen in twee sporen: <b>15 officiële politieke stichtingen</b> die verbonden zijn aan EU-partijen (<b>' + fmtC(S.foundations_2025_max_eur) + '</b> EP-plafonds in 2025), en <b>' + nfInt(TTS.organisations) + ' onafhankelijke denktanks en onderzoeksinstellingen</b> in Categorie IV van het Transparantieregister.'
        : 'Brussels policy research splits into two official tracks: <b>15 European political foundations</b> affiliated to EU parties (<b>' + fmtC(S.foundations_2025_max_eur) + '</b> in 2025 EP ceilings plus APPF member &amp; corporate funds), and <b>' + nfInt(TTS.organisations) + ' independent think tanks &amp; research institutions</b> registered in Category IV of the EU Transparency Register.';
    }

    var kpis = document.getElementById('eu-tt-kpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? 'EP-stichtingen (2025 plafond)' : 'Party Foundations (2025 EP)') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(S.foundations_2025_max_eur)) + '">' + fmtC(S.foundations_2025_max_eur) + '</div>' +
          '<div class="kpi-sub">' + S.foundations_2025_count + (isNl() ? ' stichtingen · ' : ' foundations · ') + fmtC(S.foundations_cum_final_eur) + (isNl() ? ' betaald t/m 23' : ' paid to 2023') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'APPF stichtingen (2022–24)' : 'APPF Foundations Income (22–24)') + '</div>' +
          '<div class="kpi-val" data-tip="Contributions: ' + esc(fmtE(DS.annual_foundations_contrib_eur)) + ' | Donations: ' + esc(fmtE(DS.annual_foundations_donations_eur)) + '">' + fmtC((DS.annual_foundations_contrib_eur || 0) + (DS.annual_foundations_donations_eur || 0)) + '</div>' +
          '<div class="kpi-sub">' + fmtC(DS.annual_foundations_contrib_eur) + ' contrib. + ' + fmtC(DS.annual_foundations_donations_eur) + ' don.</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Transparantieregister Cat. IV' : 'Transparency Register Cat. IV') + '</div>' +
          '<div class="kpi-val">' + nfInt(TTS.organisations) + '</div>' +
          '<div class="kpi-sub">' + nfInt(TTS.ep_passes) + (isNl() ? ' EP-passen · ' : ' EP passes · ') + nfInt(Math.round(TTS.fte || 0)) + ' FTE</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Opgegeven subsidies (Cat. IV)' : 'Declared Grants (Cat. IV)') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(TTS.eu_grants_eur)) + '">' + fmtC(TTS.eu_grants_eur) + '</div>' +
          '<div class="kpi-sub">' + nfInt(TTS.orgs_with_eu_grants) + (isNl() ? ' instellingen melden subsidies' : ' orgs declaring grants') + '</div></div>';
    }

    var items = [];
    if (ttMode === 'foundations') {
      items = flist.map(function(f){
        var val = f.max_2025_eur || f.total_max_eur || 0;
        var unpaid = f.total_max_eur ? Math.max(0, 1 - f.total_final_eur / f.total_max_eur) : 0;
        return {
          id: 'F:' + f.id,
          label: f.name,
          shortLabel: f.abbr || f.name.split(' ')[0],
          value: Math.max(1, val),
          valLabel: fmtC(val),
          accentShare: unpaid,
          baseStroke: '#39434b',
          accentStroke: '#9a2c25',
          fill: '#fffdf8',
          tip: f.name + '\n2025 ceiling: ' + fmtE(f.max_2025_eur) + '\nCum. paid: ' + fmtE(f.total_final_eur),
          kind: 'found',
          raw: f
        };
      });
    } else {
      var rPool = ttMode === 'grants' ? (TT.top_by_grants || []) : (TT.top_by_access || []);
      items = rPool.slice(0, 18).map(function(t){
        var val = ttMode === 'grants' ? (t.eu_grants_eur || 1) : ((t.ep_passes || 0) * 1e6 + (t.cost_mid_eur || 0) + 1);
        return {
          id: 'T:' + t.id,
          label: t.name,
          shortLabel: t.acronym || t.name.slice(0, 16),
          value: Math.max(1, val),
          valLabel: ttMode === 'grants' ? fmtC(t.eu_grants_eur) : ((t.ep_passes || 0) + ' passes'),
          accentShare: (t.eu_grants_eur > 0 ? 0.35 : 0),
          baseStroke: '#2f6c6d',
          accentStroke: '#9a2c25',
          fill: '#fffdf8',
          tip: t.name + ' (' + t.country + ')\nEP passes: ' + t.ep_passes + '\nGrants: ' + fmtE(t.eu_grants_eur),
          kind: 'tt',
          raw: t
        };
      });
    }

    if (!items.some(function(x){ return x.id === ttSelId; }) && items.length) ttSelId = items[0].id;
    A.renderBubbleSVG(document.getElementById('eu-tt-bubbles'), A.packCircles(items, 540, 390), ttSelId, [], function(id){
      ttSelId = id;
      renderThinkTanksView();
    });

    var pills = document.getElementById('eu-tt-pills');
    if (pills) {
      pills.innerHTML = items.map(function(it){
        return '<button type="button" class="bpill' + (it.id === ttSelId ? ' selected' : '') + '" data-bid="' + esc(it.id) + '">' + esc(it.shortLabel) + '</button>';
      }).join('');
      arr(pills.querySelectorAll('.bpill')).forEach(function(b){
        b.addEventListener('click', function(){ ttSelId = b.getAttribute('data-bid'); renderThinkTanksView(); });
      });
    }

    var dossier = document.getElementById('eu-tt-dossier');
    var selItem = items.filter(function(x){ return x.id === ttSelId; })[0];
    if (dossier && selItem && selItem.kind === 'found') {
      var f = selItem.raw;
      var fdons = (D.named_donations || []).filter(function(d){ return d.recipient_class === 'foundations' && f.abbr && d.recipient_abbr === f.abbr; }).slice(0, 5);
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + orgLinks(f, esc(f.name), { noBold: true, showAppf: true }) + '</h3>' +
          '<div class="dossier-sub">' + esc(f.min_year + '–' + f.max_year + (f.affiliated_party ? ' · ' + (isNl() ? 'Verbonden aan: ' : 'Affiliated party: ') + f.affiliated_party : '')) + '</div>' +
          (f.ep_group_abbr ? '<div class="eu-badges"><span class="eu-badge teal">' + esc((isNl() ? 'EP-fractie: ' : 'EP group: ') + f.ep_group_abbr) + '</span>' + (f.political_family ? '<span class="eu-badge">' + esc(f.political_family) + '</span>' : '') + (f.tr_ep_passes != null ? '<span class="eu-badge gold">' + f.tr_ep_passes + ' TR EP passes</span>' : '') + '</div>' : '') +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">2025 EP Ceiling</div><div class="dv" data-tip="' + esc(fmtE(f.max_2025_eur)) + '">' + fmtC(f.max_2025_eur) + '</div><div class="ds">' + (f.max_2025_eur == null ? 'not in 2025' : 'maximum awarded') + '</div></div>' +
          '<div class="d-stat"><div class="dl">Cum. EP Paid</div><div class="dv" data-tip="' + esc(fmtE(f.total_final_eur)) + '">' + fmtC(f.total_final_eur) + '</div><div class="ds">of ' + fmtC(f.total_max_eur) + '</div></div>' +
          '<div class="d-stat"><div class="dl">APPF Contrib. (22–24)</div><div class="dv" data-tip="' + esc(fmtE(f.appf_contrib_2022_2024_eur)) + '">' + fmtC(f.appf_contrib_2022_2024_eur) + '</div><div class="ds">' + (f.member_contributors_listed ? f.member_contributors_listed + ' member institutes' : 'APPF') + '</div></div>' +
          '<div class="d-stat"><div class="dl">APPF Donations (22–26)</div><div class="dv">' + fmtC((f.appf_donations_2022_2024_eur || 0) + (f.appf_donations_2025_2026_eur || 0)) + '</div><div class="ds">legal &amp; immediate</div></div>' +
        '</div>' +
        (f.tr_goals ? '<blockquote class="eu-quote">“' + esc(f.tr_goals) + '”<span class="eu-quote-cite">' + esc((f.tr_category || 'EU Transparency Register') + ' · self-declared goals') + '</span></blockquote>' : (f.appf_programme ? '<blockquote class="eu-quote">“' + esc(f.appf_programme) + '”<span class="eu-quote-cite">' + esc((f.affiliated_party || '') + ' APPF programme') + '</span></blockquote>' : '')) +
        (f.tr_leg_excerpt ? '<div class="d-note"><b>' + (isNl() ? 'TR-wetgevingsdossiers:' : 'TR legislative focus:') + '</b> ' + esc(f.tr_leg_excerpt) + '</div>' : '') +
        '<div class="d-block"><h4>Recent years (EP ceiling → paid)</h4><ul class="d-list">' +
          f.years.slice(-5).reverse().map(function(y){
            var fTxt = y.final_amount_eur == null ? '<span class="na">' + npTxt + '</span>' : '<span class="nw">' + fmtC(y.final_amount_eur) + '</span>';
            return '<li><span class="d-name"><b>' + y.year + '</b></span><span><span class="muted">' + fmtC(y.maximum_awarded_eur) + '</span> → ' + fTxt + '</span></li>';
          }).join('') +
        '</ul></div>' +
        (fdons.length ? '<div class="d-block"><h4>Recent named donors</h4><ul class="d-list">' +
          fdons.map(function(d){ return '<li><span class="d-name">' + orgLinks(d, esc(d.year + ' · ' + d.donor_name), { noBold: true }) + '</span><span class="nw">' + fmtC(d.amount_eur) + '</span></li>'; }).join('') +
        '</ul></div>' : '');
    } else if (dossier && selItem) {
      var t = selItem.raw;
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + orgLinks(t, esc(t.name), { noBold: true }) + '</h3>' +
          '<div class="dossier-sub">' + esc((t.city ? t.city + ', ' : '') + t.country + ' · TR ID ' + t.id) + '</div>' +
          '<div class="eu-badges">' + irBadge(t.interest_represented) + (t.policy_focus ? '<span class="eu-badge">' + esc(t.policy_focus) + '</span>' : '') + (t.has_forums ? '<span class="eu-badge teal">' + (isNl() ? 'EU-forum' : 'EU Forum') + '</span>' : '') + (t.has_intergroups ? '<span class="eu-badge">' + (isNl() ? 'EP-intergroep' : 'EP Intergroup') + '</span>' : '') + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'EP-passen' : 'EP Access Passes') + '</div><div class="dv">' + (t.ep_passes || 0) + '</div><div class="ds">' + (t.fte || 0) + ' FTE</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Opgegeven subsidies' : 'Declared Grants') + '</div><div class="dv" data-tip="' + esc(fmtE(t.eu_grants_eur)) + '">' + fmtC(t.eu_grants_eur) + '</div><div class="ds">EU / public</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Totale begroting' : 'Total Org. Budget') + '</div><div class="dv" data-tip="' + esc(fmtE(t.declared_budget_eur)) + '">' + (t.declared_budget_eur != null ? fmtC(t.declared_budget_eur) : '<span class="na">n/a</span>') + '</div><div class="ds">' + (isNl() ? 'gehele organisatie' : 'full institute budget') + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Lobbykostenklasse' : 'Cost Bracket (if any)') + '</div><div class="dv">' + (t.cost_mid_eur != null ? fmtC(t.cost_mid_eur) : '<span class="na">n/a</span>') + '</div><div class="ds">TR closed year</div></div>' +
        '</div>' +
        (t.goals_excerpt ? '<blockquote class="eu-quote">“' + esc(t.goals_excerpt) + '”<span class="eu-quote-cite">' + (isNl() ? 'Opgegeven missie (Transparantieregister)' : 'Self-declared goals (Transparency Register)') + '</span></blockquote>' : '') +
        (t.leg_excerpt ? '<div class="d-note"><b>' + (isNl() ? 'Beoogde EU-wetgeving:' : 'Target EU legislation:') + '</b> ' + esc(t.leg_excerpt) + '</div>' : '') +
        ((t.top_contributors && t.top_contributors.length) ? '<div class="d-block"><h4>' + (isNl() ? 'Opgegeven grote financiers' : 'Disclosed major contributors') + '</h4><ul class="d-list">' +
          t.top_contributors.map(function(cb){ return '<li><span class="d-name">' + esc(cb.name) + '</span><span class="nw">' + fmtC(cb.amount_eur) + '</span></li>'; }).join('') +
        '</ul></div>' : '') +
        ((t.interests && t.interests.length) ? '<div class="d-note"><b>Policy fields:</b> ' + esc(t.interests.join(', ')) + '</div>' : '');
    }

    // Party <-> foundation pairing table + countries bars + orientation & policy focus bars
    var affTbl = document.getElementById('eu-tt-aff-table');
    if (affTbl) {
      var pByA = {}; flist.forEach(function(x){ if (x.abbr) pByA[x.abbr] = x; });
      var partyByA = {}; (P.parties_entities_list || []).forEach(function(x){ if (x.abbr) partyByA[x.abbr] = x; });
      var profByP = {}; (D.political_profiles || []).forEach(function(pr){ profByP[pr.party_abbr] = pr; });
      affTbl.innerHTML = tbl(
        isNl()
          ? ['Partij', 'EP-fractie & richting', 'Gelieerde stichting', 'EP 2025', 'APPF (22–24)']
          : ['Party', 'EP Group & Orientation', 'Affiliated Foundation', 'Found. 2025 EP', 'APPF Contrib. (22–24)'],
        (D.affiliations || []).map(function(a){
          var fObj = pByA[a.foundation_abbr] || {};
          var ptObj = partyByA[a.party_abbr] || null;
          var prof = profByP[a.party_abbr] || {};
          return [
            ptObj ? orgLinks(ptObj, esc(a.party_abbr)) : ('<b>' + esc(a.party_abbr) + '</b>'),
            prof.ep_group_abbr ? ('<b>' + esc(prof.ep_group_abbr) + '</b> <span class="muted" style="font-size:10.5px">' + esc(prof.political_family) + '</span>') : '—',
            a.foundation_name ? orgLinks(fObj, esc(a.foundation_abbr + ' · ' + a.foundation_name), { noBold: true, showAppf: true }) : '—',
            '<span class="n">' + (fObj.max_2025_eur != null ? fmtC(fObj.max_2025_eur) : '—') + '</span>',
            '<span class="n">' + (fObj.appf_contrib_2022_2024_eur != null ? fmtC(fObj.appf_contrib_2022_2024_eur) : '—') + '</span>'
          ];
        })
      );
    }

    var oriBox = document.getElementById('eu-tt-orientation-bars');
    if (oriBox && (TT.by_interest_represented || []).length) {
      var oList = TT.by_interest_represented;
      var oTot = oList.reduce(function(s, x){ return s + (x.organisations || 0); }, 0) || 1;
      oriBox.innerHTML = oList.map(function(x){
        var pct = 100 * (x.organisations || 0) / oTot;
        var m = irMeta(x.short_key);
        var col = m.cls === 'teal' ? '#2f6c6d' : (m.cls === 'gold' ? '#a8823f' : '#9a2c25');
        return '<div style="margin-bottom:9px;font-family:var(--sans);font-size:11.5px">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px"><span>' + irBadge(x.short_key) + ' <span class="muted" style="font-size:10.5px">' + esc(x.interest_represented) + '</span></span><span class="n"><b>' + x.organisations + '</b> (' + fmtP(pct, 1) + ')</span></div>' +
          '<div style="height:7px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + pct.toFixed(1) + '%;height:100%;background:' + col + '"></div></div>' +
        '</div>';
      }).join('');
    }

    var focBox = document.getElementById('eu-tt-focus-bars');
    var focSel = document.getElementById('eu-tt-focus');
    if (focBox && (TT.by_policy_focus || []).length) {
      var fl = TT.by_policy_focus;
      var maxF = Math.max.apply(null, fl.map(function(x){ return x.organisations || 0; })) || 1;
      focBox.innerHTML = fl.map(function(x){
        var w = 100 * (x.organisations || 0) / maxF;
        return '<div style="display:grid;grid-template-columns:195px 1fr 86px;gap:8px;align-items:center;margin-bottom:5px;font-family:var(--sans);font-size:11px">' +
          '<span class="nw" title="' + esc(x.policy_focus) + '" style="overflow:hidden;text-overflow:ellipsis">' + esc(x.policy_focus) + '</span>' +
          '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + w.toFixed(1) + '%;height:100%;background:#39434b"></div></div>' +
          '<span class="n">' + x.organisations + ' (' + x.ep_passes + 'p)</span>' +
        '</div>';
      }).join('');
      if (focSel && focSel.options && focSel.options.length <= 1) {
        fl.forEach(function(x){
          var opt = document.createElement('option');
          opt.value = x.policy_focus;
          opt.textContent = x.policy_focus + ' (' + x.organisations + ')';
          focSel.appendChild(opt);
        });
      }
    }

    var tcBox = document.getElementById('eu-tt-countries-bars');
    if (tcBox && (TT.by_country || []).length) {
      var tcs = TT.by_country.slice(0, 12);
      var maxTc = Math.max.apply(null, tcs.map(function(c){ return c.organisations || 0; }));
      tcBox.innerHTML = tcs.map(function(c){
        var w = maxTc ? (100 * c.organisations / maxTc) : 0;
        return '<div style="display:grid;grid-template-columns:125px 1fr 110px;gap:8px;align-items:center;margin-bottom:6px;font-family:var(--sans);font-size:11px">' +
          '<span class="nw">' + esc(c.country) + '</span>' +
          '<div style="height:7px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + w.toFixed(1) + '%;height:100%;background:#2f6c6d"></div></div>' +
          '<span class="n">' + c.organisations + ' (' + c.ep_passes + 'p)</span>' +
        '</div>';
      }).join('');
    }

    renderThinkTanksRegTable();

    var ftbl = document.getElementById('eu-tt-found-table');
    if (ftbl) {
      ftbl.innerHTML = tbl(
        ['Foundation', 'Party', 'Span', '2025 EP Ceiling', 'Cum. Paid', 'APPF Contrib. (22–24)'],
        flist.map(function(f){
          return [
            orgLinks(f, esc(f.name)),
            esc(f.affiliated_party || '—'),
            esc(f.min_year + '–' + f.max_year),
            '<span class="n">' + (f.max_2025_eur != null ? fmtC(f.max_2025_eur) : 'n/a') + '</span>',
            '<span class="n">' + fmtC(f.total_final_eur) + '</span>',
            '<span class="n">' + (f.appf_contrib_2022_2024_eur != null ? fmtC(f.appf_contrib_2022_2024_eur) : 'n/a') + '</span>'
          ];
        })
      );
    }

    var ttsrc = document.getElementById('eu-tt-src');
    if (ttsrc) {
      ttsrc.innerHTML = 'Sources: EP foundation grant PDFs (2008–2025), APPF workbooks (2022–2026) &amp; EU Transparency Register Category IV (June 2026, CC BY 4.0) · <code>out/eu-lobbying.json</code>';
    }

    arr(document.querySelectorAll('#eu-tt-mode .mpill')).forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-ttm') === ttMode); });
  }

  arr(document.querySelectorAll('#eu-tt-mode .mpill')).forEach(function(b){ b.addEventListener('click', function(){ ttMode = b.getAttribute('data-ttm'); ttSelId = null; renderThinkTanksView(); }); });
  var ttS = document.getElementById('eu-tt-search');
  if (ttS) ttS.addEventListener('input', function(){ ttQuery = ttS.value || ''; renderThinkTanksRegTable(); });
  var ttF = document.getElementById('eu-tt-focus');
  if (ttF) ttF.addEventListener('change', function(){ ttFocusFilter = ttF.value; renderThinkTanksRegTable(); });

  /* ==========================================================================
     VIEW 4: EU LOBBYING (TRANSPARENCY REGISTER)
     ========================================================================== */
  var lobMetric = 'cost';
  var lobSelCat = null;
  var lobQuery = '';
  var lobCatFilter = 'all';
  var bgMetric = 'passes';
  var bgSelId = null;

  function renderLobbySpendersTable(){
    var L = EU.lobbying || {};
    var pool = L.top_spenders || [];
    var q = lobQuery.trim().toLowerCase();
    var filtered = pool.filter(function(r){
      if (lobCatFilter !== 'all' && r.category !== lobCatFilter) return false;
      if (!q) return true;
      return (r.name + ' ' + (r.acronym || '') + ' ' + r.country + ' ' + r.category + ' ' + (r.leg_excerpt || '')).toLowerCase().indexOf(q) !== -1;
    });
    var tblEl = document.getElementById('eu-lob-spenders-table');
    if (tblEl) {
      tblEl.innerHTML = tbl(
        isNl()
          ? ['Organisatie', 'Categorie', 'Belang & wetgevingsfocus', 'Land', 'Bandbreedte', 'EP-passen']
          : ['Organisation', 'Category', 'Interest & Legislative Focus', 'Country', 'Declared Cost Bracket', 'EP Passes'],
        filtered.map(function(o){
          var br = o.cost_max_eur != null ? (fmtC(o.cost_min_eur) + ' – ' + fmtC(o.cost_max_eur)) : ('≥ ' + fmtC(o.cost_min_eur));
          return [
            '<span title="' + esc((o.goals_excerpt ? o.goals_excerpt : o.name)) + '">' + orgLinks(o, esc(o.name)) + '</span>',
            esc(o.category),
            irBadge(o.interest_represented) + (o.leg_excerpt ? '<div class="muted" style="font-size:10.5px;margin-top:2px" title="' + esc(o.leg_excerpt) + '">' + esc(o.leg_excerpt.slice(0, 72) + (o.leg_excerpt.length > 72 ? '…' : '')) + '</div>' : ''),
            esc(o.country),
            '<span class="n" data-tip="Midpoint: ' + esc(fmtE(o.cost_mid_eur)) + ' · ' + (o.fte || 0) + ' FTE">' + br + '</span>',
            '<span class="n">' + (o.ep_passes || 0) + '</span>'
          ];
        })
      );
    }
  }

  function renderBattlegrounds(){
    var L = EU.lobbying || {};
    var bgs = L.policy_battlegrounds || [];
    if (!bgs.length) return;
    function bgVal(obj){
      if (bgMetric === 'fte') return obj.total_fte != null ? obj.total_fte : (obj.fte || 0);
      if (bgMetric === 'orgs') return obj.total_orgs != null ? obj.total_orgs : (obj.orgs || 0);
      if (bgMetric === 'cost') return obj.total_cost_mid_eur != null ? obj.total_cost_mid_eur : (obj.cost_mid_eur || 0);
      return obj.total_passes != null ? obj.total_passes : (obj.ep_passes || 0);
    }
    var sorted = bgs.slice().sort(function(a, b){ return bgVal(b) - bgVal(a); });
    if (!sorted.some(function(x){ return x.id === bgSelId; })) bgSelId = sorted[0].id;
    var maxBg = Math.max.apply(null, sorted.map(function(x){ return bgVal(x); })) || 1;

    var barsEl = document.getElementById('eu-bg-bars');
    if (barsEl) {
      var legHtml = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;font-family:var(--sans);font-size:10.5px;color:var(--muted)">' +
        Object.keys(CAMP_META).map(function(cn){
          return '<span><i style="display:inline-block;width:9px;height:9px;background:' + campColor(cn) + ';border-radius:2px;margin-right:4px"></i>' + esc(campLabel(cn)) + '</span>';
        }).join('') +
      '</div>';
      barsEl.innerHTML = legHtml + sorted.map(function(bg){
        var tot = bgVal(bg);
        var relW = maxBg ? (100 * tot / maxBg) : 0;
        var segs = (bg.by_camp || []).map(function(c){
          var cv = bgVal(c);
          var sw = tot ? (relW * cv / tot) : 0;
          return sw > 0.15 ? '<div style="width:' + sw.toFixed(2) + '%;height:100%;background:' + campColor(c.camp) + '"></div>' : '';
        }).join('');
        var lbl = isNl() ? (bg.label_nl || bg.label) : bg.label;
        var valTxt = bgMetric === 'cost' ? fmtC(tot) : (bgMetric === 'fte' ? nfInt(Math.round(tot)) + ' FTE' : (bgMetric === 'orgs' ? nfInt(tot) + ' orgs' : nfInt(tot) + 'p'));
        return '<div role="button" tabindex="0" class="bg-row' + (bg.id === bgSelId ? ' active' : '') + '" data-bgid="' + esc(bg.id) + '">' +
          '<div class="bg-row-head"><b>' + esc(lbl) + '</b><span class="nw">' + oeilChip(bg.oeil_url) + ' <span class="n">' + valTxt + '</span></span></div>' +
          '<div class="bg-row-bar">' + segs + '</div>' +
        '</div>';
      }).join('');
      arr(barsEl.querySelectorAll('.bg-row')).forEach(function(btn){
        btn.addEventListener('click', function(ev){
          if (ev.target && ev.target.closest && ev.target.closest('a')) return;
          bgSelId = btn.getAttribute('data-bgid');
          renderBattlegrounds();
        });
        btn.addEventListener('keydown', function(ev){
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            bgSelId = btn.getAttribute('data-bgid');
            renderBattlegrounds();
          }
        });
      });
    }

    var dosEl = document.getElementById('eu-bg-dossier');
    var sel = sorted.filter(function(x){ return x.id === bgSelId; })[0];
    if (dosEl && sel) {
      var lbl = isNl() ? (sel.label_nl || sel.label) : sel.label;
      function actorBlock(title, rows){
        if (!rows || !rows.length) return '';
        return '<div class="d-block"><h4>' + esc(title) + '</h4>' +
          rows.map(function(a){
            var stat = a.ep_passes + 'p' + (a.cost_mid_eur ? ' · ' + fmtC(a.cost_mid_eur) : '');
            return '<div style="padding:5px 0;border-bottom:1px solid var(--rule2);font-family:var(--sans);font-size:11.5px">' +
              '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap"><span>' + orgLinks(a, esc(a.name)) + '</span><span class="nw">' + esc(a.country + ' · ' + stat) + '</span></div>' +
              (a.goals_excerpt ? '<div class="muted" style="font-size:10.5px;margin-top:2px;line-height:1.35">“' + esc(a.goals_excerpt) + '”</div>' : '') +
            '</div>';
          }).join('') +
        '</div>';
      }
      dosEl.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + esc(lbl) + '</h3>' +
          '<div class="dossier-sub">' + esc(sel.keywords_summary) + (sel.oeil_url ? ' · ' + oeilChip(sel.oeil_url) : '') + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Organisaties' : 'Active Organisations') + '</div><div class="dv">' + nfInt(sel.total_orgs) + '</div><div class="ds">TR &lt;EULegislativeProposals&gt;</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'EP-toegangspassen' : 'EP Accredited Passes') + '</div><div class="dv">' + nfInt(sel.total_passes) + '</div><div class="ds">' + nfInt(Math.round(sel.total_fte || 0)) + ' FTE lobbyists</div></div>' +
        '</div>' +
        '<div class="d-block"><h4>' + (isNl() ? 'Krachtsverhouding per kamp' : 'Balance across the 6 actor camps') + '</h4>' +
          (sel.by_camp || []).map(function(c){
            return '<div style="display:grid;grid-template-columns:155px 46px 52px 48px 1fr;gap:6px;align-items:center;padding:3px 0;border-bottom:1px solid var(--rule2);font-family:var(--sans);font-size:11px">' +
              '<span><i style="display:inline-block;width:8px;height:8px;background:' + campColor(c.camp) + ';border-radius:2px;margin-right:5px"></i>' + esc(campLabel(c.camp)) + '</span>' +
              '<span class="n">' + nfInt(c.orgs) + '</span>' +
              '<span class="n">' + nfInt(c.ep_passes) + 'p</span>' +
              '<span class="n" title="Commission Forums">' + c.forums_orgs + 'f</span>' +
              '<span class="n">' + (c.cost_mid_eur ? fmtC(c.cost_mid_eur) : '<span class="na">—</span>') + '</span>' +
            '</div>';
          }).join('') +
        '</div>' +
        actorBlock(isNl() ? 'Bedrijfsleven & koepels (top uitgaven/passen)' : 'Business & corporate voices (top spend/passes)', sel.top_business) +
        actorBlock(isNl() ? 'Ngo’s & vakbonden (top EP-passen)' : 'NGOs & trade union voices (top EP passes)', sel.top_civic_unions) +
        actorBlock(isNl() ? 'Denktanks & wetenschap (top EP-passen)' : 'Think tanks & academia (top EP passes)', sel.top_think_tanks);
    }

    arr(document.querySelectorAll('#eu-bg-metric .mpill')).forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-bgm') === bgMetric); });
  }

  function renderLobbyView(){
    var L = EU.lobbying || {};
    var S = L.summary || {};
    var cats = L.by_category || [];
    var ints = L.by_policy_interest || [];
    var outL = (S.grant_outliers && S.grant_outliers[0]) || null;

    var lede = document.getElementById('eu-l-lede');
    if (lede) {
      lede.innerHTML = isNl()
        ? 'Het EU-Transparantieregister (juni 2026) telt <b>' + nfInt(S.total_organisations) + ' organisaties</b> en <b>' + nfInt(S.total_ep_passes) + ' geaccrediteerde EP-lobbyisten</b> (' + nfInt(S.orgs_with_ep_passes) + ' organisaties met toegangspassen), samen goed voor een zelf-gemeld lobbybudget tussen <b>' + fmtC(S.declared_cost_min_eur) + '</b> (ondergrens) en <b>' + fmtC(S.declared_cost_mid_eur) + '</b> (bandbreedte-midden).'
        : 'The EU Transparency Register (June 2026 snapshot) covers <b>' + nfInt(S.total_organisations) + ' registered organisations</b> and <b>' + nfInt(S.total_ep_passes) + ' accredited European Parliament passes</b> across <b>' + nfInt(S.orgs_with_ep_passes) + ' pass-holding bodies</b>, declaring between <b>' + fmtC(S.declared_cost_min_eur) + '</b> (lower bound) and <b>' + fmtC(S.declared_cost_mid_eur) + '</b> (bracket midpoint) in annual EU representation spending.';
    }

    var kpis = document.getElementById('eu-lob-kpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Geregistreerde organisaties' : 'Registered Organisations') + '</div>' +
          '<div class="kpi-val">' + nfInt(S.total_organisations) + '</div>' +
          '<div class="kpi-sub">' + nfInt(Math.round(S.total_fte || 0)) + (isNl() ? ' lobby-fte gemeld' : ' declared FTE lobbyists') + '</div></div>' +
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? 'EP-toegangspassen' : 'EP Accredited Passes') + '</div>' +
          '<div class="kpi-val">' + nfInt(S.total_ep_passes) + '</div>' +
          '<div class="kpi-sub">' + nfInt(S.orgs_with_ep_passes) + (isNl() ? ' organisaties met pas' : ' pass-holding organisations') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Gemeld lobbybudget (midden)' : 'Declared Spend (Midpoint)') + '</div>' +
          '<div class="kpi-val" data-tip="Min: ' + esc(fmtE(S.declared_cost_min_eur)) + ' | Mid: ' + esc(fmtE(S.declared_cost_mid_eur)) + '">' + fmtC(S.declared_cost_mid_eur) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Ondergrens: ' : 'Lower bound: ') + fmtC(S.declared_cost_min_eur) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Gemelde subsidies (excl. uitbijter)' : 'Declared Grants (Excl. Typo)') + '</div>' +
          '<div class="kpi-val" data-tip="Excl. single €259.7bn outlier: ' + esc(fmtE(S.declared_grants_excl_single_outlier_eur)) + ' | Raw XML sum: ' + esc(fmtE(S.declared_eu_grants_eur)) + '">' + fmtC(S.declared_grants_excl_single_outlier_eur) + '</div>' +
          '<div class="kpi-sub">' + nfInt(S.orgs_declaring_eu_grants) + (isNl() ? ' meldingen (incl. nationale steun)' : ' declarers (raw incl. typo: ') + (isNl() ? '' : fmtC(S.declared_eu_grants_eur) + ')') + '</div></div>';
    }

    var cav = document.getElementById('eu-lob-caveat');
    if (cav && outL) {
      cav.innerHTML = isNl()
        ? '<h4>Datakwaliteit zelfrapportage</h4><ul><li><b>Uitbijter van € 260 mld in XML:</b> Eén organisatie (<i>' + esc(outL.name) + '</i>) voerde € 259,7 mld aan nationale subsidies in, wat de ruwe XML-som vertekent van <b>' + fmtC(S.declared_grants_excl_single_outlier_eur) + '</b> naar ' + fmtC(S.declared_eu_grants_eur) + '.</li><li><b>Privacy:</b> Straatadressen en individuele namen van pashouders uit de EP-accreditatielijst worden bewust niet opgeslagen of getoond.</li></ul>'
        : '<h4>Self-reporting quality &amp; privacy note</h4><ul><li><b>Detected € 260 bn XML outlier:</b> One registrant (<i>' + esc(outL.name) + '</i>) entered € 259.7 bn in domestic/church grants under <code>&lt;grants&gt;</code>, inflating the raw sum from <b>' + fmtC(S.declared_grants_excl_single_outlier_eur) + '</b> to ' + fmtC(S.declared_eu_grants_eur) + '.</li><li><b>Privacy:</b> Organisation-level metrics only; street addresses, phones, and individual lobbyist names are omitted from all outputs.</li></ul>';
    }

    function catVal(c){
      if (lobMetric === 'orgs') return c.organisations || 0;
      if (lobMetric === 'passes') return c.ep_passes || 0;
      return c.cost_mid_eur || c.declared_budget_eur || 0;
    }

    var CAT_SHORT = {
      'Companies & groups': 'Companies',
      'Non-governmental organisations, platforms and networks and similar': 'NGOs & networks',
      'Trade and business associations': 'Trade associations',
      'Trade unions and professional associations': 'Trade unions',
      'Professional consultancies': 'Consultancies',
      'Other organisations, public or mixed entities': 'Public / mixed entities',
      'Think tanks and research institutions': 'Think tanks',
      'Academic institutions': 'Academic',
      'Associations and networks of public authorities': 'Public authorities',
      'Self-employed individuals': 'Self-employed',
      'Law firms': 'Law firms',
      'Organisations representing churches and religious communities': 'Churches & faith',
      'Entities, offices or networks established by third countries': 'Third-country bodies'
    };

    var items = cats.map(function(c){
      var val = catVal(c);
      var lbl = CAT_SHORT[c.category] || c.category.slice(0, 18);
      var passShare = S.total_ep_passes ? Math.min(1, (c.ep_passes || 0) / Math.max(1, c.organisations)) : 0;
      return {
        id: c.category,
        label: c.category,
        shortLabel: lbl,
        value: Math.max(1, val),
        valLabel: lobMetric === 'cost' ? fmtC(c.cost_mid_eur || c.declared_budget_eur) : nfInt(val),
        accentShare: Math.min(1, passShare),
        baseStroke: '#39434b',
        accentStroke: '#2f6c6d',
        fill: '#fffdf8',
        tip: c.category + '\nOrgs: ' + c.organisations + '\nEP passes: ' + c.ep_passes + '\nLobby mid: ' + fmtE(c.cost_mid_eur),
        raw: c
      };
    });

    if (!items.some(function(x){ return x.id === lobSelCat; }) && items.length) lobSelCat = items[0].id;
    A.renderBubbleSVG(document.getElementById('eu-lob-bubbles'), A.packCircles(items, 540, 390), lobSelCat, [], function(id){
      lobSelCat = id;
      renderLobbyView();
    });

    var pills = document.getElementById('eu-lob-pills');
    if (pills) {
      pills.innerHTML = items.map(function(it){
        return '<button type="button" class="bpill' + (it.id === lobSelCat ? ' selected' : '') + '" data-bid="' + esc(it.id) + '">' + esc(it.shortLabel) + '</button>';
      }).join('');
      arr(pills.querySelectorAll('.bpill')).forEach(function(b){
        b.addEventListener('click', function(){ lobSelCat = b.getAttribute('data-bid'); renderLobbyView(); });
      });
    }

    var dossier = document.getElementById('eu-lob-dossier');
    var selC = (items.filter(function(x){ return x.id === lobSelCat; })[0] || {}).raw;
    if (dossier && selC) {
      var catExamples = (L.top_spenders || []).filter(function(s){ return s.category === selC.category; }).slice(0, 5);
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + esc(selC.category) + '</h3>' +
          '<div class="dossier-sub">' + nfInt(selC.organisations) + ' registered organisations · ' + nfInt(selC.ep_passes) + ' EP passes</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">Organisations</div><div class="dv">' + nfInt(selC.organisations) + '</div><div class="ds">' + (S.total_organisations ? fmtP(100 * selC.organisations / S.total_organisations, 1) : '') + ' of register</div></div>' +
          '<div class="d-stat"><div class="dl">EP Accredited Passes</div><div class="dv">' + nfInt(selC.ep_passes) + '</div><div class="ds">' + nfInt(Math.round(selC.fte || 0)) + ' FTE lobbyists</div></div>' +
          '<div class="d-stat"><div class="dl">Lobby Spend (Mid)</div><div class="dv" data-tip="Min: ' + esc(fmtE(selC.cost_min_eur)) + '">' + (selC.cost_mid_eur ? fmtC(selC.cost_mid_eur) : '<span class="na">n/a</span>') + '</div><div class="ds">Min: ' + fmtC(selC.cost_min_eur) + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (selC.declared_budget_eur > 0 ? 'Declared Org. Budget' : 'Declared Grants') + '</div><div class="dv">' + fmtC(selC.declared_budget_eur > 0 ? selC.declared_budget_eur : selC.eu_grants_eur) + '</div><div class="ds">Grants: ' + fmtC(selC.eu_grants_eur) + '</div></div>' +
        '</div>' +
        (catExamples.length ? '<div class="d-block"><h4>Largest declared spenders in this category</h4><ul class="d-list">' +
          catExamples.map(function(s){
            return '<li><span class="d-name" title="' + esc(s.name) + '">' + orgLinks(s, esc(s.name), { noBold: true }) + '</span><span class="nw">' + (s.cost_max_eur == null ? '≥ ' : '') + fmtC(s.cost_mid_eur) + ' (' + s.ep_passes + 'p)</span></li>';
          }).join('') + '</ul></div>' : '<div class="d-note">NGOs and think tanks declare total organisational budgets rather than EU lobbying cost brackets.</div>');
    }

    var intBox = document.getElementById('eu-lob-interests');
    if (intBox && ints.length) {
      var topInts = ints.slice(0, 14);
      var maxI = Math.max.apply(null, topInts.map(function(x){ return x.organisations; }));
      intBox.innerHTML = topInts.map(function(x){
        var w = maxI ? (100 * x.organisations / maxI) : 0;
        return '<div style="display:grid;grid-template-columns:200px 1fr 64px;gap:8px;align-items:center;margin-bottom:5px;font-family:var(--sans);font-size:11px">' +
          '<span class="nw" title="' + esc(x.interest) + '" style="overflow:hidden;text-overflow:ellipsis">' + esc(x.interest) + '</span>' +
          '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + w.toFixed(1) + '%;height:100%;background:#9a2c25"></div></div>' +
          '<span class="n">' + nfInt(x.organisations) + '</span>' +
        '</div>';
      }).join('');
    }

    var ctBox = document.getElementById('eu-lob-countries');
    if (ctBox && (L.by_country || []).length) {
      var topC = L.by_country.slice(0, 14);
      var maxC = Math.max.apply(null, topC.map(function(x){ return x.organisations; }));
      ctBox.innerHTML =
        '<div style="font-family:var(--sans);font-size:10.5px;color:var(--muted);margin-bottom:6px">' + (isNl() ? 'Organisaties (EP-passen tussen haakjes)' : 'Registered organisations (EP passes in parentheses)') + '</div>' +
        topC.map(function(c){
          var w = maxC ? (100 * c.organisations / maxC) : 0;
          return '<div style="display:grid;grid-template-columns:120px 1fr 115px;gap:8px;align-items:center;margin-bottom:5px;font-family:var(--sans);font-size:11px">' +
            '<span class="nw">' + esc(c.country) + '</span>' +
            '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + w.toFixed(1) + '%;height:100%;background:#2f6c6d"></div></div>' +
            '<span class="n">' + nfInt(c.organisations) + ' (' + nfInt(c.ep_passes) + 'p)</span>' +
          '</div>';
        }).join('');
    }

    var irBox = document.getElementById('eu-lob-interest-classes');
    if (irBox && (L.by_interest_represented || []).length) {
      var irs = L.by_interest_represented;
      var totIr = irs.reduce(function(s, x){ return s + (x.organisations || 0); }, 0) || 1;
      irBox.innerHTML = irs.map(function(r){
        var pct = 100 * (r.organisations || 0) / totIr;
        var m = irMeta(r.short_key);
        var col = m.cls === 'teal' ? '#2f6c6d' : (m.cls === 'gold' ? '#a8823f' : '#9a2c25');
        var spendTxt = r.short_key === 'non_commercial'
          ? (isNl() ? 'meldt totaalbudget (' + fmtC(r.declared_budget_eur) + ')' : 'reports totalBudget (' + fmtC(r.declared_budget_eur) + ')')
          : fmtC(r.cost_mid_eur) + (isNl() ? ' lobbykosten' : ' lobby spend');
        return '<div style="margin-bottom:10px;font-family:var(--sans);font-size:11.5px">' +
          '<div style="display:flex;justify-content:space-between;gap:8px"><span>' + irBadge(r.short_key) + ' <b>' + nfInt(r.organisations) + '</b> (' + fmtP(pct, 1) + ')</span><span class="n">' + nfInt(r.ep_passes) + 'p · ' + nfInt(Math.round(r.fte || 0)) + ' FTE</span></div>' +
          '<div class="muted" style="font-size:10.5px;margin:2px 0 4px">' + esc(r.interest_represented) + ' · ' + spendTxt + '</div>' +
          '<div style="height:7px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + pct.toFixed(1) + '%;height:100%;background:' + col + '"></div></div>' +
        '</div>';
      }).join('') +
      (L.reporting_split_note ? '<div class="d-note" style="margin-top:8px">' + esc(L.reporting_split_note) + '</div>' : '');
    }

    var chBox = document.getElementById('eu-lob-channels');
    if (chBox && (L.channels_by_camp || []).length) {
      chBox.innerHTML =
        '<table class="chan-tbl"><thead><tr>' +
          '<th>' + (isNl() ? 'Kamp' : 'Actor camp') + '</th>' +
          '<th class="n">' + (isNl() ? 'Org.' : 'Orgs') + '</th>' +
          '<th class="n">' + (isNl() ? 'EP-passen' : 'EP Passes') + '</th>' +
          '<th class="n">' + (isNl() ? 'Forums' : 'Forums') + '</th>' +
          '<th class="n">' + (isNl() ? 'Intergr.' : 'Intergrp.') + '</th>' +
          '<th class="n">' + (isNl() ? 'Kosten (mid)' : 'Spend (mid)') + '</th>' +
        '</tr></thead><tbody>' +
        L.channels_by_camp.map(function(c){
          return '<tr>' +
            '<td><i style="display:inline-block;width:8px;height:8px;background:' + campColor(c.camp) + ';border-radius:2px;margin-right:5px"></i><b>' + esc(campLabel(c.camp)) + '</b></td>' +
            '<td class="n">' + nfInt(c.organisations) + '</td>' +
            '<td class="n" title="' + c.passes_per_100_orgs + ' passes per 100 orgs">' + nfInt(c.ep_passes) + ' <span class="muted" style="font-size:10px">(' + c.passes_per_100_orgs + '%)</span></td>' +
            '<td class="n">' + fmtP(c.forums_pct, 1) + '</td>' +
            '<td class="n">' + fmtP(c.intergroup_pct, 1) + '</td>' +
            '<td class="n">' + (c.cost_mid_eur ? fmtC(c.cost_mid_eur) : '<span class="na">€ 0</span>') + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table>' +
        '<div class="d-note" style="margin-top:8px">' +
          (isNl() ? 'Adviesbureaus bezitten de hoogste pasdichtheid (120,7 passen/100 org.), terwijl ngo’s het sterkst vertegenwoordigd zijn in EU-forums (48,3%) en vakbonden in EP-intergroepen (26,4%).'
                  : 'Consultancies hold the highest EP badge density (120.7 passes per 100 orgs), while NGOs lead participation in Commission-supported forums (48.3%) and Trade Unions lead EP Intergroups (26.4%).') +
        '</div>';
    }

    renderBattlegrounds();

    var catSel = document.getElementById('eu-lob-cat');
    if (catSel && catSel.options && catSel.options.length <= 1) {
      cats.forEach(function(c){
        var opt = document.createElement('option');
        opt.value = c.category;
        opt.textContent = c.category;
        catSel.appendChild(opt);
      });
    }
    renderLobbySpendersTable();

    var consTbl = document.getElementById('eu-lob-consult-table');
    if (consTbl) {
      consTbl.innerHTML = tbl(
        ['Consultancy / Law firm', 'Type', 'Country', 'Declared EU Turnover', 'FTE', 'EP Passes'],
        (L.top_consultancies || []).map(function(o){
          var br = o.cost_max_eur != null ? (fmtC(o.cost_min_eur) + ' – ' + fmtC(o.cost_max_eur)) : ('≥ ' + fmtC(o.cost_min_eur));
          return [
            orgLinks(o, esc(o.name)), esc(o.category), esc(o.country),
            '<span class="n">' + br + '</span>', '<span class="n">' + (o.fte || 0) + '</span>', '<span class="n">' + (o.ep_passes || 0) + '</span>'
          ];
        })
      );
    }

    var lsrc = document.getElementById('eu-lob-src');
    if (lsrc) {
      lsrc.innerHTML = 'Sources: <a href="https://data.europa.eu/data/datasets/transparency-register" target="_blank" rel="noopener">EU Transparency Register (June 2026)</a> &amp; Joint EP Accredited Persons list (CC BY 4.0) · <code>out/eu-lobbying.json</code>';
    }

    arr(document.querySelectorAll('#eu-lob-metric .mpill')).forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-lobm') === lobMetric); });
  }

  arr(document.querySelectorAll('#eu-lob-metric .mpill')).forEach(function(b){ b.addEventListener('click', function(){ lobMetric = b.getAttribute('data-lobm'); renderLobbyView(); }); });
  arr(document.querySelectorAll('#eu-bg-metric .mpill')).forEach(function(b){ b.addEventListener('click', function(){ bgMetric = b.getAttribute('data-bgm'); renderBattlegrounds(); }); });
  var lobS = document.getElementById('eu-lob-search');
  if (lobS) lobS.addEventListener('input', function(){ lobQuery = lobS.value || ''; renderLobbySpendersTable(); });
  var lobCF = document.getElementById('eu-lob-cat');
  if (lobCF) lobCF.addEventListener('change', function(){ lobCatFilter = lobCF.value; renderLobbySpendersTable(); });

  /* ==========================================================================
     VIEW 5: EU-WIDE COMMISSION FTS BENEFICIARIES (2024)
     ========================================================================== */
  var ftsQuery = '';
  var ftsCountry = 'all';

  function renderFtsBenTable(){
    var ES = (EU.fts && EU.fts.eu_summary) || {};
    var pool = ES.top_beneficiaries || [];
    var q = ftsQuery.trim().toLowerCase();
    var filtered = pool.filter(function(b){
      if (ftsCountry !== 'all' && b.country !== ftsCountry) return false;
      if (!q) return true;
      return (b.name + ' ' + b.country + ' ' + (b.city || '') + ' ' + (b.primary_programme || '')).toLowerCase().indexOf(q) !== -1;
    });
    var tblEl = document.getElementById('eu-f-ben-table');
    if (tblEl) {
      tblEl.innerHTML = tbl(
        isNl()
          ? ['Ontvanger', 'Land', 'Stad', 'Type', 'Regels', 'Hoofdprogramma', 'Gecontracteerd (ontdubb.)']
          : ['Beneficiary', 'Country', 'City', 'Type', 'Rows', 'Primary Programme', 'Contracted (dedup.)'],
        filtered.map(function(b){
          var v = parseFloat(b.contracted_eur_deduplicated || 0);
          var cleanName = (b.name || '').replace(/\*/g, ' · ');
          return [
            orgLinks(b, esc(cleanName)),
            esc(b.country || ''),
            esc(b.city || ''),
            esc(b.beneficiary_type || ''),
            '<span class="n">' + nfInt(b.records) + '</span>',
            esc(b.primary_programme || ''),
            '<span class="n" data-tip="' + esc(fmtE(v)) + '">' + fmtC(v) + '</span>'
          ];
        })
      );
    }
  }

  function renderFtsView(){
    var F = EU.fts || {};
    var C = F.counts || {};
    var ES = F.eu_summary || {};
    var totArr = (F.amounts && F.amounts.totals) || [];
    var primaryTot = totArr[0] ? parseFloat(totArr[0].total_eur) : 0;
    var dedupTot = parseFloat(ES.contracted_eur_deduplicated || 0);
    var mgmtList = ES.by_management_type || [];
    var directRow = mgmtList.filter(function(m){ return m.type === 'Direct management'; })[0] || {};
    var directEur = parseFloat(directRow.contracted_eur_deduplicated || 0);
    var directPct = dedupTot ? fmtP(100 * directEur / dedupTot, 1) : 'n/a';

    var lede = document.getElementById('eu-f-lede');
    if (lede) {
      lede.innerHTML = isNl()
        ? 'De Financial Transparency System-export van 2024 telt <b>' + nfInt(C.records) + ' regels</b> verspreid over <b>' + nfInt(C.distinct_beneficiary_countries) + ' landen</b> en <b>' + nfInt(ES.distinct_beneficiaries) + ' unieke ontvangers</b>: <b>' + fmtC(primaryTot) + '</b> zoals gedrukt, of <b>' + fmtC(dedupTot) + '</b> ontdubbeld per juridische verplichting.'
        : 'The 2024 Commission Financial Transparency System export covers <b>' + nfInt(C.records) + ' contract lines</b> across <b>' + nfInt(C.distinct_beneficiary_countries) + ' countries</b> and <b>' + nfInt(ES.distinct_beneficiaries) + ' distinct beneficiaries</b>: <b>' + fmtC(primaryTot) + '</b> as printed across rows, or <b>' + fmtC(dedupTot) + '</b> once deduplicated per legal commitment and beneficiary.';
    }

    var kpis = document.getElementById('eu-f-kpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? 'FTS 2024 (ontdubbeld)' : 'FTS 2024 (Deduplicated)') + '</div>' +
          '<div class="kpi-val" data-tip="Dedup: ' + esc(fmtE(dedupTot)) + ' | Printed row sum: ' + esc(fmtE(primaryTot)) + '">' + fmtC(dedupTot) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Als gedrukt: ' : 'Row sum: ') + fmtC(primaryTot) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Unieke ontvangers' : 'Distinct Beneficiaries') + '</div>' +
          '<div class="kpi-val">' + nfInt(ES.distinct_beneficiaries) + '</div>' +
          '<div class="kpi-sub">' + nfInt(C.records) + (isNl() ? ' regels · ' : ' rows · ') + nfInt(C.distinct_budget_lines) + (isNl() ? ' begrotingslijnen' : ' budget lines') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Direct Commissiebeheer' : 'Direct Management Share') + '</div>' +
          '<div class="kpi-val">' + directPct + '</div>' +
          '<div class="kpi-sub">' + fmtC(directEur) + (isNl() ? ' rechtstreeks beheerd' : ' managed directly by EC') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Programma’s & landen' : 'Programmes & Countries') + '</div>' +
          '<div class="kpi-val">' + nfInt(C.distinct_programmes) + ' / ' + nfInt(C.distinct_beneficiary_countries) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Exclusie aanbesteding < € 15 k' : 'Procurement excl. below € 15 k') + '</div></div>';
    }

    // Stacked NGO / NFPO / Private+Public bar
    var buckets = ES.by_ngo_nfpo || [];
    var barEl = document.getElementById('eu-fts-ngo-bar');
    var legEl = document.getElementById('eu-fts-ngo-leg');
    var cols = { 'Private / Public / Other': '#39434b', 'Other NFPO': '#2f6c6d', 'NGO': '#9a2c25' };
    if (barEl && buckets.length && dedupTot > 0) {
      barEl.innerHTML = buckets.map(function(b){
        var v = parseFloat(b.contracted_eur_deduplicated || 0);
        var pct = 100 * v / dedupTot;
        return '<div style="width:' + pct.toFixed(2) + '%;background:' + (cols[b.bucket] || '#777') + '" title="' + esc(b.bucket + ': ' + fmtE(v)) + '">' + (pct >= 7 ? esc(b.bucket + ' · ' + fmtC(v)) : '') + '</div>';
      }).join('');
    }
    if (legEl && buckets.length && dedupTot > 0) {
      legEl.innerHTML = buckets.map(function(b){
        var v = parseFloat(b.contracted_eur_deduplicated || 0);
        return '<span><i style="display:inline-block;width:10px;height:10px;background:' + (cols[b.bucket] || '#777') + ';border-radius:2px;margin-right:5px"></i>' + esc(b.bucket) + ': <b>' + fmtC(v) + '</b> (' + fmtP(100 * v / dedupTot, 1) + ', ' + nfInt(b.distinct_beneficiaries) + ' orgs)</span>';
      }).join('');
    }

    var dgTbl = document.getElementById('eu-f-dg-table');
    if (dgTbl) {
      dgTbl.innerHTML = tbl(
        ['Department / Agency', 'Rows', 'Contracted (dedup.)'],
        (ES.top_departments || []).slice(0, 12).map(function(d){
          var v = parseFloat(d.contracted_eur_deduplicated || 0);
          return [esc(d.department), '<span class="n">' + nfInt(d.records) + '</span>', '<span class="n" data-tip="' + esc(fmtE(v)) + '">' + fmtC(v) + '</span>'];
        })
      );
    }

    var prTbl = document.getElementById('eu-f-prog-table');
    if (prTbl) {
      prTbl.innerHTML = tbl(
        ['Programme', 'Rows', 'Contracted (dedup.)'],
        (ES.top_programmes || []).slice(0, 12).map(function(p){
          var v = parseFloat(p.contracted_eur_deduplicated || 0);
          return [esc(p.programme), '<span class="n">' + nfInt(p.records) + '</span>', '<span class="n" data-tip="' + esc(fmtE(v)) + '">' + fmtC(v) + '</span>'];
        })
      );
    }

    var ctrySel = document.getElementById('eu-f-ctry');
    if (ctrySel && ctrySel.options && ctrySel.options.length <= 1) {
      var seenC = {};
      (ES.top_beneficiaries || []).forEach(function(b){ if (b.country) seenC[b.country] = true; });
      Object.keys(seenC).sort().forEach(function(cn){
        var opt = document.createElement('option');
        opt.value = cn;
        opt.textContent = cn;
        ctrySel.appendChild(opt);
      });
    }
    renderFtsBenTable();

    var ctryTbl = document.getElementById('eu-f-countries-table');
    if (ctryTbl) {
      ctryTbl.innerHTML = tbl(
        ['Country', 'EU-27', 'Records', 'Distinct beneficiaries', 'Contracted (dedup.)', 'Contracted (row sum)'],
        (ES.all_countries || []).map(function(c){
          var vd = parseFloat(c.contracted_eur_deduplicated || 0);
          var vr = parseFloat(c.contracted_eur || 0);
          return [
            '<b>' + esc(c.country) + '</b>',
            esc(c.is_eu27 ? 'Yes' : 'No'),
            '<span class="n">' + nfInt(c.records) + '</span>',
            '<span class="n">' + nfInt(c.distinct_beneficiaries) + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(vd)) + '">' + fmtC(vd) + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(vr)) + '">' + fmtC(vr) + '</span>'
          ];
        })
      );
    }

    var fsrc = document.getElementById('eu-f-src');
    if (fsrc) {
      var fh = (F.fuzzy_hits || [])[0];
      var epNote = fh ? (' EP parties matched: 0 exact (1 youth-wing fuzzy hit: ' + fh.beneficiary + ', ' + fh.country + '). ') : '';
      fsrc.innerHTML = 'Source: European Commission FTS 2024 dataset (CC BY 4.0, public procurement contracts &lt; € ' +
        nfInt(F.exclusion_threshold_eur || 15000) + ' excluded).' + esc(epNote) + '<code>out/eu-fts-2024.json</code>';
    }
  }

  var ftsS = document.getElementById('eu-f-search');
  if (ftsS) ftsS.addEventListener('input', function(){ ftsQuery = ftsS.value || ''; renderFtsBenTable(); });
  var ftsC = document.getElementById('eu-f-ctry');
  if (ftsC) ftsC.addEventListener('change', function(){ ftsCountry = ftsC.value; renderFtsBenTable(); });

  /* ==========================================================================
     VIEW 6: AUDITS (ECA) & 6-RUNG CHAIN
     ========================================================================== */
  function renderChainView(){
    var E = EU.eca || {};
    var rungs = E.rungs || [];
    var gradeClass = { documented: 'ok', named: 'ok', partial: 'warn', 'aggregate-only': 'warn', 'not-published': 'bad', absent: 'bad' };

    var ctbl = document.getElementById('eu-chain-table');
    if (ctbl) {
      ctbl.innerHTML = tbl(
        ['Rung', 'European Union Source', 'Grade', 'What survives / Where the chain breaks'],
        rungs.map(function(r){
          var cls = gradeClass[r.status] || 'na';
          return [
            '<b>Rung ' + r.rung + '</b>',
            esc(r.european),
            '<span class="grade-pill ' + cls + '">' + esc(r.status) + '</span>',
            esc(r.note)
          ];
        })
      );
    }

    var ar = E.annual_report || {};
    var sr = E.special_report || {};
    var ekpis = document.getElementById('eu-eca-kpis');
    if (ekpis) {
      ekpis.innerHTML =
        '<div class="kpi"><div class="kpi-label">ECA Annual Report (' + esc(ar.financial_year || '2024') + ')</div>' +
          '<div class="kpi-val">' + esc(ar.pages_total || '557') + ' pp.</div>' +
          '<div class="kpi-sub">' + esc(ar.bytes ? (Math.round(ar.bytes / 1e6) + ' MB PDF') : 'CC BY 4.0') + '</div></div>' +
        '<div class="kpi accent"><div class="kpi-label">MFF / Cohesion Sampled</div>' +
          '<div class="kpi-val">' + esc(ar.estimated_level_of_error_spending_pct ? (ar.estimated_level_of_error_spending_pct + '%') : '3.6%') + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Geschat foutenpercentage (2024)' : 'Estimated error rate in spending (2024)') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">Shared Budget-Line Key</div>' +
          '<div class="kpi-val">' + esc(E.shared_key_observed === false ? 'None' : String(E.shared_key_observed)) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Alleen op rubriek & tekstvoorbeeld' : 'Prose examples & MFF headings only') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">Special Report ' + esc(sr.report_id || '32/2026') + '</div>' +
          '<div class="kpi-val">' + esc((sr.pages || 51) + ' pp.') + '</div>' +
          '<div class="kpi-sub">' + esc(sr.topic || 'NGO funding transparency') + '</div></div>';
    }

    var csrc = document.getElementById('eu-c-src');
    if (csrc && ar.url) {
      csrc.innerHTML = 'Sources: <a href="' + esc(ar.url) + '" target="_blank" rel="noopener">ECA 2024 Annual Report</a> &amp; ' +
        '<a href="' + esc(sr.url || '#') + '" target="_blank" rel="noopener">ECA Special Report ' + esc(sr.report_id || '32/2026') + '</a> (CC BY 4.0) · <code>out/eu-eca.json</code>';
    }
  }

  /* ==========================================================================
     VIEW 5 (CODEX): BRUSSELS CODEX (5 STAGES, 4 FAULT LINES & CSAM CASE STUDY)
     ========================================================================== */
  var codexStageId = 'commission';
  var codexCampId = 'child_safety_ngos';

  var CODEX_STAGES = [
    {
      id: 'commission',
      num: '01',
      en: {
        short: 'Commission & Expert Groups',
        title: 'European Commission Proposal & Expert Groups',
        actor: 'Commission DGs, College of Commissioners & Expert Groups',
        power: 'Sole right of legislative initiative under Art. 17(2) TEU: drafts the baseline text, impact assessment, and technical annexes.',
        channels: 'Commission-supported Forums & Expert Groups (48.3% of NGOs participate vs. 31.3% of businesses), public consultations, and early white papers.',
        leverage: 'Highest technical leverage before political positions harden. Framing the problem definition and technical definitions (e.g. risk tiers, scanning mandates) shapes every later amendment.',
        deep: 'In 2022–2025, major digital and green dossiers (AI Act, CSRD, CSAM/Chat Control) began in DG CNECT, DG FISMA, and DG HOME impact assessments long before reaching MEPs.'
      },
      nl: {
        short: 'Commissie & expertgroepen',
        title: 'Commissievoorstel & expertgroepen',
        actor: 'Directoraten-Generaal, College van Commissarissen & expertgroepen',
        power: 'Alleenrecht op wetgevend initiatief (art. 17 lid 2 VEU): schrijft de basistekst, effectbeoordeling en technische bijlagen.',
        channels: 'Door de Commissie ondersteunde forums & expertgroepen (48,3% van de ngo’s actief tegenover 31,3% bedrijven) en openbare consultaties.',
        leverage: 'Hoogste technische invloed vóórdat politieke standpunten verharden. Definities en risicoklassen in het ontwerp bepalen elk later amendement.',
        deep: 'Grote digitale en groene dossiers (AI Act, CSRD, CSAM/Chat Control) kregen hun structuur in DG CNECT, DG FISMA en DG HOME ruim voordat het Parlement stemde.'
      }
    },
    {
      id: 'coalitions',
      num: '02',
      en: {
        short: 'Think Tanks & Coalitions',
        title: 'Think Tanks, Industry Associations & Civic Coalitions',
        actor: '17,424 Transparency Register registrants & 746 Category IV think tanks',
        power: 'No formal Treaty vote, but supplies draft amendments, legal opinions, economic modelling, and cross-border coalition letters.',
        channels: '8,958 EP accredited passes, € 1.74 bn–€ 2.06 bn declared commercial spend, EP Intergroups (26.4% of unions, 21.7% of NGOs), and joint open letters.',
        leverage: 'Translates complex compliance or rights impacts into ready-to-file committee amendments and talking points for shadow rapporteurs.',
        deep: 'Because non-commercial NGOs and think tanks declare total institutional budgets instead of lobbying <costs>, comparing EP passes, Forums, and Intergroups reveals where coalitions actually compete.'
      },
      nl: {
        short: 'Denktanks & coalities',
        title: 'Denktanks, koepels & maatschappelijke coalities',
        actor: '17.424 organisaties in het Transparantieregister & 746 denktanks (Cat. IV)',
        power: 'Geen formele stem, maar levert kant-en-klare amendementen, juridische analyses, economische doorrekeningen en gezamenlijke brieven.',
        channels: '8.958 EP-toegangspassen, € 1,74 mld–€ 2,06 mld commerciële lobbykosten, EP-intergroepen (26,4% vakbonden, 21,7% ngo’s).',
        leverage: 'Vertaalt technische impact of grondrechtenrisico’s naar concrete commissie-amendementen voor rapporteurs en schaduwrapporteurs.',
        deep: 'Omdat niet-commerciële ngo’s en denktanks totale jaarbegrotingen melden in plaats van lobbykosten, geven EP-passen, forums en intergroepen de eerlijkste vergelijking.'
      }
    },
    {
      id: 'parliament',
      num: '03',
      en: {
        short: 'EP Committees & Groups',
        title: 'European Parliament Committees & Political Groups',
        actor: 'Lead Committee (e.g. LIBE, IMCO, ENVI), Rapporteur & 8 EP Political Groups',
        power: 'Co-legislator under Art. 294 TFEU: amends, narrows, or rejects Commission drafts in committee before a Plenary mandate vote.',
        channels: 'EP accredited passes (120.7 passes per 100 consultancies), EP Intergroups, committee hearings, and European party/foundation research networks.',
        leverage: 'Committee rapporteurs and shadow rapporteurs control compromise amendments. A split between EPP, S&D, Renew, Greens/EFA, and ECR decides whether safeguards survive.',
        deep: 'On COM(2022) 209 (CSAM), the EP Civil Liberties Committee (LIBE) built a cross-party majority in November 2023 to protect end-to-end encryption and limit detection orders.'
      },
      nl: {
        short: 'EP-commissies & fracties',
        title: 'EP-commissies & politieke fracties',
        actor: 'Bevoegde commissie (o.a. LIBE, IMCO, ENVI), rapporteur & 8 EP-fracties',
        power: 'Medewetgever onder art. 294 VWEU: amendeert, versmalt of verwerpt Commissie-ontwerpen in commissie en plenaire vergadering.',
        channels: 'EP-passen (120,7 passen per 100 adviesbureaus), EP-intergroepen, hoorzittingen en partijstichtingen.',
        leverage: 'Rapporteurs en schaduwrapporteurs beheren de compromisamendementen. De verhouding tussen EPP, S&D, Renew, Greens/EFA en ECR bepaalt of waarborgen overeind blijven.',
        deep: 'Bij COM(2022) 209 (CSAM) vormde de EP-commissie LIBE in november 2023 een brede meerderheid om end-to-end encryptie te beschermen en scanbevelen te beperken.'
      }
    },
    {
      id: 'council',
      num: '04',
      en: {
        short: 'Council & 27 States (QMV)',
        title: 'Council of the EU: 27 Member States & QMV',
        actor: 'Rotating Presidency, COREPER Ambassadors & 27 National Ministries',
        power: 'Co-legislator under Art. 294 TFEU: adopts a General Approach by Qualified Majority Voting (55% of states = 15, covering 65% of EU population).',
        channels: 'Domestic lobbying in 27 national capitals, Permanent Representations in Brussels, and Council working party briefings (largely outside EP badge counts).',
        leverage: 'Any 4 Member States representing >35% of EU population form a blocking minority—stalling legislation indefinitely without a formal vote.',
        deep: 'Many Brussels stalls happen here rather than in Parliament: national interior, finance, or industry ministries guard sovereignty, security powers, or net budget contributions.'
      },
      nl: {
        short: 'Raad & 27 lidstaten (QMV)',
        title: 'Raad van de EU: 27 lidstaten & QMV',
        actor: 'Roulerend voorzitterschap, COREPER-ambassadeurs & 27 nationale ministeries',
        power: 'Medewetgever (art. 294 VWEU): bereikt een algemene oriëntatie via gekwalificeerde meerderheid (55% = 15 landen met 65% van de EU-bevolking).',
        channels: 'Nationale lobby in 27 hoofdsteden, Permanente Vertegenwoordigingen en Raadswerkgroepen (grotendeels buiten EP-passen om).',
        leverage: 'Elke groep van minstens 4 lidstaten met >35% van de bevolking vormt een blokkerende minderheid en legt een wet voor onbepaalde tijd stil.',
        deep: 'Veel Brusselse blokkades ontstaan hier en niet in het Parlement: nationale ministeries bewaken soevereiniteit, politietaken of netto begrotingslasten.'
      }
    },
    {
      id: 'trilogue',
      num: '05',
      en: {
        short: 'Trilogues & Enforcement',
        title: 'Interinstitutional Trilogues & Implementation',
        actor: 'EP Negotiating Team, Council Presidency & Commission Mediator',
        power: 'Closed-door three-way negotiations reconcile Parliament and Council texts before formal adoption, followed by delegated acts & national enforcement.',
        channels: 'Targeted technical briefings, delegated/implementing act consultations, and national regulator enforcement (e.g. DPAs, AI Office, Commission DGs).',
        leverage: 'Line-by-line trade-offs in 4-column trilogue tables; secondary delegated acts and Commission FTS implementation shape how rules bite in practice.',
        deep: 'Even after a regulation passes, technical standards, exemptions, and funding lines (like the € 95.3 bn in 2024 FTS commitments) determine real-world compliance.'
      },
      nl: {
        short: 'Trilogen & uitvoering',
        title: 'Interinstitutionele trilogen & uitvoering',
        actor: 'EP-onderhandelingsteam, Raadsvoorzitterschap & Commissie als bemiddelaar',
        power: 'Besloten driehoeksoverleg verzoent EP- en Raadsteksten vóór definitieve goedkeuring, gevolgd door gedelegeerde handelingen en handhaving.',
        channels: 'Technische briefings voor 4-kolomstabellen, consultaties voor gedelegeerde regels en nationale toezichthouders.',
        leverage: 'Komma-voor-komma uitruil in triloogtabellen; gedelegeerde handelingen en Commissie-uitvoering bepalen hoe de wet in de praktijk uitwerkt.',
        deep: 'Ook na publicatie in het Publicatieblad bepalen technische standaarden, uitzonderingen en uitgavenlijnen (zoals € 95,3 mld in FTS 2024) het werkelijke effect.'
      }
    }
  ];

  var CODEX_FAULTS = [
    {
      id: 'reg_comp',
      tag_en: 'Fault line 01', tag_nl: 'Breuklijn 01',
      title_en: 'Regulation vs. Competitiveness & Simplification',
      title_nl: 'Regulering vs. concurrentiekracht & vereenvoudiging',
      poles_en: ['Binding ESG, AI & supply-chain rules', 'Industrial cost, deregulation & Omnibus cuts'],
      poles_nl: ['Bindende ESG-, AI- & ketenregels', 'Industriële kosten, deregulering & Omnibus'],
      body_en: 'Cuts across EPP, Renew, and national industrial capitals (DE/FR/IT). Drives battles over CSRD sustainability reporting, CBAM carbon border tariffs, Net-Zero Industry, and the EU Omnibus simplification packages.',
      body_nl: 'Loopt dwars door EPP, Renew en industriële hoofdsteden (DE/FR/IT). Bepaalt dossiers als CSRD-duurzaamheidsrapportage, CBAM, Net-Zero Industry en de Omnibus-vereenvoudigingspakketten.',
      files_en: 'CSRD / Omnibus · AI Act · Fit for 55 · Pharma Reform'
    },
    {
      id: 'sov_comp',
      tag_en: 'Fault line 02', tag_nl: 'Breuklijn 02',
      title_en: 'National Sovereignty vs. EU Competence',
      title_nl: 'Nationale soevereiniteit vs. EU-bevoegdheid',
      poles_en: ['Subsidiarity, national vetoes & domestic control', 'Single-market harmonisation & joint EU instruments'],
      poles_nl: ['Subsidiariteit, nationaal veto & eigen regie', 'Interne-marktharmonisatie & gezamenlijke instrumenten'],
      body_en: 'Splits sovereign-minded coalitions (ECR, Patriots, ESN, and wary capitals) from federalist and single-market majorities over joint defence procurement (EDF), tax/fiscal rules, migration pacts, and Mercosur trade.',
      body_nl: 'Scheidt soevereiniteitsgerichte groepen (ECR, Patriots, ESN en voorzichtige hoofdsteden) van voorstanders van gezamenlijke defensie-inkoop (EDF), fiscale regels en Mercosur.',
      files_en: 'Defence & EDF · EU Budget & MFF · Migration & Schengen · Mercosur'
    },
    {
      id: 'rights_sec',
      tag_en: 'Fault line 03', tag_nl: 'Breuklijn 03',
      title_en: 'Fundamental Rights / Privacy vs. State Security',
      title_nl: 'Grondrechten / privacy vs. staatsveiligheid',
      poles_en: ['Charter Art. 7–8 privacy, E2E encryption & warrants', 'Law-enforcement scanning, biometrics & border tech'],
      poles_nl: ['Handvest art. 7–8 privacy, E2E-encryptie & rechterlijk bevel', 'Opsporing, scanplichten, biometrie & grenstoezicht'],
      body_en: 'Creates unusual alliances: Greens, Left, Renew liberals, and tech associations align against interior ministries and child-safety or security hawks—most visibly in the CSAM / Chat Control deadlock and AI Act biometric bans.',
      body_nl: 'Smeedt ongewone allianties: Groenen, Links, Renew-liberalen en techkoepels staan tegenover ministeries van Binnenlandse Zaken en veiligheidshaviken—zichtbaar bij CSAM / Chat Control en biometrie in de AI Act.',
      files_en: 'CSAM / Chat Control · AI Act · Migration & Schengen'
    },
    {
      id: 'net_payers',
      tag_en: 'Fault line 04', tag_nl: 'Breuklijn 04',
      title_en: 'Council Net Contributors vs. Net Recipients',
      title_nl: 'Nettobetalers vs. netto-ontvangers in de Raad',
      poles_en: ['Budget discipline, rebates & GNI-contribution caps', 'Cohesion, CAP farm envelopes & joint recovery debt'],
      poles_nl: ['Begrotingsdiscipline, kortingen & BNI-plafonds', 'Cohesie, landbouwgeld (GLB) & gezamenlijke herstelfondsen'],
      body_en: 'Invisible on a Left–Right Parliament chart, this axis dominates every 7-year MFF budget and NGEU negotiation in the Council—pitting Northern/Western net contributors (NL, DE, AT, SE, DK) against Southern and Eastern recipients.',
      body_nl: 'Onzichtbaar op een links-rechtskaart van het Parlement, maar doorslaggevend bij elke MFK- en NGEU-onderhandeling in de Raad: noordelijke/westelijke nettobetalers (NL, DE, AT, SE, DK) tegenover zuidelijke en oostelijke ontvangers.',
      files_en: 'EU Budget & MFF (27 Member States) · CAP / Agriculture'
    }
  ];

  function renderCodexView(){
    var stagesEl = document.getElementById('eu-codex-stages');
    var stageDosEl = document.getElementById('eu-codex-stage-dossier');
    var nl = isNl();

    if (stagesEl) {
      stagesEl.innerHTML = CODEX_STAGES.map(function(st, idx){
        var txt = nl ? st.nl : st.en;
        var active = st.id === codexStageId;
        return (idx > 0 ? '<span class="codex-arrow" aria-hidden="true">→</span>' : '') +
          '<button type="button" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" class="codex-stage-btn' + (active ? ' active' : '') + '" data-stage="' + esc(st.id) + '">' +
            '<span class="cs-num">' + esc(st.num) + '</span>' +
            '<span class="cs-lbl">' + esc(txt.short) + '</span>' +
          '</button>';
      }).join('');
      arr(stagesEl.querySelectorAll('.codex-stage-btn')).forEach(function(btn){
        btn.addEventListener('click', function(){
          codexStageId = btn.getAttribute('data-stage');
          renderCodexView();
        });
      });
    }

    var selSt = CODEX_STAGES.filter(function(s){ return s.id === codexStageId; })[0] || CODEX_STAGES[0];
    if (stageDosEl && selSt) {
      var stT = nl ? selSt.nl : selSt.en;
      stageDosEl.innerHTML =
        '<div class="dossier-head"><div>' +
          '<div class="eu-badges"><span class="eu-badge accent">' + (nl ? 'Fase ' : 'Stage ') + esc(selSt.num) + ' / 05</span><span class="eu-badge teal">' + esc(stT.actor) + '</span></div>' +
          '<h3 class="dossier-title" style="margin-top:4px">' + esc(stT.title) + '</h3>' +
        '</div></div>' +
        '<div class="codex-stage-grid">' +
          '<div class="d-stat"><div class="dl">' + (nl ? 'Formele verdragsmacht' : 'Formal Treaty Power') + '</div><div class="codex-stat-txt">' + esc(stT.power) + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (nl ? 'Actieve lobbykanalen (TR)' : 'Active TR Influence Channels') + '</div><div class="codex-stat-txt">' + esc(stT.channels) + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (nl ? 'Amendements- & vetokracht' : 'Amendment & Veto Leverage') + '</div><div class="codex-stat-txt">' + esc(stT.leverage) + '</div></div>' +
        '</div>' +
        '<div class="d-note" style="margin-top:10px"><b>' + (nl ? 'In de praktijk:' : 'In practice:') + '</b> ' + esc(stT.deep) + '</div>';
    }

    var faultsEl = document.getElementById('eu-codex-faults');
    if (faultsEl) {
      faultsEl.innerHTML = CODEX_FAULTS.map(function(f){
        var poles = nl ? f.poles_nl : f.poles_en;
        return '<div class="codex-fault-card">' +
          '<div class="cf-tag">' + esc(nl ? f.tag_nl : f.tag_en) + '</div>' +
          '<h4>' + esc(nl ? f.title_nl : f.title_en) + '</h4>' +
          '<div class="cf-poles"><span class="cf-pole a">' + esc(poles[0]) + '</span><span class="cf-vs">↔</span><span class="cf-pole b">' + esc(poles[1]) + '</span></div>' +
          '<p class="cf-body">' + esc(nl ? f.body_nl : f.body_en) + '</p>' +
          '<div class="cf-files"><b>' + (nl ? 'Dossiers:' : 'Active files:') + '</b> ' + esc(f.files_en) + '</div>' +
        '</div>';
      }).join('');
    }

    var L = EU.lobbying || {};
    var C = L.codex_case_study || null;
    var caseEl = document.getElementById('eu-codex-case');
    if (caseEl && C) {
      var camps = [
        { key: 'child_safety_ngos', en: 'Child-Safety NGOs', nl: 'Kinderbescherming (ngo’s)', list: C.child_safety_ngos || [] },
        { key: 'digital_rights_privacy_ngos', en: 'Digital-Rights & Privacy NGOs', nl: 'Digitale rechten & privacy (ngo’s)', list: C.digital_rights_privacy_ngos || [] },
        { key: 'tech_telecom_industry', en: 'Tech, Telecom & Platforms', nl: 'Tech, telecom & platforms', list: C.tech_telecom_industry || [] },
        { key: 'think_tanks_research', en: 'Think Tanks & Research', nl: 'Denktanks & onderzoek', list: C.think_tanks_research || [] }
      ];
      if (!camps.some(function(x){ return x.key === codexCampId; })) codexCampId = camps[0].key;
      var activeCamp = camps.filter(function(x){ return x.key === codexCampId; })[0] || camps[0];

      var totPasses = C.total_passes || 1;
      var campBar = (C.by_camp || []).map(function(bc){
        var w = 100 * (bc.ep_passes || 0) / totPasses;
        return w > 0.4 ? '<div style="width:' + w.toFixed(2) + '%;background:' + campColor(bc.camp) + '" title="' + esc(campLabel(bc.camp) + ': ' + bc.ep_passes + 'p (' + bc.orgs + ' orgs)') + '">' + (w >= 9 ? esc(bc.ep_passes + 'p') : '') + '</div>' : '';
      }).join('');
      var campLeg = (C.by_camp || []).map(function(bc){
        return '<span><i style="display:inline-block;width:9px;height:9px;background:' + campColor(bc.camp) + ';border-radius:2px;margin-right:4px"></i>' + esc(campLabel(bc.camp)) + ': <b>' + nfInt(bc.orgs) + '</b> (' + nfInt(bc.ep_passes) + 'p)</span>';
      }).join('');

      var actorsHtml = activeCamp.list.map(function(a){
        var spendTxt = a.cost_mid_eur ? fmtC(a.cost_mid_eur) + (nl ? ' comm. kosten (mid)' : ' commercial spend (mid)') : (nl ? 'Niet-commercieel (€ 0 lobbykosten)' : 'Non-commercial (€ 0 lobby cost)');
        return '<div class="codex-actor-card">' +
          '<div class="ca-head">' +
            '<div class="ca-name">' + orgLinks(a, esc(a.name)) + '</div>' +
            '<div class="ca-meta"><span class="eu-badge">' + esc(a.country) + '</span>' + irBadge(a.interest_represented) + '</div>' +
          '</div>' +
          '<div class="ca-stats">' +
            '<span><b>' + (a.ep_passes || 0) + '</b> ' + (nl ? 'EP-passen' : 'EP passes') + '</span>' +
            '<span><b>' + (a.fte != null ? a.fte : 0) + '</b> FTE</span>' +
            '<span>' + esc(spendTxt) + '</span>' +
            '<span class="muted">' + esc(a.category) + '</span>' +
          '</div>' +
          (a.goals_excerpt ? '<blockquote class="eu-quote">“' + esc(a.goals_excerpt) + '”<span class="eu-quote-cite">' + (nl ? 'Letterlijk citaat uit EU-Transparantieregister (&lt;goals&gt;)' : 'Verbatim EU Transparency Register (&lt;goals&gt;)') + '</span></blockquote>' : '') +
          (a.leg_excerpt ? '<div class="ca-leg"><b>' + (nl ? 'Opgegeven wetsdossiers:' : 'Declared legislative files:') + '</b> ' + esc(a.leg_excerpt) + '</div>' : '') +
        '</div>';
      }).join('');

      var methText = nl
        ? 'Methodologie (geen toegeschreven motieven): actoren zijn deterministisch geselecteerd uit het officiële XML-veld <EULegislativeProposals> en <goals> van het EU-Transparantieregister voor COM(2022) 209 / 2022/0155(COD); alle citaten zijn letterlijke registerteksten zonder toegeschreven bedoelingen.'
        : (C.methodology_note || 'Actors are matched deterministically from self-declared EU Transparency Register entries; all excerpts are verbatim register quotes with zero inferred motives.');

      caseEl.innerHTML =
        '<div class="codex-case-banner">' +
          '<div class="ccb-top">' +
            '<div>' +
              '<div class="eu-badges"><span class="eu-badge accent">' + esc(C.com_number || 'COM(2022) 209') + '</span><span class="eu-badge teal">' + esc(C.reference || '2022/0155(COD)') + '</span>' + oeilChip(C.oeil_url) + eurlexChip(C.eurlex_url) + '</div>' +
              '<h4 style="margin:6px 0 4px;font-family:var(--serif);font-size:19px;font-weight:400">' + esc(nl ? 'Verordening ter voorkoming en bestrijding van seksueel misbruik van kinderen (CSAM / “Chat Control”)' : C.title) + '</h4>' +
              '<p class="muted" style="margin:0;font-family:var(--sans);font-size:12.5px;line-height:1.5">' +
                (nl
                  ? 'De kernspanning: moeten aanbieders van berichtendiensten via verplichte detectiebevelen ook versleutelde (end-to-end) communicatie aan de clientzijde scannen op CSAM-materiaal, of prevaleren end-to-end encryptie en grondwettelijke privacywaarborgen?'
                  : 'The core tension: should platforms face mandatory detection orders—potentially requiring client-side scanning of end-to-end encrypted (E2EE) messages for child sexual abuse material—or must E2EE and judicial privacy safeguards remain inviolable?') +
              '</p>' +
            '</div>' +
          '</div>' +
          '<div class="codex-timeline">' +
            '<div class="ct-step"><span class="ct-date">' + (nl ? 'Mei 2022' : 'May 2022') + '</span><b>' + (nl ? 'Commissievoorstel' : 'Commission Proposal') + '</b><span>' + (nl ? 'DG HOME dient COM(2022) 209 in met verplichte detectiebevelen.' : 'DG HOME tables COM(2022) 209 introducing mandatory detection orders.') + '</span></div>' +
            '<div class="ct-step"><span class="ct-date">' + (nl ? 'Nov 2023' : 'Nov 2023') + '</span><b>' + (nl ? 'EP LIBE-mandaat' : 'EP LIBE Vote') + '</b><span>' + (nl ? 'LIBE-commissie sluit E2E-encryptie uit van detectiebevelen en beperkt deze tot verdachte accounts.' : 'LIBE Committee votes to exclude E2E encryption from scanning and limit orders to targeted suspects.') + '</span></div>' +
            '<div class="ct-step"><span class="ct-date">2024–2025</span><b>' + (nl ? 'Blokkerende minderheid Raad' : 'Council Blocking Minority') + '</b><span>' + (nl ? 'Verschillende voorzitterschappen zoeken naar QMV terwijl een blokkerende minderheid in de Raad standhoudt rond encryptie & “upload moderation”.' : 'Successive presidencies fail to reach QMV as a Member State blocking minority holds over E2EE and upload moderation.') + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="kpi-strip" style="margin-top:12px">' +
          '<div class="kpi"><div class="kpi-label">' + (nl ? 'Actieve organisaties (TR)' : 'Active Organisations (TR)') + '</div><div class="kpi-val">' + nfInt(C.total_orgs) + '</div><div class="kpi-sub">' + (nl ? 'op COM(2022) 209 / encryptie' : 'matched on COM(2022) 209 / encryption') + '</div></div>' +
          '<div class="kpi accent"><div class="kpi-label">' + (nl ? 'EP-toegangspassen' : 'EP Accredited Passes') + '</div><div class="kpi-val">' + nfInt(C.total_passes) + '</div><div class="kpi-sub">' + nfInt(Math.round(C.total_fte || 0)) + ' FTE</div></div>' +
          '<div class="kpi"><div class="kpi-label">' + (nl ? 'Commerciële lobbykosten (mid)' : 'Commercial Spend (Mid)') + '</div><div class="kpi-val" data-tip="' + esc(fmtE(C.total_cost_mid_eur)) + '">' + fmtC(C.total_cost_mid_eur) + '</div><div class="kpi-sub">' + (nl ? 'alleen bedrijven/bureaus/koepels' : 'business & consultancies only') + '</div></div>' +
          '<div class="kpi"><div class="kpi-label">' + (nl ? 'Onderzochte kampen' : 'Mobilised Camps') + '</div><div class="kpi-val">4</div><div class="kpi-sub">' + (nl ? 'Kinderrechten · Privacy · Tech · Denktanks' : 'Child-Safety · Privacy · Tech · Research') + '</div></div>' +
        '</div>' +
        '<div class="propbar-wrap">' +
          '<div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px"><strong style="font-size:12px">' + (nl ? 'EP-toegangspassen per kamp op COM(2022) 209' : 'EP passes across actor camps on COM(2022) 209') + '</strong><span class="muted" style="font-size:11px">' + nfInt(C.total_orgs) + ' orgs · ' + nfInt(C.total_passes) + 'p</span></div>' +
          '<div class="propbar">' + campBar + '</div>' +
          '<div class="propbar-leg">' + campLeg + '</div>' +
        '</div>' +
        '<div class="explorer-toolbar" style="margin-top:12px">' +
          '<div class="metric-pills" id="eu-codex-camp-pills" role="tablist" aria-label="CSAM actor camps">' +
            '<span class="metric-label">' + (nl ? 'Actorkamp' : 'Actor camp') + '</span>' +
            camps.map(function(cp){
              return '<button type="button" role="tab" aria-selected="' + (cp.key === codexCampId ? 'true' : 'false') + '" class="mpill' + (cp.key === codexCampId ? ' active' : '') + '" data-ccamp="' + esc(cp.key) + '">' + esc((nl ? cp.nl : cp.en) + ' (' + cp.list.length + ')') + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="codex-actors-grid" id="eu-codex-actors">' + actorsHtml + '</div>' +
        '<div class="rev-scope-box" style="margin-top:14px"><h4>' + (nl ? 'Methodologische waarborg (geen toegeschreven motieven)' : 'Methodology guardrail (zero inferred motives)') + '</h4><p style="margin:0;font-family:var(--sans);font-size:12px;line-height:1.5;color:#3a3d3f">' + esc(methText) + '</p></div>';

      arr(caseEl.querySelectorAll('#eu-codex-camp-pills .mpill')).forEach(function(btn){
        btn.addEventListener('click', function(){
          codexCampId = btn.getAttribute('data-ccamp');
          renderCodexView();
        });
      });
    }

    var cxSrc = document.getElementById('eu-codex-src');
    if (cxSrc && C) {
      cxSrc.innerHTML = 'Sources: <a href="' + esc(C.oeil_url) + '" target="_blank" rel="noopener noreferrer">EP OEIL 2022/0155(COD)</a>, ' +
        '<a href="' + esc(C.eurlex_url) + '" target="_blank" rel="noopener noreferrer">EUR-Lex COM(2022) 209</a> &amp; ' +
        '<a href="https://data.europa.eu/data/datasets/transparency-register" target="_blank" rel="noopener noreferrer">EU Transparency Register (June 2026)</a> · <code>out/eu-lobbying.json</code>';
    }
  }

  function renderAll(){
    renderBudgetView();
    renderPartiesView();
    renderThinkTanksView();
    renderLobbyView();
    renderCodexView();
    renderFtsView();
    renderChainView();
  }

  renderAll();
  if (A.onLangChange) A.onLangChange(renderAll);

  // Sync top viewnav buttons for the 6 EU sections
  arr(document.querySelectorAll('#viewnav .vbtn[data-view]')).forEach(function(btn){
    btn.addEventListener('click', function(){ A.activateView(btn.getAttribute('data-view')); });
  });
})();
