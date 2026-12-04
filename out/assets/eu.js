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
        en: { term: 'Ceiling vs. Final Paid (EP Grants)', body: 'The European Parliament publishes a maximum awarded ceiling first and settles the final amount paid 1–2 years later. For 2024 and 2025, only ceilings exist; final amounts remain unpublished (null), never € 0.' },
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
      }
    });
  }

  if (A.registerI18n) {
    A.registerI18n({
      en: {
        eu_kicker: 'European Union: budget, parties, think tanks, lobbying & beneficiaries · 2000–2026',
        eu_dek: 'What the European Union appropriates across all 27 Member States, what European parties, donations and think tanks move, who lobbies Brussels, and who wins Commission contracts — <b>every figure carries its source and the rung it survives</b>.',
        eunav_budget: 'Budget & Funds',
        eunav_parties: 'Parties & Donations',
        eunav_tt: 'Think Tanks & Foundations',
        eunav_lob: 'Lobbying Register',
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
        eu_p_topdon_h3: 'c · Top legal-person donors to European parties & foundations (2022–2026)',
        eu_p_topdon_sub: 'Summed across APPF disclosures · € 18 k annual legal cap',
        eu_p_ledger_h3: 'd · Disclosed legal-person donations register (2022–2026)',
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
        eu_tt_reg_h3: 'c · Independent think tanks & research institutes in the EU Transparency Register',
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
        eu_lob_sp_h3: 'c · Top 40 organisations by self-declared EU lobbying spend',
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
        eu_s_h2: 'Provenance & downloadable artifacts'
      },
      nl: {
        eu_kicker: 'Europese Unie: begroting, partijen, denktanks, lobby & ontvangers · 2000–2026',
        eu_dek: 'Wat de Europese Unie in alle 27 lidstaten begroot, wat Europese partijen, donaties en denktanks ontvangen, wie in Brussel lobbyt en wie Commissiecontracten wint — <b>elk cijfer draagt zijn bron en de trede die het haalt</b>.',
        eunav_budget: 'Begroting & fondsen',
        eunav_parties: 'Partijen & donaties',
        eunav_tt: 'Denktanks & stichtingen',
        eunav_lob: 'Lobbyregister',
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
        eu_p_topdon_h3: 'c · Grootste rechtspersoon-donateurs aan EU-partijen & stichtingen (2022–2026)',
        eu_p_topdon_sub: 'Opgeteld over APPF-overzichten · wettelijk plafond € 18 k/jaar',
        eu_p_ledger_h3: 'd · Gemelde donaties van rechtspersonen (2022–2026)',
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
        eu_tt_reg_h3: 'c · Onafhankelijke denktanks & onderzoeksinstituten in het Transparantieregister',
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
        eu_lob_sp_h3: 'c · Top 40 organisaties naar zelf-gemelde EU-lobbyuitgaven',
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
        eu_s_h2: 'Herkomst & downloadbare bestanden'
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
            '<span title="' + esc(r.donor_name) + '">' + esc(r.donor_norm || r.donor_name) + '</span>',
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
          '<h3 class="dossier-title">' + esc(sel.name) + '</h3>' +
          '<div class="dossier-sub">' + esc(sel.min_year + '–' + sel.max_year + (sel.affiliated_foundation ? ' · ' + (isNl() ? 'Stichting: ' : 'Think tank: ') + sel.affiliated_foundation : '')) + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'EP-plafond 2025' : '2025 EP Ceiling') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.max_2025_eur)) + '">' + fmtC(sel.max_2025_eur) + '</div><div class="ds">' + (sel.max_2025_eur == null ? (isNl() ? 'niet actief 2025' : 'not in 2025 list') : 'maximum awarded') + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Cumulatief EP betaald' : 'Cum. EP Paid') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.total_final_eur)) + '">' + fmtC(sel.total_final_eur) + '</div><div class="ds">' + (isNl() ? 'plafond ' : 'of ') + fmtC(sel.total_max_eur) + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Lidbijdragen (22–24)' : 'Member Contrib. (22–24)') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.appf_contrib_2022_2024_eur)) + '">' + fmtC(sel.appf_contrib_2022_2024_eur) + '</div><div class="ds">' + (sel.member_contributors_listed ? sel.member_contributors_listed + (isNl() ? ' leden' : ' member parties') : 'APPF') + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Donaties (22–26)' : 'Donations (22–26)') + '</div><div class="dv" data-tip="2022-24: ' + esc(fmtE(sel.appf_donations_2022_2024_eur)) + ' | 2025-26 >12k: ' + esc(fmtE(sel.appf_donations_2025_2026_eur)) + '">' + fmtC(appfDonTot) + '</div><div class="ds">' + (isNl() ? 'APPF-meldingen' : 'APPF disclosures') + '</div></div>' +
        '</div>' +
        '<div class="d-block"><h4>' + (isNl() ? 'EP-subsidies (plafond → definitief betaald)' : 'EP grants (ceiling → final paid)') + '</h4><ul class="d-list">' +
          recentY.map(function(y){
            var fTxt = y.final_amount_eur == null ? '<span class="na">' + npTxt + '</span>' : '<span class="nw">' + fmtC(y.final_amount_eur) + '</span>';
            return '<li><span class="d-name"><b>' + y.year + '</b></span><span><span class="muted">' + fmtC(y.maximum_awarded_eur) + '</span> → ' + fTxt + '</span></li>';
          }).join('') +
        '</ul></div>' +
        (partyDons.length ? '<div class="d-block"><h4>' + (isNl() ? 'Recente gemelde bedrijfsdonaties' : 'Recent named legal-person donations') + '</h4><ul class="d-list">' +
          partyDons.map(function(d){
            return '<li><span class="d-name" title="' + esc(d.donor_name) + '">' + esc(d.year + ' · ' + d.donor_name) + '</span><span class="nw">' + fmtC(d.amount_eur) + '</span></li>';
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
        var tip = y.year + ' (' + y.entities + ' parties)\nCeiling: ' + fmtE(y.max_awarded_eur) + '\nFinal paid: ' + (y.paid_entities > 0 ? fmtE(y.final_paid_eur) : npTxt);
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

    var tdTbl = document.getElementById('eu-p-donors-top-table');
    if (tdTbl) {
      tdTbl.innerHTML = tbl(
        isNl()
          ? ['Donateur (rechtspersoon)', 'Land', 'Giften', 'Ontvangende partijen/stichtingen', 'Jaren', 'Totaal (2022–26)']
          : ['Donor (legal person)', 'Country', 'Disclosures', 'Recipients funded', 'Years', 'Total (2022–26)'],
        (D.top_corporate_donors || []).slice(0, 20).map(function(d){
          return [
            '<b>' + esc(d.donor) + '</b>',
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
            esc(e.name),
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

  function renderThinkTanksRegTable(){
    var TT = (EU.think_tanks && EU.think_tanks.register_think_tanks) || {};
    var pool = TT.top_organisations || [];
    var q = ttQuery.trim().toLowerCase();
    var filtered = pool.filter(function(r){
      if (!q) return true;
      return (r.name + ' ' + (r.acronym || '') + ' ' + r.country + ' ' + (r.city || '')).toLowerCase().indexOf(q) !== -1;
    });
    var tblEl = document.getElementById('eu-tt-reg-table');
    if (tblEl) {
      tblEl.innerHTML = tbl(
        isNl()
          ? ['Organisatie (Categorie IV)', 'Land', 'EP-passen', 'FTE', 'EU- / publieke subsidies', 'Totale begroting (org.)']
          : ['Organisation (Category IV)', 'Country', 'EP Passes', 'FTE', 'Declared Grants', 'Declared Total Budget'],
        filtered.map(function(t){
          return [
            '<span title="' + esc(t.id) + '"><b>' + esc(t.name) + '</b>' + (t.acronym ? ' <span class="muted">(' + esc(t.acronym) + ')</span>' : '') + '</span>',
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
          '<h3 class="dossier-title">' + esc(f.name) + '</h3>' +
          '<div class="dossier-sub">' + esc(f.min_year + '–' + f.max_year + (f.affiliated_party ? ' · ' + (isNl() ? 'Verbonden aan: ' : 'Affiliated party: ') + f.affiliated_party : '')) + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">2025 EP Ceiling</div><div class="dv" data-tip="' + esc(fmtE(f.max_2025_eur)) + '">' + fmtC(f.max_2025_eur) + '</div><div class="ds">' + (f.max_2025_eur == null ? 'not in 2025' : 'maximum awarded') + '</div></div>' +
          '<div class="d-stat"><div class="dl">Cum. EP Paid</div><div class="dv" data-tip="' + esc(fmtE(f.total_final_eur)) + '">' + fmtC(f.total_final_eur) + '</div><div class="ds">of ' + fmtC(f.total_max_eur) + '</div></div>' +
          '<div class="d-stat"><div class="dl">APPF Contrib. (22–24)</div><div class="dv" data-tip="' + esc(fmtE(f.appf_contrib_2022_2024_eur)) + '">' + fmtC(f.appf_contrib_2022_2024_eur) + '</div><div class="ds">' + (f.member_contributors_listed ? f.member_contributors_listed + ' member institutes' : 'APPF') + '</div></div>' +
          '<div class="d-stat"><div class="dl">APPF Donations (22–26)</div><div class="dv">' + fmtC((f.appf_donations_2022_2024_eur || 0) + (f.appf_donations_2025_2026_eur || 0)) + '</div><div class="ds">legal &amp; immediate</div></div>' +
        '</div>' +
        '<div class="d-block"><h4>Recent years (EP ceiling → paid)</h4><ul class="d-list">' +
          f.years.slice(-5).reverse().map(function(y){
            var fTxt = y.final_amount_eur == null ? '<span class="na">' + npTxt + '</span>' : '<span class="nw">' + fmtC(y.final_amount_eur) + '</span>';
            return '<li><span class="d-name"><b>' + y.year + '</b></span><span><span class="muted">' + fmtC(y.maximum_awarded_eur) + '</span> → ' + fTxt + '</span></li>';
          }).join('') +
        '</ul></div>' +
        (fdons.length ? '<div class="d-block"><h4>Recent named donors</h4><ul class="d-list">' +
          fdons.map(function(d){ return '<li><span class="d-name">' + esc(d.year + ' · ' + d.donor_name) + '</span><span class="nw">' + fmtC(d.amount_eur) + '</span></li>'; }).join('') +
        '</ul></div>' : '');
    } else if (dossier && selItem) {
      var t = selItem.raw;
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + esc(t.name) + '</h3>' +
          '<div class="dossier-sub">' + esc((t.city ? t.city + ', ' : '') + t.country + ' · TR ID ' + t.id) + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'EP-passen' : 'EP Access Passes') + '</div><div class="dv">' + (t.ep_passes || 0) + '</div><div class="ds">' + (t.fte || 0) + ' FTE</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Opgegeven subsidies' : 'Declared Grants') + '</div><div class="dv" data-tip="' + esc(fmtE(t.eu_grants_eur)) + '">' + fmtC(t.eu_grants_eur) + '</div><div class="ds">EU / public</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Totale begroting' : 'Total Org. Budget') + '</div><div class="dv" data-tip="' + esc(fmtE(t.declared_budget_eur)) + '">' + (t.declared_budget_eur != null ? fmtC(t.declared_budget_eur) : '<span class="na">n/a</span>') + '</div><div class="ds">' + (isNl() ? 'gehele organisatie' : 'full institute budget') + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Lobbykostenklasse' : 'Cost Bracket (if any)') + '</div><div class="dv">' + (t.cost_mid_eur != null ? fmtC(t.cost_mid_eur) : '<span class="na">n/a</span>') + '</div><div class="ds">TR closed year</div></div>' +
        '</div>' +
        ((t.top_contributors && t.top_contributors.length) ? '<div class="d-block"><h4>' + (isNl() ? 'Opgegeven grote financiers' : 'Disclosed major contributors') + '</h4><ul class="d-list">' +
          t.top_contributors.map(function(cb){ return '<li><span class="d-name">' + esc(cb.name) + '</span><span class="nw">' + fmtC(cb.amount_eur) + '</span></li>'; }).join('') +
        '</ul></div>' : '') +
        ((t.interests && t.interests.length) ? '<div class="d-note"><b>Policy fields:</b> ' + esc(t.interests.join(', ')) + '</div>' : '');
    }

    // Party <-> foundation pairing table + countries bars
    var affTbl = document.getElementById('eu-tt-aff-table');
    if (affTbl) {
      var pByA = {}; flist.forEach(function(x){ if (x.abbr) pByA[x.abbr] = x; });
      affTbl.innerHTML = tbl(
        ['Party', 'Affiliated Foundation', 'Found. 2025 EP', 'APPF Contrib. (22–24)'],
        (D.affiliations || []).map(function(a){
          var fObj = pByA[a.foundation_abbr] || {};
          return [
            '<b>' + esc(a.party_abbr) + '</b>',
            esc(a.foundation_name ? (a.foundation_abbr + ' · ' + a.foundation_name) : '—'),
            '<span class="n">' + (fObj.max_2025_eur != null ? fmtC(fObj.max_2025_eur) : '—') + '</span>',
            '<span class="n">' + (fObj.appf_contrib_2022_2024_eur != null ? fmtC(fObj.appf_contrib_2022_2024_eur) : '—') + '</span>'
          ];
        })
      );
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
            esc(f.name),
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

  /* ==========================================================================
     VIEW 4: EU LOBBYING (TRANSPARENCY REGISTER)
     ========================================================================== */
  var lobMetric = 'cost';
  var lobSelCat = null;
  var lobQuery = '';
  var lobCatFilter = 'all';

  function renderLobbySpendersTable(){
    var L = EU.lobbying || {};
    var pool = L.top_spenders || [];
    var q = lobQuery.trim().toLowerCase();
    var filtered = pool.filter(function(r){
      if (lobCatFilter !== 'all' && r.category !== lobCatFilter) return false;
      if (!q) return true;
      return (r.name + ' ' + (r.acronym || '') + ' ' + r.country + ' ' + r.category).toLowerCase().indexOf(q) !== -1;
    });
    var tblEl = document.getElementById('eu-lob-spenders-table');
    if (tblEl) {
      tblEl.innerHTML = tbl(
        isNl()
          ? ['Organisatie', 'Categorie', 'Land', 'Opgegeven bandbreedte', 'FTE', 'EP-passen']
          : ['Organisation', 'Category', 'Country', 'Declared Cost Bracket', 'FTE', 'EP Passes'],
        filtered.map(function(o){
          var br = o.cost_max_eur != null ? (fmtC(o.cost_min_eur) + ' – ' + fmtC(o.cost_max_eur)) : ('≥ ' + fmtC(o.cost_min_eur));
          return [
            '<span title="TR ID: ' + esc(o.id) + '"><b>' + esc(o.name) + '</b></span>',
            esc(o.category),
            esc(o.country),
            '<span class="n" data-tip="Midpoint: ' + esc(fmtE(o.cost_mid_eur)) + '">' + br + '</span>',
            '<span class="n">' + (o.fte || 0) + '</span>',
            '<span class="n">' + (o.ep_passes || 0) + '</span>'
          ];
        })
      );
    }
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
            return '<li><span class="d-name" title="' + esc(s.name) + '">' + esc(s.name) + '</span><span class="nw">' + (s.cost_max_eur == null ? '≥ ' : '') + fmtC(s.cost_mid_eur) + ' (' + s.ep_passes + 'p)</span></li>';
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
            '<b>' + esc(o.name) + '</b>', esc(o.category), esc(o.country),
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
            '<b>' + esc(cleanName) + '</b>',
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

  function renderAll(){
    renderBudgetView();
    renderPartiesView();
    renderThinkTanksView();
    renderLobbyView();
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
