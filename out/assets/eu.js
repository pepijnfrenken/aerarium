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
  var sig = A.sig;
  var fmtC = A.fmtEurCompact;
  var fmtE = A.fmtEurExact;
  var fmtP = A.fmtPct;
  var arr = A.arr;
  var tbl = A.table;

  function isNl(){ return A.getLang ? A.getLang() === 'nl' : false; }

  function mShort(m){
    if (m == null) return 'n/a';
    return fmtC(m * 1e6);
  }
  function mExact(m){
    if (m == null) return 'n/a';
    return fmtE(Math.round(m * 1e6));
  }
  function nfInt(x){
    if (x == null) return 'n/a';
    return new Intl.NumberFormat('en-GB').format(x);
  }

  /* ---------- Masthead sources & footer ---------- */
  A.renderSourcesStrip('eu-srcstrip', EU.sources || []);
  var foot = document.getElementById('eu-foot');
  if (foot) {
    foot.textContent = 'European layer · ' + (EU.sources || []).length + ' sources · ' +
      (EU.generated_at || '') + ' · no network requests';
  }

  /* ---------- Register bilingual dictionary + glossary ---------- */
  if (A.registerGlossary) {
    A.registerGlossary({
      eu_ceiling_paid: {
        en: { term: 'Ceiling vs. Final Paid (EP Grants)', body: 'The European Parliament publishes a maximum awarded ceiling first and settles the final amount paid 1–2 years later. For 2024 and 2025, only ceilings exist; final amounts are unpublished (null), never € 0.' },
        nl: { term: 'Plafond vs. definitief betaald (EP-subsidies)', body: 'Het Europees Parlement publiceert eerst het toegekende maximumplafond en stelt het definitieve bedrag 1–2 jaar later vast. Voor 2024 en 2025 bestaan alleen plafonds; betalingen zijn niet gepubliceerd (null), nooit € 0.' }
      },
      eu_tor: {
        en: { term: 'Allocated Spending vs. Own Resources (Rotterdam Effect)', body: 'Member State allocated expenditure excludes administration, external action, and unallocated funds. Meanwhile Traditional Own Resources (customs duties) are booked where goods enter the EU (e.g. Rotterdam port for NL), not where final consumers live.' },
        nl: { term: 'Toegerekende uitgaven vs. eigen middelen (Rotterdam-effect)', body: 'Aan lidstaten toegerekende uitgaven laten bestuur, buitenlands beleid en niet-toegerekende posten weg. Douanerechten worden bovendien geboekt in het land van binnenkomst (zoals de haven van Rotterdam voor NL), niet waar de eindconsument woont.' }
      },
      eu_fts_grain: {
        en: { term: 'FTS Commitment Grain', body: 'Each Financial Transparency System row is one legal commitment line, not an annual cash payment. The same legal commitment can repeat across multiple budget lines or co-beneficiaries, so NL totals are shown both as printed (€ 2.37 bn) and deduplicated per commitment-beneficiary pair (€ 2.22 bn).' },
        nl: { term: 'FTS-verplichtingenniveau', body: 'Elke regel in het Financial Transparency System is een juridische verplichting, geen jaarlijkse kasbetaling. Dezelfde verplichting kan over meerdere regels herhalen; daarom tonen we NL-totalen zowel zoals gedrukt (€ 2,37 mld) als ontdubbeld per verplichting-ontvangerpaar (€ 2,22 mld).' }
      }
    });
  }

  if (A.registerI18n) {
    A.registerI18n({
      en: {
        eu_kicker: 'European Union: budget, parties, beneficiaries · 2000–2025',
        eu_dek: 'What the European Union appropriates, what the Netherlands receives and contributes, and what European parties and foundations are paid — <b>every figure carries its source and the rung it survives</b>.',
        eunav_budget: 'Explore EU Budget',
        eunav_parties: 'EU Parties & Foundations',
        eunav_fts: 'FTS Beneficiaries & NL Join',
        eunav_chain: 'Audits (ECA) & Chain',
        eunav_sources: 'Methodology & Sources',
        eu_year_lbl: 'Budget year',
        eu_scope_lbl: 'Scope',
        eu_sc_total: 'EU Total',
        eu_sc_eu27: 'EU-27 Allocated',
        eu_sc_nl: 'Netherlands (NL)',
        eu_sc_ngeu: 'NGEU',
        eu_grp_lbl: 'Group bubbles by',
        eu_lvl_h: 'MFF Headings (7)',
        eu_lvl_p: 'Top Programmes',
        eu_leg_reg: 'regular MFF spending',
        eu_leg_ngeu: 'includes NGEU recovery funds',
        eu_bud_hint: 'Bubble area is proportional to spending in the selected scope. Click any MFF heading or programme to inspect its dossier.',
        eu_nl_flow_h3: 'a · Netherlands in the EU budget: allocated spending vs. own-resources contribution (2000–2025)',
        eu_nl_flow_sub: 'Commission DG BUDG · CC BY 4.0',
        eu_ms_h3: 'b · All 27 Member States: allocated EU spending vs. own-resources contribution',
        drawer_eu_bud: 'Show full MFF headings & Member State budget table',
        eu_p_h2: 'What the European Parliament pays European parties and foundations',
        eu_p_meta: 'FINDING-010 · PROBE-011, 015, 017, 018 · 2004–2025',
        eu_cls_lbl: 'Class',
        eu_cls_p: 'European Parties (19)',
        eu_cls_f: 'European Foundations (15)',
        eu_met_lbl: 'Size by',
        eu_m_2025: '2025 Ceiling',
        eu_m_cmax: 'Cumulative Ceiling',
        eu_m_cfin: 'Cumulative Paid',
        eu_p_hint: 'Bubble area is proportional to the selected amount. Red ring marks unpaid ceiling share. Click any entity for its full 2004–2025 series.',
        eu_p_yr_h3: 'a · Ceiling vs. final paid by year (2004–2025)',
        eu_p_yr_sub: '2019 regulation break · 2024–2025 payments not yet published',
        drawer_eu_parties: 'Show full entity & legacy 2004–2011 comparison tables',
        eu_f_h2: 'Commission FTS beneficiaries & the Dutch party-institute join',
        eu_f_meta: 'FINDING-011 · PROBE-013, 016 · 2024 export · CC BY 4.0',
        eu_f_ctrl_h3: 'a · Name-matcher proof: 0 of 27 Dutch party institutes vs. 3 of 3 controls',
        eu_f_nl_prog_h3: 'b · Top EU programmes in the Netherlands (2024 FTS, deduplicated)',
        eu_f_nl_prog_note: 'Deduplicated per legal commitment and beneficiary across 3,429 Dutch records (948 distinct beneficiary names).',
        eu_f_ben_h3: 'c · Top 25 Netherlands beneficiaries in the 2024 Commission FTS export',
        eu_f_ben_sub: 'Contracted commitments, city only (no street addresses)',
        drawer_eu_fts: 'Show top EU-27 & global beneficiary countries (2024 FTS)',
        eu_c_h2: 'The 6-rung chain & European Court of Auditors (Rung 6)',
        eu_c_meta: 'SCOPE-EU · PROBE-012, 014 · ECA CC BY 4.0',
        eu_c_lede: 'The European layer uses the same six-rung grading vocabulary as the national ledger. Below is where each rung currently lands, and what the European Court of Auditors publishes at rung 6.',
        eu_eca_h3: 'What the European Court of Auditors publishes (Rung 6)',
        eu_eca_sub: 'Annual Report 2024 (557 pp.) & Special Report 32/2026',
        eu_scope_h4: 'Scope & future expansion layers',
        eu_scope_list: '<li><b>Shared-management funds (CAP, Cohesion):</b> Member State-managed agricultural and structural funds sit outside the Commission\'s direct/indirect FTS export and require national paying-agency registers.</li><li><b>Amending budgets & EUR-Lex acts (Rung 2):</b> Published as PDF proposals and WAF-gated Official Journal pages rather than machine-readable tables.</li><li><b>Parked Dutch sub-national layers:</b> Municipal (<i>gemeenten</i>), provincial (<i>provincies</i>), and water-board (<i>waterschappen</i>) ledgers remain explicitly parked as separate pluggable modules for future expansion.</li>',
        eu_s_h2: 'Methodology, provenance & downloadable artifacts'
      },
      nl: {
        eu_kicker: 'Europese Unie: begroting, partijen, ontvangers · 2000–2025',
        eu_dek: 'Wat de Europese Unie begroot, wat Nederland ontvangt en afdraagt, en wat Europese partijen en stichtingen ontvangen — <b>elk cijfer draagt zijn bron en de trede die het haalt</b>.',
        eunav_budget: 'Verken EU-begroting',
        eunav_parties: 'EU-partijen & stichtingen',
        eunav_fts: 'FTS-ontvangers & NL-koppeling',
        eunav_chain: 'Controles (ERK) & keten',
        eunav_sources: 'Methodiek & bronnen',
        eu_year_lbl: 'Begrotingsjaar',
        eu_scope_lbl: 'Reikwijdte',
        eu_sc_total: 'EU-totaal',
        eu_sc_eu27: 'EU-27 toegerekend',
        eu_sc_nl: 'Nederland (NL)',
        eu_sc_ngeu: 'NGEU',
        eu_grp_lbl: 'Groepeer bubbels op',
        eu_lvl_h: 'MFK-rubrieken (7)',
        eu_lvl_p: 'Grootste programma’s',
        eu_leg_reg: 'reguliere MFK-uitgaven',
        eu_leg_ngeu: 'inclusief NGEU-herstelfonds',
        eu_bud_hint: 'Bubbeloppervlakte is evenredig met de uitgaven in de gekozen reikwijdte. Klik op een rubriek of programma voor het dossier.',
        eu_nl_flow_h3: 'a · Nederland in de EU-begroting: toegerekende uitgaven vs. afdracht eigen middelen (2000–2025)',
        eu_nl_flow_sub: 'Europese Commissie DG BUDG · CC BY 4.0',
        eu_ms_h3: 'b · Alle 27 lidstaten: toegerekende EU-uitgaven vs. eigen middelen',
        drawer_eu_bud: 'Toon volledige tabel MFK-rubrieken & lidstaten',
        eu_p_h2: 'Wat het Europees Parlement betaalt aan Europese partijen en stichtingen',
        eu_p_meta: 'FINDING-010 · PROBE-011, 015, 017, 018 · 2004–2025',
        eu_cls_lbl: 'Categorie',
        eu_cls_p: 'Europese partijen (19)',
        eu_cls_f: 'Europese stichtingen (15)',
        eu_met_lbl: 'Grootte op',
        eu_m_2025: 'Plafond 2025',
        eu_m_cmax: 'Cumulatief plafond',
        eu_m_cfin: 'Cumulatief betaald',
        eu_p_hint: 'Oppervlakte is evenredig met het gekozen bedrag. Rode ring toont het onbetaalde deel van het plafond. Klik voor de reeks 2004–2025.',
        eu_p_yr_h3: 'a · Plafond vs. definitief betaald per jaar (2004–2025)',
        eu_p_yr_sub: 'Breuklijn 2019 · betalingen 2024–2025 nog niet gepubliceerd',
        drawer_eu_parties: 'Toon volledige entiteitentabel & historische edities 2004–2011',
        eu_f_h2: 'FTS-ontvangers van de Commissie & koppeling met Nederlandse partij-instituten',
        eu_f_meta: 'FINDING-011 · PROBE-013, 016 · export 2024 · CC BY 4.0',
        eu_f_ctrl_h3: 'a · Bewijs naamkoppeling: 0 van 27 partij-instituten vs. 3 van 3 controles',
        eu_f_nl_prog_h3: 'b · Grootste EU-programma’s in Nederland (FTS 2024, ontdubbeld)',
        eu_f_nl_prog_note: 'Ontdubbeld per juridische verplichting en ontvanger over 3.429 Nederlandse regels (948 unieke ontvangers).',
        eu_f_ben_h3: 'c · Top 25 Nederlandse ontvangers in de Commissie-export (FTS 2024)',
        eu_f_ben_sub: 'Gecontracteerde verplichtingen, alleen plaatsnaam (geen woonadres)',
        drawer_eu_fts: 'Toon grootste EU-27- & wereldwijde landen (FTS 2024)',
        eu_c_h2: 'De keten van 6 treden & Europese Rekenkamer (trede 6)',
        eu_c_meta: 'SCOPE-EU · PROBE-012, 014 · ERK CC BY 4.0',
        eu_c_lede: 'De Europese laag gebruikt dezelfde zes treden als de rijksbegroting. Hieronder staat waar elke trede nu landt en wat de Europese Rekenkamer op trede 6 publiceert.',
        eu_eca_h3: 'Wat de Europese Rekenkamer publiceert (trede 6)',
        eu_eca_sub: 'Jaarverslag 2024 (557 p.) & Speciaal verslag 32/2026',
        eu_scope_h4: 'Afbakening & toekomstige uitbreidingen',
        eu_scope_list: '<li><b>Gedeeld beheer (GLB, Cohesie):</b> Landbouw- en structuurfondsen die door lidstaten worden beheerd vallen buiten de directe/indirecte FTS-export en vereisen nationale betaalorganen.</li><li><b>Gewijzigde begrotingen & EUR-Lex (trede 2):</b> Alleen gepubliceerd als losse pdf-voorstellen en WAF-beveiligde Publicatieblad-pagina’s, niet als datatabel.</li><li><b>Geparkeerde Nederlandse bestuurslagen:</b> Gemeenten, provincies en waterschappen blijven als aparte modulaire pagina’s gereserveerd voor vervolgfases.</li>',
        eu_s_h2: 'Methodiek, verantwoording & downloadbare databestanden'
      }
    });
  }

  /* ==========================================================================
     VIEW 1: EU BUDGET EXPLORER (2000-2025 XLSX)
     ========================================================================== */
  var budYear = '2025';
  var budScope = 'total';
  var budLevel = '1';
  var budSelCode = '1.';

  function renderBudgetView(){
    var B = EU.budget || {};
    var timeline = B.timeline || [];
    var yrNum = parseInt(budYear, 10);
    var row = timeline.filter(function(r){ return r.year === yrNum; })[0] || timeline[timeline.length - 1];
    var rows = (B.headings_by_year && B.headings_by_year[budYear]) || [];

    var kpis = document.getElementById('eu-bud-kpis');
    if (kpis && row) {
      var nlShare = row.nl_share_of_eu_ms_pct != null ? fmtP(row.nl_share_of_eu_ms_pct, 2) : 'n/a';
      var gniPct = row.nl_own_resources_pct_gni != null ? fmtP(row.nl_own_resources_pct_gni, 2) : 'n/a';
      kpis.innerHTML =
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'EU-uitgaven (' + row.year + ')' : 'EU Total Expenditure (' + row.year + ')') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(mExact(row.expenditure_total_m)) + '">' + mShort(row.expenditure_total_m) + '</div>' +
          '<div class="kpi-sub">' + esc(row.eu_scope) + ' ' + (isNl() ? 'toegerekend: ' : 'allocated: ') + mShort(row.expenditure_eu_ms_m) + '</div></div>' +
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? 'NL toegerekende uitgaven' : 'NL Allocated Spending') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(mExact(row.expenditure_nl_m)) + '">' + mShort(row.expenditure_nl_m) + '</div>' +
          '<div class="kpi-sub">' + nlShare + ' ' + (isNl() ? 'van EU-27-totaal · NGEU ' : 'of EU-27 · NGEU ') + mShort(row.ngeu_nl_m) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'NL eigen middelen (afdracht)' : 'NL Own Resources Paid') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(mExact(row.own_resources_nl_m)) + '">' + mShort(row.own_resources_nl_m) + '</div>' +
          '<div class="kpi-sub">' + gniPct + ' ' + (isNl() ? 'van NL-BNI · incl. douane ' : 'of NL GNI · incl. customs ') + mShort(row.nl_customs_m) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'NextGenerationEU (' + row.year + ')' : 'NextGenerationEU (' + row.year + ')') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(mExact(row.ngeu_total_m)) + '">' + mShort(row.ngeu_total_m) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'NL NGEU-aandeel: ' : 'NL NGEU share: ') + mShort(row.ngeu_nl_m) + '</div></div>';
    }

    function scopeVal(h){
      if (budScope === 'nl') return h.nl_m || 0;
      if (budScope === 'eu27') return h.eu27_m || 0;
      if (budScope === 'ngeu') return h.ngeu_m || 0;
      return h.total_m || 0;
    }

    var pool = [];
    if (budLevel === '1') {
      pool = rows.filter(function(r){ return r.level === 1; });
    } else {
      pool = rows.filter(function(r){ return r.level >= 2 && scopeVal(r) > 0; })
        .sort(function(a, b){ return scopeVal(b) - scopeVal(a); })
        .slice(0, 16);
    }
    var items = pool.map(function(h){
      var val = scopeVal(h);
      var ngeuFrac = (val > 0 && h.ngeu_m) ? Math.min(1, h.ngeu_m / (h.total_m || val)) : 0;
      var shortL = h.level === 1 ? ('H' + h.code.replace('.', '')) : h.label.split(' - ').pop().slice(0, 16);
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
          'NL:    ' + mExact(h.nl_m) + '\n' +
          'NGEU:  ' + mExact(h.ngeu_m),
        raw: h
      };
    }).filter(function(x){ return x.value > 0; });

    if (!items.some(function(x){ return x.id === budSelCode; }) && items.length) {
      budSelCode = items[0].id;
    }

    var stage = document.getElementById('eu-bud-bubbles');
    var nodes = A.packCircles(items, 540, 390);
    A.renderBubbleSVG(stage, nodes, budSelCode, [], function(id){
      budSelCode = id;
      renderBudgetView();
    });

    var pills = document.getElementById('eu-bud-pills');
    if (pills) {
      pills.innerHTML = items.map(function(it){
        return '<button type="button" class="bpill' + (it.id === budSelCode ? ' selected' : '') + '" data-bid="' + esc(it.id) + '">' + esc(it.shortLabel) + '</button>';
      }).join('');
      arr(pills.querySelectorAll('.bpill')).forEach(function(b){
        b.addEventListener('click', function(){
          budSelCode = b.getAttribute('data-bid');
          renderBudgetView();
        });
      });
    }

    var dossier = document.getElementById('eu-bud-dossier');
    var selItem = items.filter(function(x){ return x.id === budSelCode; })[0];
    if (dossier && selItem) {
      var h = selItem.raw;
      var children = rows.filter(function(r){
        return r.code !== h.code && r.code.indexOf(h.code.replace(/\.$/, '') + '.') === 0 && r.level === h.level + 1;
      }).sort(function(a, b){ return (b.total_m || 0) - (a.total_m || 0); }).slice(0, 6);
      var nlShareH = (h.eu27_m && h.nl_m != null) ? fmtP(100 * h.nl_m / h.eu27_m, 2) : 'n/a';
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + esc(h.label) + '</h3>' +
          '<div class="dossier-sub">' + esc(budYear + ' · Code ' + h.code) + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'EU-totaal' : 'Total EU') + '</div><div class="dv" data-tip="' + esc(mExact(h.total_m)) + '">' + mShort(h.total_m) + '</div><div class="ds">' + (isNl() ? 'Geoormerkt ' : 'Earmarked ') + mShort(h.earmarked_m) + '</div></div>' +
          '<div class="d-stat"><div class="dl">EU-27</div><div class="dv" data-tip="' + esc(mExact(h.eu27_m)) + '">' + mShort(h.eu27_m) + '</div><div class="ds">' + (isNl() ? 'Buiten EU ' : 'Non-EU ') + mShort(h.non_eu_m) + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'NL toegerekend' : 'NL Allocated') + '</div><div class="dv" data-tip="' + esc(mExact(h.nl_m)) + '">' + mShort(h.nl_m) + '</div><div class="ds">' + nlShareH + ' ' + (isNl() ? 'van EU-27' : 'of EU-27') + '</div></div>' +
          '<div class="d-stat"><div class="dl">NGEU</div><div class="dv" data-tip="' + esc(mExact(h.ngeu_m)) + '">' + mShort(h.ngeu_m) + '</div><div class="ds">' + (isNl() ? 'Herstelfonds' : 'Recovery fund') + '</div></div>' +
        '</div>' +
        (children.length ? '<div class="d-block"><h4>' + (isNl() ? 'Onderliggende programma’s' : 'Programmes inside this heading') + '</h4><ul class="d-list">' +
          children.map(function(c){
            return '<li><span class="d-name" title="' + esc(c.label) + '">' + esc(c.code + ' ' + c.label) + '</span>' +
              '<span class="nw" data-tip="Total: ' + esc(mExact(c.total_m)) + ' | NL: ' + esc(mExact(c.nl_m)) + '">' + mShort(c.total_m) + ' <span class="muted">(NL ' + mShort(c.nl_m) + ')</span></span></li>';
          }).join('') + '</ul></div>' : '') +
        '<div class="d-note">' + esc(isNl()
          ? 'Aan lidstaten toegerekende uitgaven omvatten geen extern optreden, bestuur en niet-toegerekende posten, en traditionele eigen middelen (douanerechten) worden geboekt in het land van binnenkomst (zoals de haven van Rotterdam voor NL), niet waar eindconsumenten wonen.'
          : ((B.source && B.source.caveat) || '')) + '</div>';
    }

    // NL 2000-2025 timeline bars
    var tlCard = document.getElementById('eu-nl-timeline-card');
    if (tlCard && timeline.length) {
      var recent = timeline.slice(-10);
      var maxVal = Math.max.apply(null, recent.map(function(r){ return Math.max(r.expenditure_nl_m || 0, r.own_resources_nl_m || 0); }));
      tlCard.innerHTML =
        '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:10px;font-family:var(--sans);font-size:11px;color:var(--muted)">' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#2f6c6d;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'NL toegerekende EU-uitgaven' : 'NL allocated EU spending') + '</span>' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#9a2c25;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'NL afdracht eigen middelen (incl. douane)' : 'NL own-resources paid (incl. customs)') + '</span>' +
        '</div>' +
        recent.map(function(r){
          var wExp = maxVal ? (100 * (r.expenditure_nl_m || 0) / maxVal) : 0;
          var wOwn = maxVal ? (100 * (r.own_resources_nl_m || 0) / maxVal) : 0;
          return '<div style="display:grid;grid-template-columns:46px 1fr 180px;gap:10px;align-items:center;margin-bottom:6px;font-family:var(--sans);font-size:11.5px">' +
            '<span class="nw" style="font-family:var(--num);font-weight:700">' + r.year + '</span>' +
            '<div style="display:flex;flex-direction:column;gap:2px">' +
              '<div style="height:7px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + wExp.toFixed(1) + '%;height:100%;background:#2f6c6d"></div></div>' +
              '<div style="height:7px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + wOwn.toFixed(1) + '%;height:100%;background:#9a2c25"></div></div>' +
            '</div>' +
            '<span class="n" data-tip="Allocated: ' + esc(mExact(r.expenditure_nl_m)) + ' | Paid: ' + esc(mExact(r.own_resources_nl_m)) + ' | Rebate: ' + esc(mExact(r.nl_rebate_m)) + '">' +
              mShort(r.expenditure_nl_m) + ' / ' + mShort(r.own_resources_nl_m) + '</span>' +
          '</div>';
        }).join('');
    }

    // Member state comparison bars
    var msYear = (B.member_states && B.member_states[budYear]) ? budYear : '2025';
    var msList = (B.member_states && B.member_states[msYear]) || [];
    var msTag = document.getElementById('eu-ms-year-tag');
    if (msTag) msTag.textContent = msYear + ' · Commission DG BUDG';
    var msBox = document.getElementById('eu-ms-bars');
    if (msBox && msList.length) {
      var topMs = msList.slice(0, 12);
      if (!topMs.some(function(m){ return m.code === 'NL'; })) {
        var nlMs = msList.filter(function(m){ return m.code === 'NL'; })[0];
        if (nlMs) topMs.push(nlMs);
      }
      var maxMs = Math.max.apply(null, topMs.map(function(m){ return Math.max(m.expenditure_m || 0, m.own_resources_m || 0); }));
      msBox.innerHTML = topMs.map(function(m){
        var isNL = m.code === 'NL';
        var w1 = maxMs ? (100 * (m.expenditure_m || 0) / maxMs) : 0;
        var w2 = maxMs ? (100 * (m.own_resources_m || 0) / maxMs) : 0;
        return '<div style="display:grid;grid-template-columns:44px 1fr 185px;gap:10px;align-items:center;margin-bottom:6px;padding:' + (isNL ? '4px 6px' : '1px 6px') + ';background:' + (isNL ? 'rgba(154,44,37,.07)' : 'transparent') + ';border-radius:4px;font-family:var(--sans);font-size:11.5px">' +
          '<span style="font-family:var(--num);font-weight:' + (isNL ? '700' : '600') + ';color:' + (isNL ? '#9a2c25' : 'var(--ink)') + '">' + esc(m.code) + '</span>' +
          '<div style="display:flex;flex-direction:column;gap:2px">' +
            '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + w1.toFixed(1) + '%;height:100%;background:#2f6c6d"></div></div>' +
            '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + w2.toFixed(1) + '%;height:100%;background:#9a2c25"></div></div>' +
          '</div>' +
          '<span class="n" data-tip="' + esc(m.code + ' ' + msYear + ': allocated ' + mExact(m.expenditure_m) + ', own resources ' + mExact(m.own_resources_m) + ', customs ' + mExact(m.customs_m)) + '">' +
            mShort(m.expenditure_m) + ' / ' + mShort(m.own_resources_m) + '</span>' +
        '</div>';
      }).join('');
    }

    // Raw tables in drawer
    var budTbl = document.getElementById('eu-bud-table');
    if (budTbl) {
      budTbl.innerHTML = tbl(
        ['Code', 'Heading / Programme', 'Total', 'EU-27', 'NL', 'NGEU'],
        rows.filter(function(r){ return r.level <= 2; }).map(function(r){
          return [
            esc(r.code),
            esc(r.label),
            '<span class="n" data-tip="' + esc(mExact(r.total_m)) + '">' + mShort(r.total_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(r.eu27_m)) + '">' + mShort(r.eu27_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(r.nl_m)) + '">' + mShort(r.nl_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(r.ngeu_m)) + '">' + mShort(r.ngeu_m) + '</span>'
          ];
        })
      );
    }
    var msTbl = document.getElementById('eu-ms-table');
    if (msTbl) {
      msTbl.innerHTML = tbl(
        ['MS (' + msYear + ')', 'Allocated EU', 'NGEU', 'Own resources', 'Customs (TOR)', '% GNI paid'],
        msList.map(function(m){
          return [
            '<b>' + esc(m.code) + '</b>',
            '<span class="n" data-tip="' + esc(mExact(m.expenditure_m)) + '">' + mShort(m.expenditure_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(m.ngeu_m)) + '">' + mShort(m.ngeu_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(m.own_resources_m)) + '">' + mShort(m.own_resources_m) + '</span>',
            '<span class="n" data-tip="' + esc(mExact(m.customs_m)) + '">' + mShort(m.customs_m) + '</span>',
            '<span class="n">' + (m.own_resources_pct_gni != null ? fmtP(m.own_resources_pct_gni, 2) : 'n/a') + '</span>'
          ];
        })
      );
    }
    var bsrc = document.getElementById('eu-bud-src');
    if (bsrc && B.source) {
      bsrc.innerHTML = 'Source: <a href="' + esc(B.source.url) + '" target="_blank" rel="noopener">' + esc(B.source.title) + '</a> · ' + esc(B.source.licence) + ' · <code>out/eu-budget-series.json</code>';
    }

    arr(document.querySelectorAll('#eu-bud-years .ypill')).forEach(function(b){
      b.classList.toggle('active', b.getAttribute('data-eyr') === budYear);
    });
    arr(document.querySelectorAll('#eu-bud-scopes .upill')).forEach(function(b){
      b.classList.toggle('active', b.getAttribute('data-escope') === budScope);
    });
    arr(document.querySelectorAll('#eu-bud-level .mpill')).forEach(function(b){
      b.classList.toggle('active', b.getAttribute('data-elvl') === budLevel);
    });
  }

  arr(document.querySelectorAll('#eu-bud-years .ypill')).forEach(function(b){
    b.addEventListener('click', function(){ budYear = b.getAttribute('data-eyr'); renderBudgetView(); });
  });
  arr(document.querySelectorAll('#eu-bud-scopes .upill')).forEach(function(b){
    b.addEventListener('click', function(){ budScope = b.getAttribute('data-escope'); renderBudgetView(); });
  });
  arr(document.querySelectorAll('#eu-bud-level .mpill')).forEach(function(b){
    b.addEventListener('click', function(){ budLevel = b.getAttribute('data-elvl'); renderBudgetView(); });
  });

  /* ==========================================================================
     VIEW 2: EU PARTIES & FOUNDATIONS (2004-2025)
     ========================================================================== */
  var epCls = 'parties';
  var epMetric = '2025';
  var epSelId = null;

  function renderPartiesView(){
    var P = EU.parties || {};
    var S = P.summary || {};

    var plede = document.getElementById('eu-p-lede');
    if (plede) {
      plede.innerHTML = isNl()
        ? 'Het Europees Parlement kende in 2025 maximaal <b>' + fmtC(S.parties_2025_max_eur) + '</b> toe aan ' + S.parties_2025_count + ' Europese partijen en <b>' + fmtC(S.foundations_2025_max_eur) + '</b> aan ' + S.foundations_2025_count + ' stichtingen. Dat zijn <b>plafonds, geen betalingen</b>: definitieve betalingen voor 2024 en 2025 zijn nog niet gepubliceerd.'
        : 'The European Parliament awarded ceilings of <b>' + fmtC(S.parties_2025_max_eur) + '</b> to ' + S.parties_2025_count + ' European parties and <b>' + fmtC(S.foundations_2025_max_eur) + '</b> to ' + S.foundations_2025_count + ' foundations in 2025. Neither figure is cash paid: <b>2024 and 2025 carry no published final payment</b>.';
    }

    var kpis = document.getElementById('eu-p-kpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? '2025 Partij-plafonds' : '2025 Party Ceilings') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(S.parties_2025_max_eur)) + '">' + fmtC(S.parties_2025_max_eur) + '</div>' +
          '<div class="kpi-sub">' + S.parties_2025_count + (isNl() ? ' partijen · betaling niet gepubliceerd' : ' parties · payment not published') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? '2025 Stichtingen-plafonds' : '2025 Foundation Ceilings') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(S.foundations_2025_max_eur)) + '">' + fmtC(S.foundations_2025_max_eur) + '</div>' +
          '<div class="kpi-sub">' + S.foundations_2025_count + (isNl() ? ' stichtingen · betaling niet gepubliceerd' : ' foundations · payment not published') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Cumulatief partijen (2004–25)' : 'Cumulative Parties (2004–25)') + '</div>' +
          '<div class="kpi-val" data-tip="Ceilings: ' + esc(fmtE(S.parties_cum_max_eur)) + ' | Paid: ' + esc(fmtE(S.parties_cum_final_eur)) + '">' + fmtC(S.parties_cum_final_eur) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'betaald t/m 2023 van ' : 'paid through 2023 of ') + fmtC(S.parties_cum_max_eur) + (isNl() ? ' plafond' : ' ceiling') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Cumulatief stichtingen (2008–25)' : 'Cumulative Foundations (2008–25)') + '</div>' +
          '<div class="kpi-val" data-tip="Ceilings: ' + esc(fmtE(S.foundations_cum_max_eur)) + ' | Paid: ' + esc(fmtE(S.foundations_cum_final_eur)) + '">' + fmtC(S.foundations_cum_final_eur) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'betaald t/m 2023 van ' : 'paid through 2023 of ') + fmtC(S.foundations_cum_max_eur) + (isNl() ? ' plafond' : ' ceiling') + '</div></div>';
    }

    var list = epCls === 'parties' ? (P.parties_entities_list || []) : (P.foundations_entities_list || []);
    function eVal(e){
      if (epMetric === 'cum_max') return e.total_max_eur || 0;
      if (epMetric === 'cum_final') return e.total_final_eur || 0;
      return e.max_2025_eur || 0;
    }

    var items = list.map(function(e){
      var v = eVal(e);
      var unpaidFrac = (e.total_max_eur > 0) ? Math.max(0, Math.min(1, 1 - (e.total_final_eur / e.total_max_eur))) : 0;
      var shortN = e.name.split('(')[0].trim();
      if (shortN.length > 18) shortN = shortN.split(' ').slice(0, 3).join(' ');
      return {
        id: e.id,
        label: e.name,
        shortLabel: shortN,
        value: v,
        valLabel: fmtC(v),
        accentShare: unpaidFrac,
        baseStroke: '#39434b',
        accentStroke: '#9a2c25',
        fill: '#fffdf8',
        tip: e.name + '\n2025 ceiling: ' + fmtE(e.max_2025_eur) + '\nCum. ceiling: ' + fmtE(e.total_max_eur) + '\nCum. paid: ' + fmtE(e.total_final_eur),
        raw: e
      };
    }).filter(function(x){ return x.value > 0; });

    if (!items.some(function(x){ return x.id === epSelId; }) && items.length) {
      epSelId = items[0].id;
    }

    var stage = document.getElementById('eu-p-bubbles');
    var nodes = A.packCircles(items, 540, 390);
    A.renderBubbleSVG(stage, nodes, epSelId, [], function(id){
      epSelId = id;
      renderPartiesView();
    });

    var pills = document.getElementById('eu-p-pills');
    if (pills) {
      pills.innerHTML = list.map(function(e){
        var sn = e.name.split('(')[0].trim().slice(0, 22);
        return '<button type="button" class="bpill' + (e.id === epSelId ? ' selected' : '') + '" data-bid="' + esc(e.id) + '">' + esc(sn) + '</button>';
      }).join('');
      arr(pills.querySelectorAll('.bpill')).forEach(function(b){
        b.addEventListener('click', function(){
          epSelId = b.getAttribute('data-bid');
          renderPartiesView();
        });
      });
    }

    var npTxt = isNl() ? 'niet gepubliceerd' : 'not published';
    var dossier = document.getElementById('eu-p-dossier');
    var sel = list.filter(function(e){ return e.id === epSelId; })[0] || list[0];
    if (dossier && sel) {
      var recentY = sel.years.slice(-8).reverse();
      dossier.innerHTML =
        '<div class="dossier-head"><div>' +
          '<h3 class="dossier-title">' + esc(sel.name) + '</h3>' +
          '<div class="dossier-sub">' + esc(sel.min_year + '–' + sel.max_year + ' · ' + sel.years.length + (isNl() ? ' regels · ' : ' rows · ') + sel.null_final_years + (isNl() ? ' onbetaald/niet gepubliceerd' : ' unpaid/unpublished')) + '</div>' +
        '</div></div>' +
        '<div class="d-metrics">' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? '2025 Plafond' : '2025 Ceiling') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.max_2025_eur)) + '">' + fmtC(sel.max_2025_eur) + '</div><div class="ds">' + (sel.max_2025_eur == null ? (isNl() ? 'niet actief in 2025' : 'not in 2025 list') : (isNl() ? 'maximum toegekend' : 'maximum awarded')) + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? '2023 Betaald' : '2023 Final Paid') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.final_2023_eur)) + '">' + (sel.final_2023_eur == null ? '<span class="na">' + npTxt + '</span>' : fmtC(sel.final_2023_eur)) + '</div><div class="ds">' + (isNl() ? 'plafond ' : 'ceiling ') + fmtC(sel.max_2023_eur) + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Cumulatief plafond' : 'Cum. Ceiling') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.total_max_eur)) + '">' + fmtC(sel.total_max_eur) + '</div><div class="ds">' + sel.min_year + '–' + sel.max_year + '</div></div>' +
          '<div class="d-stat"><div class="dl">' + (isNl() ? 'Cumulatief betaald' : 'Cum. Paid') + '</div><div class="dv" data-tip="' + esc(fmtE(sel.total_final_eur)) + '">' + fmtC(sel.total_final_eur) + '</div><div class="ds">' + sel.paid_years + ' ' + (isNl() ? 'betaalde jaren' : 'settled years') + '</div></div>' +
        '</div>' +
        '<div class="d-block"><h4>' + (isNl() ? 'Recente jaren (plafond → betaald)' : 'Recent years (ceiling → final paid)') + '</h4><ul class="d-list">' +
          recentY.map(function(y){
            var fTxt = y.final_amount_eur == null ? '<span class="na">' + npTxt + '</span>' : '<span class="nw" data-tip="' + esc(fmtE(y.final_amount_eur)) + '">' + fmtC(y.final_amount_eur) + '</span>';
            return '<li><span class="d-name"><b>' + y.year + '</b></span><span><span class="muted" data-tip="' + esc(fmtE(y.maximum_awarded_eur)) + '">' + fmtC(y.maximum_awarded_eur) + '</span> → ' + fTxt + '</span></li>';
          }).join('') +
        '</ul></div>';
    }

    // Yearly bars
    var yearly = epCls === 'parties' ? (P.parties_by_year || []) : (P.foundations_by_year || []);
    var yrBox = document.getElementById('eu-p-yearly-bars');
    if (yrBox && yearly.length) {
      var maxY = Math.max.apply(null, yearly.map(function(y){ return y.max_awarded_eur || 0; }));
      yrBox.innerHTML =
        '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:10px;font-family:var(--sans);font-size:11px;color:var(--muted)">' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#39434b;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Maximum plafond' : 'Maximum awarded ceiling') + '</span>' +
          '<span><i style="display:inline-block;width:10px;height:10px;background:#9a2c25;border-radius:2px;margin-right:5px"></i>' + (isNl() ? 'Definitief betaald' : 'Final paid') + '</span>' +
        '</div>' +
        yearly.slice().reverse().map(function(y){
          var wM = maxY ? (100 * y.max_awarded_eur / maxY) : 0;
          var wF = maxY ? (100 * y.final_paid_eur / maxY) : 0;
          var paidLbl = y.paid_entities === 0 ? '<span class="na">' + npTxt + '</span>' : fmtC(y.final_paid_eur);
          return '<div style="display:grid;grid-template-columns:46px 1fr 185px;gap:10px;align-items:center;margin-bottom:5px;font-family:var(--sans);font-size:11.5px">' +
            '<span style="font-family:var(--num);font-weight:700">' + y.year + '</span>' +
            '<div style="display:flex;flex-direction:column;gap:2px">' +
              '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + wM.toFixed(1) + '%;height:100%;background:#39434b"></div></div>' +
              '<div style="height:6px;background:#ece8dc;border-radius:2px;overflow:hidden"><div style="width:' + wF.toFixed(1) + '%;height:100%;background:#9a2c25"></div></div>' +
            '</div>' +
            '<span class="n" data-tip="Ceiling: ' + esc(fmtE(y.max_awarded_eur)) + ' | Paid: ' + esc(fmtE(y.final_paid_eur)) + ' (' + y.paid_entities + '/' + y.entities + ')">' +
              fmtC(y.max_awarded_eur) + ' / ' + paidLbl + '</span>' +
          '</div>';
        }).join('');
    }

    var ptbl = document.getElementById('eu-p-table');
    if (ptbl) {
      ptbl.innerHTML = tbl(
        ['Entity', 'Span', '2025 Ceiling', 'Cum. Ceiling', 'Cum. Paid', 'Unpublished finals'],
        list.map(function(e){
          return [
            esc(e.name),
            esc(e.min_year + '–' + e.max_year),
            '<span class="n" data-tip="' + esc(fmtE(e.max_2025_eur)) + '">' + (e.max_2025_eur == null ? '<span class="na">n/a</span>' : fmtC(e.max_2025_eur)) + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(e.total_max_eur)) + '">' + fmtC(e.total_max_eur) + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(e.total_final_eur)) + '">' + fmtC(e.total_final_eur) + '</span>',
            '<span class="n">' + e.null_final_years + ' / ' + e.years.length + '</span>'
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
            esc(s.source),
            esc(s.kind),
            '<span class="n">' + s.rows + '</span>',
            '<span class="n">' + s.blocks + '</span>',
            '<span class="n">' + s.na_final_count + '</span>',
            '<span class="n">' + s.dash_printed_null + '</span>',
            esc(s.text_layer_check.maximum_awarded + ' max, ' + s.text_layer_check.final_amount + ' final')
          ];
        })
      );
    }

    var psrc = document.getElementById('eu-p-src');
    if (psrc) {
      psrc.innerHTML = 'Source: European Parliament funding-amounts PDFs (2004–2025) &amp; <a href="https://www.appf.europa.eu/en/other-information/ep-documents" target="_blank" rel="noopener">APPF EP documents</a> · <code>out/eu-party-amounts-{parties,foundations,legacy}.json</code>';
    }

    arr(document.querySelectorAll('#eu-p-class .mpill')).forEach(function(b){
      b.classList.toggle('active', b.getAttribute('data-ecls') === epCls);
    });
    arr(document.querySelectorAll('#eu-p-metric .mpill')).forEach(function(b){
      b.classList.toggle('active', b.getAttribute('data-epm') === epMetric);
    });
  }

  arr(document.querySelectorAll('#eu-p-class .mpill')).forEach(function(b){
    b.addEventListener('click', function(){ epCls = b.getAttribute('data-ecls'); epSelId = null; renderPartiesView(); });
  });
  arr(document.querySelectorAll('#eu-p-metric .mpill')).forEach(function(b){
    b.addEventListener('click', function(){ epMetric = b.getAttribute('data-epm'); renderPartiesView(); });
  });

  /* ==========================================================================
     VIEW 3: FTS BENEFICIARIES & NL JOIN (2024)
     ========================================================================== */
  function renderFtsView(){
    var F = EU.fts || {};
    var C = F.counts || {};
    var NL = F.nl_summary || {};
    var OV = F.nl_overlap || {};
    var OVC = OV.corpus || {};
    var totArr = (F.amounts && F.amounts.totals) || [];
    var primaryTot = totArr[0] ? parseFloat(totArr[0].total_eur) : 0;
    var nlDedup = parseFloat(NL.contracted_eur_deduplicated || OVC.contracted_eur_deduplicated_by_commitment || 0);
    var nlRaw = parseFloat(NL.contracted_eur || OVC.contracted_eur || 0);

    var lede = document.getElementById('eu-f-lede');
    if (lede) {
      lede.innerHTML = isNl()
        ? 'De Commissie-export van 2024 telt <b>' + nfInt(C.records) + ' regels</b> (' + fmtC(primaryTot) + ' gecontracteerd), waarvan <b>' + nfInt(OVC.netherlands_records) + ' Nederlandse regels</b> over <b>' + nfInt(OVC.distinct_beneficiary_names) + ' ontvangers</b> (' + fmtC(nlDedup) + ' ontdubbeld). Geen enkel van de <b>27 Nederlandse partij-instituten</b> komt erin voor.'
        : 'The 2024 Commission export holds <b>' + nfInt(C.records) + ' records</b> (' + fmtC(primaryTot) + ' contracted), including <b>' + nfInt(OVC.netherlands_records) + ' Netherlands records</b> across <b>' + nfInt(OVC.distinct_beneficiary_names) + ' beneficiary names</b> (' + fmtC(nlDedup) + ' deduplicated). <b>Zero of the 27 Dutch party institutes</b> appear among them.';
    }

    var kpis = document.getElementById('eu-f-kpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'FTS 2024 Totaal' : 'FTS 2024 Total') + '</div>' +
          '<div class="kpi-val" data-tip="' + esc(fmtE(primaryTot)) + '">' + fmtC(primaryTot) + '</div>' +
          '<div class="kpi-sub">' + nfInt(C.records) + (isNl() ? ' regels · ' : ' records · ') + nfInt(C.distinct_budget_lines) + (isNl() ? ' begrotingsregels' : ' budget lines') + '</div></div>' +
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? 'Nederland (ontdubbeld)' : 'Netherlands (Deduplicated)') + '</div>' +
          '<div class="kpi-val" data-tip="Deduplicated: ' + esc(fmtE(nlDedup)) + ' | As printed: ' + esc(fmtE(nlRaw)) + '">' + fmtC(nlDedup) + '</div>' +
          '<div class="kpi-sub">' + nfInt(OVC.netherlands_records) + (isNl() ? ' regels · ' : ' rows · ') + nfInt(OVC.distinct_beneficiary_names) + (isNl() ? ' ontvangers' : ' beneficiaries') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'NL partij-instituten in FTS' : 'Dutch Party Institutes Matched') + '</div>' +
          '<div class="kpi-val">0 / ' + ((OV.summary && OV.summary.targets_total) || 27) + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Controles gevonden: ' : 'Controls matched: ') + ((OV.summary && OV.summary.controls_found) || 3) + ' / ' + ((OV.summary && OV.summary.controls_expected) || 3) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'EU-partijen in FTS' : 'EU Parties &amp; Foundations in FTS') + '</div>' +
          '<div class="kpi-val">0 exact</div>' +
          '<div class="kpi-sub">' + (isNl() ? '1 vage match: jongerenorganisatie YEPP' : '1 fuzzy match: youth wing YEPP') + '</div></div>';
    }

    var jnote = document.getElementById('eu-f-join-note');
    if (jnote) {
      jnote.textContent = isNl()
        ? 'Omdat het FTS geen KvK-nummer voert, koppelt de matcher op kenmerkende naamwoorden in volgorde. Drie grote Nederlandse onderzoeksinstellingen moeten worden gevonden om te bewijzen dat de matcher werkt.'
        : 'Because FTS carries no KvK number, matching requires every distinctive token of the institute name in order. Three known Dutch research organisations are checked as positive controls.';
    }

    var ctbl = document.getElementById('eu-f-controls-table');
    if (ctbl) {
      ctbl.innerHTML = tbl(
        ['Control entity', 'Records', 'Matched FTS name'],
        (OV.controls || []).map(function(c){
          return [esc(c.keyword.toUpperCase()), '<span class="n">' + c.records + '</span>', esc((c.names || []).slice(0, 2).join('; '))];
        })
      );
    }

    var fbox = document.getElementById('eu-f-fuzzy-box');
    if (fbox) {
      var fh = (F.fuzzy_hits || [])[0];
      if (fh) {
        var famt = parseFloat((fh.contracted_eur || '0').replace(/,/g, ''));
        fbox.innerHTML = '<strong>' + (isNl() ? 'Enige treffer op Europese partijen (vaag / verkeerde entiteit):' : 'Only European party hit (fuzzy — different legal entity):') + '</strong> ' +
          esc(fh.beneficiary) + ' (' + esc(fh.country) + ', <span class="nw" data-tip="' + esc(fmtE(famt)) + '">' + fmtC(famt) + '</span>, ' + esc(fh.programme) + ').';
      }
    }

    var nptbl = document.getElementById('eu-f-nl-prog-table');
    if (nptbl) {
      nptbl.innerHTML = tbl(
        ['Programme', 'Rows', 'Contracted (dedup.)'],
        (NL.top_programmes || []).slice(0, 10).map(function(p){
          var v = parseFloat(p.contracted_eur_deduplicated || 0);
          return [esc(p.programme), '<span class="n">' + nfInt(p.records) + '</span>', '<span class="n" data-tip="' + esc(fmtE(v)) + '">' + fmtC(v) + '</span>'];
        })
      );
    }

    var nbtbl = document.getElementById('eu-f-nl-ben-table');
    if (nbtbl) {
      nbtbl.innerHTML = tbl(
        ['Beneficiary', 'City', 'NFPO', 'Rows', 'Primary programme', 'Contracted (dedup.)'],
        (NL.top_beneficiaries || []).map(function(b){
          var v = parseFloat(b.contracted_eur_deduplicated || 0);
          return [
            esc(b.name),
            esc(b.city || ''),
            esc(b.nfpo || ''),
            '<span class="n">' + b.records + '</span>',
            esc(b.primary_programme || ''),
            '<span class="n" data-tip="' + esc(fmtE(v)) + '">' + fmtC(v) + '</span>'
          ];
        })
      );
    }

    var ctryTbl = document.getElementById('eu-f-countries-table');
    if (ctryTbl) {
      ctryTbl.innerHTML = tbl(
        ['Country', 'Records', 'Distinct beneficiaries', 'Contracted (printed sum)'],
        (F.top_countries || []).map(function(c){
          var v = parseFloat(c.contracted_eur || 0);
          return [
            esc(c.country),
            '<span class="n">' + nfInt(c.records) + '</span>',
            '<span class="n">' + nfInt(c.distinct_beneficiaries) + '</span>',
            '<span class="n" data-tip="' + esc(fmtE(v)) + '">' + fmtC(v) + '</span>'
          ];
        })
      );
    }

    var fsrc = document.getElementById('eu-f-src');
    if (fsrc) {
      fsrc.innerHTML = 'Source: <a href="https://ec.europa.eu/budget/financial-transparency-system/index.html" target="_blank" rel="noopener">European Commission FTS (2024 CSV)</a> · CC BY 4.0 · <code>out/eu-fts-2024.json</code> &amp; <code>out/eu-nl-overlap.json</code>';
    }
  }

  /* ==========================================================================
     VIEW 4: AUDITS (ECA) & 6-RUNG CHAIN
     ========================================================================== */
  function renderChainView(){
    var E = EU.eca || {};
    var ctbl = document.getElementById('eu-chain-table');
    if (ctbl) {
      ctbl.innerHTML = tbl(
        ['Rung', 'National (The State)', 'European Union', 'Grade', 'What holds & where it breaks'],
        (E.rungs || []).map(function(r){
          return [
            '<b>' + r.rung + '</b>',
            esc(r.national),
            esc(r.european),
            '<span class="tag">' + esc(r.status) + '</span>',
            esc(r.note)
          ];
        })
      );
    }

    var ar = E.annual_report || {};
    var sr = E.special_report || {};
    var ek = document.getElementById('eu-eca-kpis');
    if (ek) {
      ek.innerHTML =
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'ERK Jaarverslag 2024' : 'ECA Annual Report 2024') + '</div>' +
          '<div class="kpi-val">' + (ar.pages || 557) + ' pp.</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Betrouwbaarheidsverklaring per MFK-rubriek + RRF' : 'Statement of assurance by MFF heading + RRF') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Speciaal verslag 32/2026' : 'Special Report 32/2026') + '</div>' +
          '<div class="kpi-val">' + (sr.pages || 60) + ' pp.</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Programmanamen in lopende tekst' : 'EU budget decommitments · prose programme names') + '</div></div>' +
        '<div class="kpi accent"><div class="kpi-label">' + (isNl() ? 'Gedeelde sleutel' : 'Shared Line / Beneficiary Key') + '</div>' +
          '<div class="kpi-val">' + (E.shared_key_observed ? 'Yes' : 'None') + '</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Geen machineleesbare bevinding-koppeling' : 'No machine-readable finding-to-line key') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + (isNl() ? 'Rung 6 Status' : 'Rung 6 Grade') + '</div>' +
          '<div class="kpi-val">aggregate-only</div>' +
          '<div class="kpi-sub">' + (isNl() ? 'Foutenpercentages per MFK-rubriek' : 'Error rates per policy area, not per beneficiary') + '</div></div>';
    }

    var csrc = document.getElementById('eu-c-src');
    if (csrc && ar.url) {
      csrc.innerHTML = 'Source: <a href="' + esc(ar.url) + '" target="_blank" rel="noopener">ECA 2024 Annual Report</a> · ' + esc(ar.licence || 'CC BY 4.0') + ' · <code>out/eu-eca.json</code>';
    }
  }

  renderBudgetView();
  renderPartiesView();
  renderFtsView();
  renderChainView();

  if (A.onLangChange) {
    A.onLangChange(function(){
      renderBudgetView();
      renderPartiesView();
      renderFtsView();
      renderChainView();
    });
  }
})();
