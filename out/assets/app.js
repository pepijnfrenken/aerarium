(function(){
  'use strict';

  // The site is two pages now: this block belongs to the party page, which is the only page that carries #data.
  // A reader who lands on state.html loads the same script, so the block returns instead of throwing on a missing
  // payload. The state block below has guarded its own id from the start.
  var _partyPayload = document.getElementById('data');
  // Content, not just the element: the render harness creates an element for any id a script asks for, so an
  // existence check passed on the state page and JSON.parse then threw on an empty string. A page whose payload
  // block is present but empty should degrade, not die.
  if (!_partyPayload || !_partyPayload.textContent) return;
  var DATA = JSON.parse(_partyPayload.textContent);
  var SRC = {};
  DATA.meta.sources.forEach(function(s){ SRC[s.id] = s; });

  var NA = '<span class="na">n/a</span>';
  var YS = ['2022','2023','2024'];

  function esc(s){
    return String(s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function own(o,k){ return o != null && Object.prototype.hasOwnProperty.call(o,k); }
  function getY(by,y){ return own(by,y) ? by[y] : null; }
  function sumNums(xs){
    var v = xs.filter(function(x){ return x != null; });
    return v.length ? v.reduce(function(a,b){ return a+b; },0) : null;
  }
  var NF = new Intl.NumberFormat('en-GB');
  function pnum(v,d){
    if(v == null) return 'n/a';
    if(d == null) d = Math.abs(v-Math.round(v)) < 0.005 ? 0 : 2;
    return new Intl.NumberFormat('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
  }
  function n(v){ return v == null ? NA : '<span class="nw">'+NF.format(v)+'</span>'; }
  function eur(v){
    if(v == null) return NA;
    var d = Math.abs(v-Math.round(v)) < 0.005 ? 0 : 2;
    return '<span class="nw">€\u00a0'+pnum(v,d)+'</span>';
  }
  function peur(v){
    if(v == null) return 'n/a';
    var d = Math.abs(v-Math.round(v)) < 0.005 ? 0 : 2;
    return '€ '+pnum(v,d);
  }
  function pct(v){ return v == null ? NA : pnum(v,1)+'%'; }
  function shortUrl(u){
    try { var x = new URL(u); return x.host + x.pathname; } catch(e){ return u; }
  }
  function srcTag(ids, prefix){
    return ids.map(function(id){
      var s = SRC[id];
      return '<span class="tag">Source</span>' + (prefix ? esc(prefix)+' ' : '') +
        '<a href="'+esc(s.url)+'" rel="noopener" title="'+esc(s.label)+'">'+esc(s.label)+'</a> ' +
        '<span class="url">'+esc(shortUrl(s.url))+'</span> · '+esc(s.licence);
    }).join('<br>');
  }
  function line(k,v){ return k + new Array(Math.max(2, 17-k.length)).join(' ') + v; }

  /* ---------- tips (guarded; shared handler also attached globally) ---------- */
  var tip = document.getElementById('tip');
  function placeTip(x,y){
    if(!tip) return;
    var r = tip.getBoundingClientRect();
    var left = x + 14, top = y - r.height - 12;
    if(left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if(left < 8) left = 8;
    if(top < 8) top = y + 18;
    if(top + r.height > window.innerHeight - 8) top = window.innerHeight - r.height - 8;
    tip.style.left = left+'px';
    tip.style.top = top+'px';
  }
  function showTip(text,x,y){
    if(!tip) return;
    tip.textContent = text;
    tip.classList.add('on');
    tip.setAttribute('aria-hidden','false');
    placeTip(x,y);
  }
  function hideTip(){
    if(!tip) return;
    tip.classList.remove('on');
    tip.setAttribute('aria-hidden','true');
  }

  /* ---------- masthead ---------- */
  document.getElementById('srcstrip').innerHTML = DATA.meta.sources.map(function(s){
    return '<div class="srccard">' +
      '<div class="sid">'+esc(s.id)+'</div>' +
      '<div class="slabel"><a href="'+esc(s.url)+'" rel="noopener">'+esc(s.label)+'</a></div>' +
      '<div class="slic">'+esc(s.licence)+'</div>' +
    '</div>';
  }).join('');


  /* ---------- latest year: 2025 ---------- */
  (function(){
    var L = DATA.latest;
    if(!L) return;
    // Every party in the file is shown, including one that appears with no figures at all. A party that
    // filed nil, or filed only the first workbook, is a disclosure fact; a party that appears in the source
    // with nothing must not vanish from the table. Requiring a positive sum hid five of the twelve parties
    // whose final-three-weeks figure is null.
    var rows = L.parties.slice();
    var max = Math.max.apply(null, rows.map(function(p){ return (p.gifts_to_8oct||0)+(p.gifts_final_3_weeks||0); }));
    var body = rows.map(function(p){
      // b is null when the party filed nothing in the supplementary workbook. That is not zero:
      // rendering it as EUR 0 states that the party disclosed no gifts in those three weeks, which
      // the document does not say. null renders as a dash and the total is marked partial.
      var b = p.gifts_final_3_weeks;
      var a = p.gifts_to_8oct;
      var bNum = (b == null) ? 0 : b;
      var nothing = (a == null && b == null);
      // Neither amount published is not a total of zero. It used to render EUR 0, which states that the filer
      // disclosed nothing - a claim the workbook does not make.
      var tot = nothing ? null : (a||0) + bNum;
      var w = (tot && max>0) ? (tot/max)*100 : 0;
      var wa = (tot>0 && a!=null) ? (a/tot)*100 : 0;
      var wb = (tot>0 && bNum) ? (bNum/tot)*100 : 0;
      var tipText = [p.partij+' \u2014 2025' + (nothing ? ' (no filing in either workbook)' : ''),
        line('Gifts to 8 Oct', peur(a)),
        line('Final 3 weeks', peur(b)),
        line('2025 to the election', peur(tot)),
        line('Debts, 22 months', peur(p.debts_22mo)),
        line('Debts, 3 weeks', peur(p.debts_3wk))].join('\n');
      return '<tr>'+
        '<td class="party">'+esc(p.partij)+
          ((p.filers && p.filers.length>1) ? ' <span class="muted">('+esc(p.filers.join(' + '))+' filed)</span>' : '')+
        '</td>'+
        '<td class="n">'+eur(a)+'</td>'+
        '<td class="n">'+eur(b)+'</td>'+
        '<td class="n total">'+eur(tot)+
          (nothing ? ' <span class="muted" title="Present in the overview, but neither workbook publishes an amount for it">no filing</span>'
                   : (b == null ? ' <span class="muted" title="The party filed nothing in the supplementary workbook, so this covers 1 January to 8 October only">partial</span>' : ''))+'</td>'+
        '<td class="barcell"><div class="bigbar" tabindex="0" data-tip="'+esc(tipText)+'">'+
          '<span class="bfill" style="width:'+w.toFixed(2)+'%">'+
            (a ? '<i class="g" style="width:'+wa.toFixed(1)+'%"></i>' : '')+
            (b ? '<i class="g" style="width:'+wb.toFixed(1)+'%;opacity:.45"></i>' : '')+
          '</span></div></td>'+
        '<td class="n">'+eur(p.debts_22mo)+'</td>'+
        '<td class="n">'+eur(p.debts_3wk)+'</td>'+
        '<td class="n">'+(p.donors==null?NA:n(p.donors))+'</td>'+
      '</tr>';
    }).join('');
    document.getElementById('latest-table').innerHTML =
      '<table><thead><tr><th>Party</th>'+
      '<th class="n">Gifts to 8 Oct<span class="unit">2025</span></th>'+
      '<th class="n">Final 3 weeks<span class="unit">9\u201329 Oct</span></th>'+
      '<th class="n">2025 to the election<span class="unit">sum</span></th>'+
      '<th>Gifts, split<span class="unit">solid = to 8 Oct, pale = last 3 weeks</span></th>'+
      '<th class="n">Debts<span class="unit">2024\u20138 Oct 25</span></th>'+
      '<th class="n">Debts<span class="unit">9\u201329 Oct 25</span></th>'+
      '<th class="n" title="Count of donor-total rows with a positive 2025 amount, not distinct people and not a party count">Donor rows<span class="unit">2025, positive</span></th>'+
      '</tr></thead><tbody>'+body+'</tbody></table>';
    var sv = (L.seat_view || []).filter(function(x){ return x.gifts > 0 || x.seats > 0; });
    var md = (L.media || []);
    if(md.length){
      var mt = L.media_totals || {};
      // Two corrections here. The party row adds the two windows, so it is not a balance "at filing"; and the
      // creditor cell counted records, not names - one creditor appearing in both windows was counted twice.
      document.getElementById('media-table').innerHTML =
        '<table><thead><tr><th>Party</th><th class="n">Media creditors<span class="unit">both periods pooled, balance</span></th>'+
        '<th class="n">Share of its disclosed debt</th><th class="n">Creditor records<span class="unit">names may repeat</span></th><th>Largest single creditor</th></tr></thead><tbody>'+
        md.map(function(x){
          var top = x.creditors && x.creditors.length ? x.creditors[0] : null;
          return '<tr><td class="party">'+esc(x.partij)+
            ((x.filers && x.filers.length>1) ? ' <span class="muted">('+esc(x.filers.join(' + '))+' filed)</span>' : '')+
            '</td>'+
            '<td class="n">'+eur(x.media_eur)+'</td>'+
            '<td class="n">'+pct(x.media_share_of_debt)+'</td>'+
            '<td class="n">'+n(x.creditors ? x.creditors.length : null)+'</td>'+
            '<td class="muted">'+(top ? esc(top.crediteur)+' · '+peur(top.bedrag) : '')+'</td></tr>';
        }).join('')+'</tbody>'+
        // Two disjoint windows, two totals. Adding them would state a figure neither overview publishes, and
        // the artifact says exactly that; the old footer printed the sum under the word "Total".
        '<tfoot>'+ (mt||[]).map(function(w){
          var share = (w.all_debt_eur ? (100*w.media_eur/w.all_debt_eur) : null);
          return '<tr><td class="muted">'+esc(w.period)+'</td><td class="n"><b>'+eur(w.media_eur)+'</b></td>'+
            '<td colspan="3" class="muted">'+pnum(share,1)+'% of that window\'s disclosed debt ('+
            peur(w.all_debt_eur)+') \u00b7 '+n(w.media_creditor_rows)+' of '+n(w.creditor_rows)+' creditor rows</td></tr>';
        }).join('')+'</tfoot></table>';
      document.getElementById('media-count').textContent = md.length+' parties with media debt \u00b7 rows pool two periods';
      var un = L.media_unclassified || {};
      var unNames = Object.keys(un);
      var unTotal = unNames.reduce(function(a,k){ return a + un[k]; }, 0);
      document.getElementById('media-unclass').innerHTML = unNames.length
        ? '<span class="nw">'+peur(unTotal)+'</span> across '+unNames.length+' creditor names did not match any bucket and is listed as unclassified in the data rather than forced into one.'
        : 'every creditor matched a bucket.';
    }

    var cr = (L.creditors || []);
    if(cr.length){
      document.getElementById('cred-table').innerHTML =
        '<table><thead><tr><th>Party</th><th>Creditor</th><th class="n">Owed</th><th>Period covered</th><th>Neveninstelling</th></tr></thead><tbody>'+
        cr.map(function(c){
          return '<tr><td class="party">'+esc(c.partij)+'</td><td>'+esc(c.crediteur)+'</td>'+
            '<td class="n">'+eur(c.bedrag)+'</td><td class="muted">'+esc(c.period)+'</td>'+
            '<td class="muted">'+(c.neveninstelling || '')+'</td></tr>';
        }).join('')+'</tbody></table>';
      document.getElementById('cred-count').textContent =
        cr.length+' of '+L.creditor_count+' creditor rows · largest first';
    }

    document.getElementById('latest-seat').innerHTML =
      '<table><thead><tr><th>List</th><th class="n">Seats<span class="unit">2025</span></th>'+
      '<th class="n">Gifts, 2025 to election</th><th class="n">Gifts per seat</th><th>Filed as</th></tr></thead><tbody>'+
      sv.map(function(x){
        return '<tr>'+
          '<td class="party">'+esc(x.lijst)+'</td>'+
          '<td class="n">'+n(x.seats)+'</td>'+
          '<td class="n">'+eur(x.gifts)+'</td>'+
          '<td class="n total">'+(x.per_seat==null ? '<span class="na">no seat</span>' : eur(x.per_seat))+'</td>'+
          '<td class="muted">'+esc(x.filers.join(' + '))+'</td>'+
        '</tr>';
      }).join('')+'</tbody></table>';
    document.getElementById('seat-count').textContent =
      sv.filter(function(x){ return x.seats>0; }).length+' lists with seats';

    var _pos = rows.filter(function(p){
      var t = (p.gifts_to_8oct == null && p.gifts_final_3_weeks == null) ? null
            : (p.gifts_to_8oct||0) + (p.gifts_final_3_weeks||0);
      return t != null && t > 0;
    }).length;
    // These are display groups, not filings: the groups merge filer labels (27 groups expand to 28 labels) and one
    // of them is a party whose only row is a debt overview with no gift amount at all.
    document.getElementById('latest-count').textContent =
      rows.length+' display groups \u00b7 '+_pos+' with a positive 2025 amount';
    document.getElementById('latest-lede').innerHTML =
      'The dashboard stops at 2024. <b>2025 is published somewhere else:</b> BZK released ODS overviews for the '+
      'Tweede Kamer election of 29 October 2025, covering gifts from 1 January 2024 to 8 October 2025, plus a '+
      'supplementary set for the final three weeks. <b>\u20ac\u00a0'+pnum(L.total_to_election,2)+'</b> in qualifying gift records was disclosed for 2025 up to election day, against \u20ac\u00a0'+pnum(L.total_2024_full_year,2)+' in all of 2024. The register covers parties <i>and</i> the entities filed beside them, and it includes items flagged for return, so this is what was disclosed, not what any party kept.';
    document.getElementById('latest-note').textContent = L.note;
    document.getElementById('latest-src').innerHTML = srcTag(['tk2025','tk2025post']);
  })();

  /* ---------- money map ---------- */
  var pmap = {};
  function party(name){
    if(!pmap[name]) pmap[name] = {name:name, sub:null, gift:null};
    return pmap[name];
  }
  DATA.subsidy.parties.forEach(function(p){ party(p.name).sub = p.by_year; });
  DATA.gifts.parties.forEach(function(p){ party(p.name).gift = p.by_year; });

  var parties = Object.keys(pmap).map(function(k){
    var p = pmap[k];
    var subSum = sumNums(YS.map(function(y){ return getY(p.sub,y); }));
    var giftSum = sumNums(YS.map(function(y){ return getY(p.gift,y); }));
    var total = (subSum || 0) + (giftSum || 0);
    var share = (subSum != null && giftSum != null && total > 0) ? (giftSum / total) * 100 : null;
    return {name:p.name, sub:p.sub, gift:p.gift, subSum:subSum, giftSum:giftSum, total:total, share:share};
  }).sort(function(a,b){ return b.total - a.total; });

  var maxTotal = Math.max.apply(null, parties.map(function(p){ return p.total; }));
  var mapRows = parties.map(function(p){
    var w = maxTotal > 0 ? (p.total / maxTotal) * 100 : 0;
    var subW = p.total > 0 && p.subSum != null ? (p.subSum / p.total) * 100 : 0;
    var giftW = p.total > 0 && p.giftSum != null ? (p.giftSum / p.total) * 100 : 0;
    var tipText = [
      p.name + ' — 2022–2024',
      line('State subsidy', peur(p.subSum)),
      line('Private gifts', peur(p.giftSum)),
      line('Two-source subtotal', peur(p.total)),
      line('Gift share', p.share == null ? 'n/a' : pnum(p.share,1)+' % (computed)')
    ].join('\n');

    var mins = YS.map(function(y){
      var s = getY(p.sub,y), g = getY(p.gift,y);
      var t = (s || 0) + (g || 0);
      var scale = 0;
      YS.forEach(function(yy){
        var ss = getY(p.sub,yy), gg = getY(p.gift,yy);
        if(ss != null || gg != null) scale = Math.max(scale, (ss||0)+(gg||0));
      });
      var fw = scale > 0 ? (t / scale) * 100 : 0;
      var sw = t > 0 && s != null ? (s / t) * 100 : 0;
      var gw = t > 0 && g != null ? (g / t) * 100 : 0;
      var mTip = [
        p.name + ' — ' + y,
        line('State subsidy', peur(s)),
        line('Private gifts', peur(g)),
        line('Total', peur((s == null && g == null) ? null : t))
      ].join('\n');
      if(s == null && g == null){
        return '<td class="minicell"><span class="na" aria-label="'+esc(p.name+' '+y+': n/a')+'">n/a</span></td>';
      }
      var inner = '<span class="mf" style="width:'+fw.toFixed(1)+'%">' +
            (s != null ? '<i class="s" style="width:'+sw.toFixed(1)+'%"></i>' : '') +
            (g != null ? '<i class="g" style="width:'+gw.toFixed(1)+'%"></i>' : '') +
          '</span>';
      return '<td class="minicell">' +
        '<div class="mini" tabindex="0" data-tip="'+esc(mTip)+'"' +
        ' aria-label="'+esc(p.name+' '+y+': subsidy '+peur(s)+', gifts '+peur(g))+'">'+inner+'</div>' +
      '</td>';
    }).join('');

    return '<tr>' +
      '<td class="party">'+esc(p.name)+'</td>' +
      '<td class="n">'+eur(p.subSum)+'</td>' +
      '<td class="n">'+eur(p.giftSum)+'</td>' +
      '<td class="share'+(p.share != null && p.share >= 50 ? ' dom' : '')+'">'+pct(p.share)+'</td>' +
      '<td class="barcell"><div class="bigbar" tabindex="0" data-tip="'+esc(tipText)+'" aria-label="'+esc(p.name+' total '+peur(p.total))+'">' +
        '<span class="bfill" style="width:'+w.toFixed(2)+'%">' +
          (p.subSum ? '<i class="s" style="width:'+subW.toFixed(1)+'%"></i>' : '') +
          (p.giftSum ? '<i class="g" style="width:'+giftW.toFixed(1)+'%"></i>' : '') +
        '</span>' +
      '</div></td>' +
      mins +
      '<td class="n total">'+eur(p.total)+'</td>' +
    '</tr>';
  }).join('');

  document.getElementById('map-table').innerHTML =
    '<table><thead><tr>' +
      '<th>Party</th>' +
      '<th class="n">State subsidy<span class="unit">2022–24</span></th>' +
      '<th class="n">Private gifts<span class="unit">2022–24</span></th>' +
      '<th class="n" title="Gift totals include transfers from a party\'s own foundations and salary transfers from its own representatives; they are gross of internal movement and do not measure outside influence.">Gift share, gross<span class="unit">computed</span></th>' +
      '<th>Income, stacked</th>' +
      '<th class="n">2022</th><th class="n">2023</th><th class="n">2024</th>' +
      '<th class="n">Total<span class="unit">2022–24</span></th>' +
    '</tr></thead><tbody>'+mapRows+'</tbody></table>';

  document.getElementById('map-count').textContent = parties.length+' parties';
  document.getElementById('map-lede').innerHTML =
    'Income over 2022–2024 for every party that appears in either source. ' +
    'Gift share is <b>private gifts ÷ (private gifts + state subsidy)</b>, computed from the embedded JSON; ' +
    'missing years are excluded, never replaced by zero. ' +
    '<b>GroenLinks and PvdA are one party now:</b> they filed separately every year here, but campaigned on one ' +
    'list from 2023 and became PRO on 1 July 2026, so read those two rows together. Combined they are ' +
    '€ 20.529.188 over the window, more than VVD.';
  document.getElementById('map-src').innerHTML = srcTag(['subsidy','gifts']);

  /* ---------- cross party ---------- */
  var cross = DATA.gifts.cross_party.slice().sort(function(a,b){ return b.total - a.total; });
  var crossSum = cross.reduce(function(a,c){ return a + c.total; }, 0);
  document.getElementById('cross-lede').innerHTML =
    '<b>'+cross.length+' donor-year cases</b> in which the same donor gave to more than one <b>filing party</b> in the same year; ' +
    'GroenLinks and PvdA filed separately throughout this period and are counted as two filers here, not as PRO. ' +
    'Together these cases account for <b>'+eur(crossSum)+'</b>. Each case appears once, with the amount per party.';

  var crossRows = cross.map(function(c){
    var bp = Object.keys(c.by_party).map(function(k){ return [k, c.by_party[k]]; })
      .sort(function(a,b){ return b[1]-a[1]; });
    var chips = bp.map(function(x){
      return '<span class="pp"><span class="pn">'+esc(x[0])+'</span><span class="pv">'+eur(x[1])+'</span></span>';
    }).join('');
    var xb = bp.map(function(x){
      return '<i style="width:'+((x[1]/c.total)*100).toFixed(1)+'%"></i>';
    }).join('');
    var xbTip = [c.donor+' — '+c.jaar]
      .concat(bp.map(function(x){ return line(x[0], peur(x[1])); }))
      .join('\n');
    return '<tr>' +
      '<td>'+esc(c.donor)+'</td>' +
      '<td class="n">'+esc(c.jaar)+'</td>' +
      '<td>'+esc(c.parties.join(' · '))+'</td>' +
      '<td>'+chips+'<div class="xbar" data-tip="'+esc(xbTip)+'" aria-hidden="true">'+xb+'</div></td>' +
      '<td class="n total">'+eur(c.total)+'</td>' +
    '</tr>';
  }).join('');

  document.getElementById('cross-table').innerHTML =
    '<table><thead><tr>' +
      '<th>Donor (as published)</th><th class="n">Year</th><th>Parties</th>' +
      '<th>Amount per party</th><th class="n">Total</th>' +
    '</tr></thead><tbody>'+crossRows+'</tbody></table>';
  document.getElementById('cross-src').innerHTML = srcTag(['gifts']);

  /* ---------- donor typology ---------- */
  var TYPO = DATA.typology;
  var TORDER = ['individual', 'entity', 'bequest', 'party_vehicle'];
  var TNAME = {individual:'individuals', entity:'entities', bequest:'bequests', party_vehicle:'party vehicles'};
  var TSHORT = {individual:'individual', entity:'entity', bequest:'bequest', party_vehicle:'vehicle'};
  var TSEG = {individual:'ti', entity:'te', bequest:'tb', party_vehicle:'tv'};
  var TSW = {individual:'', entity:' ent', bequest:' beq', party_vehicle:' veh'};
  var tCounts = TYPO.counts, tMoney = TYPO.money;
  var typDonors = TORDER.reduce(function(a,k){ return a + (tCounts[k] || 0); }, 0);
  var typTotal = TORDER.reduce(function(a,k){ return a + (tMoney[k] || 0); }, 0);

  var typParts = TORDER.map(function(k){
    return '<b>'+NF.format(tCounts[k] || 0)+'</b> '+TNAME[k]+' ('+eur(tMoney[k] || 0)+')';
  });
  var typLast = typParts.pop();
  document.getElementById('typ-lede').innerHTML =
    '<b>'+NF.format(typDonors)+' donors</b> gave <b>'+eur(typTotal)+'</b> in 2022–2024, ' +
    'split into four classes by name and by the register’s own entity tags: ' +
    typParts.join(', ')+' and '+typLast+'.';

  document.getElementById('typ-legend').innerHTML =
    TORDER.map(function(k){
      return '<span class="key"><i class="sw'+TSW[k]+'"></i>'+TNAME[k]+'</span>';
    }).join('') +
    '<span>One bar per party, sorted by total gifts. Bar length is the party total on a shared scale; each segment is that party’s split by donor class.</span>';

  var typParties = Object.keys(TYPO.by_party).map(function(k){
    var p = TYPO.by_party[k];
    return {name:k, total:p.total, eshare:p.entity_share,
      vals:TORDER.map(function(c){ return p[c] || 0; })};
  }).sort(function(a,b){ return b.total - a.total; });
  var typMax = typParties.length ? typParties[0].total : 0;

  document.getElementById('typ-bars').innerHTML = typParties.map(function(p){
    var fillW = typMax > 0 ? (p.total / typMax) * 100 : 0;
    var segs = p.vals.map(function(amt,i){
      if(!amt || p.total <= 0) return '';
      var c = TORDER[i];
      var w = (amt / p.total) * 100;
      var segTip = [
        p.name + ' — ' + TSHORT[c],
        line('Amount', peur(amt)),
        line('Party share', pnum(w,1)+' %')
      ].join('\n');
      return '<i class="'+TSEG[c]+'" style="width:'+w.toFixed(2)+'%" tabindex="0"' +
        ' data-tip="'+esc(segTip)+'"' +
        ' aria-label="'+esc(p.name+' '+TSHORT[c]+': '+peur(amt)+', '+pnum(w,1)+'% of the party total')+'"></i>';
    }).join('');
    return '<div class="typrow">' +
      '<span class="typparty">'+esc(p.name)+'</span>' +
      '<div class="typtrack"><span class="typfill" style="width:'+fillW.toFixed(2)+'%">'+segs+'</span></div>' +
      '<span class="typtot">'+eur(p.total)+'</span>' +
    '</div>';
  }).join('');

  document.getElementById('typ-table').innerHTML =
    '<table><thead><tr>' +
      '<th>Party</th>' +
      '<th class="n">Total<span class="unit">€ · 2022–24</span></th>' +
      '<th class="n">Individual<span class="unit">€</span></th>' +
      '<th class="n">Entity<span class="unit">€</span></th>' +
      '<th class="n">Bequest<span class="unit">€</span></th>' +
      '<th class="n">Vehicle<span class="unit">€</span></th>' +
      '<th class="n">Entity share<span class="unit">computed</span></th>' +
    '</tr></thead><tbody>' +
    typParties.map(function(p){
      var cells = p.vals.map(function(amt){
        return '<td class="n">'+(amt ? eur(amt) : '<span class="muted">'+eur(0)+'</span>')+'</td>';
      }).join('');
      return '<tr>' +
        '<td class="party">'+esc(p.name)+'</td>' +
        '<td class="n total">'+eur(p.total)+'</td>' +
        cells +
        '<td class="share">'+pnum(p.eshare,1)+'%</td>' +
      '</tr>';
    }).join('') +
    '</tbody><tfoot><tr>' +
      '<td class="party">All parties</td>' +
      '<td class="n total">'+eur(typTotal)+'</td>' +
      TORDER.map(function(k){ return '<td class="n">'+eur(tMoney[k] || 0)+'</td>'; }).join('') +
      '<td></td>' +
    '</tr></tfoot></table>';

  document.getElementById('typ-count').textContent =
    'typology.by_party · '+typParties.length+' parties';
  document.getElementById('typ-note').innerHTML =
    '<b>On the classes.</b> '+esc(TYPO.warning)+' ' +
    'An entity share measures the kind of donor, not the donor’s influence: for SP, GL and PvdA most of the ' +
    '“individual” money is their own elected representatives transferring their allowance to the party under a party rule.';
  document.getElementById('typ-src').innerHTML = srcTag(['gifts']);

  /* ---------- gift entities ---------- */
  var emap = {}, emapKeys = [];
  DATA.gifts.donors.forEach(function(d){
    d.edges.forEach(function(e){
      if(!e.entity) return;
      if(!emap[e.entity]){ emap[e.entity] = {name:e.entity, total:0, n:0, parties:{}, years:{}}; emapKeys.push(e.entity); }
      var x = emap[e.entity];
      x.total += (e.bedrag || 0);
      x.n += 1;
      x.parties[e.partij] = true;
      x.years[e.jaar] = true;
    });
  });
  var ents = emapKeys.map(function(k){ return emap[k]; })
    .sort(function(a,b){ return b.total - a.total; });
  var maxEnt = ents.length ? Math.max.apply(null, ents.map(function(e){ return e.total; })) : 0;

  document.getElementById('ent-count').textContent = ents.length+' distinct entity names';
  document.getElementById('ent-table').innerHTML =
    '<table><thead><tr>' +
      '<th>Entity (as published)</th><th>Party on the edge</th><th>Relative total</th>' +
      '<th class="n">Gifts received</th><th class="n">Gift edges</th>' +
    '</tr></thead><tbody>' +
    ents.map(function(e){
      var partyList = Object.keys(e.parties).join(' / ');
      var eTip = [
        e.name,
        line('Party on edge', partyList),
        line('Gifts received', peur(e.total)),
        line('Gift edges', String(e.n))
      ].join('\n');
      return '<tr>' +
        '<td>'+esc(e.name)+'</td>' +
        '<td>'+esc(partyList)+'</td>' +
        '<td><div class="bigbar" style="height:9px" tabindex="0" data-tip="'+esc(eTip)+'" aria-label="'+esc(e.name+': '+peur(e.total))+'"><i class="g" style="width:'+((e.total/maxEnt)*100).toFixed(1)+'%"></i></div></td>' +
        '<td class="n">'+eur(e.total)+'</td>' +
        '<td class="n">'+n(e.n)+'</td>' +
      '</tr>';
    }).join('') +
    '</tbody></table>';
  document.getElementById('ent-src').innerHTML = srcTag(['gifts'], 'Entity totals derived from gifts.donors[].edges;');

  /* ---------- NFRP ---------- */
  var nmap = {}, nkeys = [];
  DATA.nfrp.forEach(function(r){
    if(!nmap[r.entity]){ nmap[r.entity] = {name:r.entity, kvk:r.kvk, years:{}, total:0}; nkeys.push(r.entity); }
    var x = nmap[r.entity];
    if(!x.kvk && r.kvk) x.kvk = r.kvk;
    x.years[r.jaar] = (x.years[r.jaar] || 0) + r.bedrag_k;
    x.total += r.bedrag_k;
  });
  var nfrpEntities = nkeys.map(function(k){ return nmap[k]; })
    .sort(function(a,b){ return b.total - a.total; });
  var nfrpYears = Array.from(new Set(DATA.nfrp.map(function(r){ return r.jaar; }))).sort(function(a,b){ return a-b; });
  var nfrpYearTotals = {};
  nfrpYears.forEach(function(y){
    nfrpYearTotals[y] = DATA.nfrp.filter(function(r){ return r.jaar === y; })
      .reduce(function(a,r){ return a + r.bedrag_k; }, 0);
  });
  var nfrpGrand = DATA.nfrp.reduce(function(a,r){ return a + r.bedrag_k; }, 0);

  var anon = (DATA.nfrp_anon || []);
  if(anon.length){
    var anonTotal = anon.reduce(function(a,r){ return a + r.bedrag_k; }, 0);
    var bits = anon.map(function(r){ return r.jaar+': '+pnum(r.bedrag_k); });
    document.getElementById('nfrp-anon').innerHTML =
      '<b>Part of this is anonymised and is not in the table below.</b> Anonymised NFRP rows total '+
      '<span class="nw">\u20ac\u00a0'+pnum(anonTotal,0)+'k</span> ('+esc(bits.join(', '))+'), so the named rows '+
      'are a share of the scheme, not all of it.';
  }
  // 24 records in DATA.nfrp are entity-YEAR aggregates, not source rows. An audit found the badge
  // reporting them as "register rows", which understated the source by half and hid the spelling
  // variants the join had to absorb.
  (function(){
    var srcRows = DATA.nfrp.reduce(function(a,r){ return a + (r.rows || 0); }, 0);
    var spell = {};
    DATA.nfrp.forEach(function(r){ (r.variants || []).forEach(function(v){ spell[v] = 1; }); });
    document.getElementById('nfrp-count').textContent =
      nfrpEntities.length + ' entities · ' + Object.keys(spell).length + ' spellings · ' +
      srcRows + ' source rows in ' + DATA.nfrp.length + ' entity-years';
  })();
  document.getElementById('nfrp-table').innerHTML =
    '<table><thead><tr>' +
      '<th>Entity (as published)</th><th>KVK</th>' +
      nfrpYears.map(function(y){ return '<th class="n">'+y+'<span class="unit">€k</span></th>'; }).join('') +
      '<th class="n">Total<span class="unit">€k</span></th>' +
    '</tr></thead><tbody>' +
    nfrpEntities.map(function(e){
      return '<tr>' +
        '<td>'+esc(e.name)+'</td>' +
        '<td class="n">'+(e.kvk == null ? NA : esc(e.kvk))+'</td>' +
        nfrpYears.map(function(y){ return '<td class="n">'+(own(e.years,y) ? n(e.years[y]) : NA)+'</td>'; }).join('') +
        '<td class="n total">'+n(e.total)+'</td>' +
      '</tr>';
    }).join('') +
    '</tbody><tfoot><tr>' +
      '<td class="party">All entities</td><td></td>' +
      nfrpYears.map(function(y){ return '<td class="n">'+n(nfrpYearTotals[y])+'</td>'; }).join('') +
      '<td class="n total">'+n(nfrpGrand)+'</td>' +
    '</tr></tfoot></table>';
  document.getElementById('nfrp-src').innerHTML = srcTag(['nfrp']);

  /* ---------- what the entities do ---------- */
  (function(){
    var F = DATA.neven_functie || [];
    if(!F.length) return;
    function rows(){
      return F.map(function(e){
        return '<tr>'+
          '<td class="party">'+esc(e.entiteit)+'</td>'+
          '<td class="muted">'+esc(e.partij)+'</td>'+
          '<td>'+esc(e.functie)+'</td>'+
          '<td class="muted">'+esc(e.soort||'')+'</td>'+
          '<td>'+(e.certainty==='sourced' && e.bron_url
                 ? '<a href="'+esc(e.bron_url)+'" rel="noopener">source</a>'
                 : '<span class="na">from the name</span>')+'</td>'+
        '</tr>';
      }).join('');
    }
    document.getElementById('functie-table').innerHTML =
      '<table><thead><tr><th>Entity</th><th>Filed by</th><th>What it does</th><th>Type</th><th>Basis</th></tr></thead>'+
      '<tbody>'+rows()+'</tbody></table>';
    document.getElementById('fn-count').textContent =
      F.filter(function(e){ return e.certainty==='sourced'; }).length+' of '+F.length+' sourced';
  })();

  /* ---------- budget ---------- */
  var bud = DATA.budget.slice().sort(function(a,b){ return a.jaar - b.jaar; });
  var maxB = Math.max.apply(null, bud.reduce(function(a,r){
    a.push(r.ceiling_k);
    if(r.realised_k != null) a.push(r.realised_k);
    return a;
  }, []));
  var step = 10000;
  var gridVals = [];
  for(var g = 0; g <= maxB; g += step) gridVals.push(g);

  var cols = bud.map(function(r){
    var plotH = 190;
    var realH = r.realised_k == null ? 0 : (r.realised_k / maxB) * 100;
    // No cap. 2020's named figure (23.777k) is slightly larger than its realised one (23.770k), and clipping the
    // bar at 100% hid that; a chart that silently truncates its own observation is the defect, not the overshoot.
    var namedH = (r.realised_k && r.named_k != null) ? (r.named_k / r.realised_k) * 100 : 0;
    var over = (r.realised_k && r.named_k != null && r.named_k > r.realised_k);
    var ceilB = (r.ceiling_k / maxB) * 100;
    var mark = r.jaar === 2024 ? ' mark' : '';
    var tipText = [
      r.jaar + ' — all amounts in € thousand',
      line('Ceiling', r.ceiling_k == null ? 'n/a' : pnum(r.ceiling_k)),
      line('Realised', r.realised_k == null ? 'n/a' : pnum(r.realised_k)),
      line('Named part', r.named_k == null ? 'n/a' : pnum(r.named_k)),
      line('Anonymous part', r.anon_k == null ? 'n/a' : pnum(r.anon_k)),
      line('Disclosure', r.r4)
    ].concat(over ? ['Named exceeds realised by ' + pnum(r.named_k - r.realised_k) +
                     ' - shown, not capped; the difference is consistent with rounding between two publications'] : []).join('\n');
    return '<div class="bcol'+mark+'">' +
      '<div class="ceil" style="bottom:'+ceilB.toFixed(2)+'%"></div>' +
      (r.realised_k == null
        ? '<div class="rbar none" tabindex="0" data-tip="'+esc(tipText)+'"></div>'
        : '<div class="rbar" style="height:'+realH.toFixed(2)+'%" tabindex="0" data-tip="'+esc(tipText)+'" aria-label="'+esc(r.jaar+' ceiling '+pnum(r.ceiling_k)+' realised '+pnum(r.realised_k))+'">' +
            '<div class="named" style="height:'+namedH.toFixed(2)+'%"></div>' +
          '</div>') +
      '<div class="ylab">'+r.jaar+'</div>' +
    '</div>';
  }).join('');

  document.getElementById('budget-chart').innerHTML =
    '<div class="chartgrid">' +
      '<div class="yaxis">'+gridVals.map(function(v){
        return '<span style="bottom:'+((v/maxB)*100).toFixed(2)+'%">'+(v===0?'0':NF.format(v))+'</span>';
      }).join('')+'</div>' +
      '<div class="plotarea">' + gridVals.map(function(v){
        return '<div class="gl'+ (v===0?' zero':'') +'" style="bottom:'+((v/maxB)*100).toFixed(2)+'%"></div>';
      }).join('') +
      '<div class="cols">'+cols+'</div></div>' +
    '</div>';

  document.getElementById('budget-table').innerHTML =
    '<table><thead><tr>' +
      '<th>Year</th><th class="n">Ceiling<span class="unit">€k</span></th><th class="n">Realised<span class="unit">€k</span></th>' +
      '<th class="n">Named<span class="unit">€k</span></th><th class="n">Anonymous<span class="unit">€k</span></th>' +
      '<th class="n">Δ realised − ceiling<span class="unit">€k</span></th><th>r4 status</th>' +
    '</tr></thead><tbody>' +
    bud.map(function(r){
      var delta = r.realised_k == null ? null : r.realised_k - r.ceiling_k;
      var namedCell = (r.named_k === 0 && r.r4 === 'aggregate-only')
        ? '<span class="na" title="No named recipient rows published in this year; absent rather than measured zero">absent</span>'
        : n(r.named_k);
      var anonCell = (r.anon_k === 0 && (r.jaar === 2020 || r.jaar === 2024))
        ? '<span class="na" title="No anonymised recipient rows published in this year; absent rather than measured zero">absent</span>'
        : n(r.anon_k);
      return '<tr'+(r.jaar === 2024 ? ' class="hot"' : '')+'>' +
        '<td class="party">'+r.jaar+'</td>' +
        '<td class="n">'+n(r.ceiling_k)+'</td>' +
        '<td class="n">'+n(r.realised_k)+'</td>' +
        '<td class="n">'+namedCell+'</td>' +
        '<td class="n">'+anonCell+'</td>' +
        '<td class="delta'+(delta != null && delta > 0 ? ' pos' : '')+'">'+(delta == null ? NA : (delta > 0 ? '+' : '')+n(delta))+'</td>' +
        '<td class="r4">'+esc(r.r4)+'</td>' +
      '</tr>';
    }).join('') +
    '</tbody></table>';
  document.getElementById('budget-src').innerHTML = srcTag(['budget']);

  /* ---------- notes ---------- */
  document.getElementById('rules').innerHTML = DATA.meta.rules.map(function(r){
    return '<li>'+esc(r)+'</li>';
  }).join('');

  var caveats = [
    'The ANNUAL dashboard series covers gifts for 2022–2024 only. 2025 is published elsewhere and is shown in section 01 (2025 Election), from the separate BZK election workbooks. 2026 does not exist yet: annual reports are due 1 July 2027.',
    'Donor names are published as written and are not merged, so variants of one name appear separately.',
    'The state subsidy to a party’s neveninstellingen is not split out in any structured source.',
    'A null value is rendered “n/a” and is never substituted with 0. A true 0 in the source is shown as € 0.',
    'Gift share is computed from the embedded JSON as gifts ÷ (gifts + subsidy) over 2022–2024; it is labelled as a share, not a published figure.'
  ];
  document.getElementById('caveats').innerHTML = caveats.map(function(c){
    return '<li>'+esc(c)+'</li>';
  }).join('');

  document.getElementById('fine').textContent =
    'Readings: subsidy and gift amounts are euros; budget and NFRP amounts are € thousand. ' +
    'Party totals exclude years a source does not publish for that party. ' +
    'The gift-entity table counts gift edges, not unique donors; no entity name is merged with another.';

  // Two dates, because the payload and the snapshot it cites were not built in the same week, and one date on the
  // page implied they were. `donors` was also a count of normalised labels, not of people or entities.
  var _snap = (DATA.subsidy && DATA.subsidy.snapshot || '').replace(/\D/g, '').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
  document.getElementById('foot-meta').textContent =
    'party payload '+DATA.meta.generated_at + (_snap ? ' · subsidy snapshot '+_snap : '') +
    ' · '+DATA.meta.sources.length+' sources · '+NF.format(DATA.gifts.donors.length)+' donor labels · no network requests';
})();

/* ------------------------------------------------------------------------------------------
   The state side and rung 6.

   A second payload (#state-data, built by scripts/build_state_payload.py) because its lifecycle differs from the
   party side: separate builders, separate rebuilds. Every figure here is rendered from that payload, so no
   number is typed into the page and a correction upstream moves the page with it.

   Nothing in this block may throw on missing data: a section that cannot render is left empty and says so,
   because the failure that shipped once before was a page that died on its first row.
   ------------------------------------------------------------------------------------------ */
(function(){
  'use strict';

  var el = document.getElementById('state-data');
  if (!el) return;

  var S;
  try { S = JSON.parse(el.textContent); } catch (e) { return; }

  var NF = new Intl.NumberFormat('en-GB');

  function esc(x){
    return String(x == null ? '' : x).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  // Money is printed at the scale that keeps the mantissa readable: k, m, bn, tn. The store holds EUR thousand, so a
  // naive render turned 3.480.871.547 into a nine-digit number under a "EUR thousand" header and left the reader to
  // divide by a thousand. The exact euro figure is still there, in the tooltip, because a scaled number must not be
  // the only version of a figure that exists.
  // Three significant figures, always. A reader cannot tell 401 from 401.3, and a table that mixes 401 with 48.6 and
  // 0,97 invites the eye to compare digits of unequal meaning. The exact euro amount stays in the tooltip.
  function sig(x, sf){
    sf = sf || 3;
    var a = Math.abs(x);
    if (a === 0) return '0';
    var d = Math.max(0, sf - 1 - Math.floor(Math.log(a) / Math.LN10));
    return new Intl.NumberFormat('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}).format(x);
  }
  function money(v, opts){
    if (v == null) return '<span class="na">not published</span>';
    var eur = v * 1000, a = Math.abs(eur), s, unit, d;
    if (a >= 1e12)      { s = eur / 1e12; unit = '\u00a0tn'; }
    else if (a >= 1e9)  { s = eur / 1e9;  unit = '\u00a0bn'; }
    else if (a >= 1e6)  { s = eur / 1e6;  unit = '\u00a0m'; }
    else if (a >= 1e3)  { s = eur / 1e3;  unit = '\u00a0k'; }
    else                { s = eur;        unit = ''; }
    var exact = new Intl.NumberFormat('en-GB').format(eur);
    return '<span class="nw" title="\u20ac ' + exact + '">\u20ac\u00a0' + sig(s, (opts && opts.sf) || 3) + unit + '</span>';
  }
  var k = money;   // the state tables were written against k(); the scale is now chosen, not assumed
  // `mln` printed a bare number under a million-euro assumption; it now uses the same scale rule as every other
  // money cell, so a class total of 178 million reads bn/m and not 178,462.
  function mln(v){ return money(v); }
  function share(v){
    if (v == null) return '<span class="na">not measured</span>';
    // 0,97% rendered as "1%" beside 48,6% is a claim of one significant figure next to a claim of three, and it hides
    // that the bucket is a rounding sliver rather than a category.
    var p = v * 100;
    return '<span class="nw">' + sig(p, Math.abs(p) < 1 ? 2 : 3) + '%</span>';
  }
  function table(head, rows){
    var h = '<table><thead><tr>' + head.map(function(c){ return '<th>'+c+'</th>'; }).join('') + '</tr></thead><tbody>';
    h += rows.map(function(r){
      return '<tr>' + r.map(function(c,i){ return '<t'+(i===0?'h':'d')+'>'+c+'</t'+(i===0?'h':'d')+'>'; }).join('') + '</tr>';
    }).join('');
    return h + '</tbody></table>';
  }
  function put(id, html){
    var node = document.getElementById(id);
    if (node) node.innerHTML = html;
  }

  /* ---- a: spending, not the chapter total ---- */
  var sp = S.spend || {};
  var yEl = document.getElementById('st-year');
  if (yEl) yEl.textContent = S.year ? String(S.year) : '';
  put('st-spend-table', table(['Line', '€'], [
    ['Expenditure axis (vuo = U)', k(sp.expenditure_axis_k)],
    ['less financial transactions', k(sp.financial_k)],
    ['less inter-chapter transfers', k(sp.interchapter_k)],
    ['<b>programme spending</b>', '<b>'+k(sp.programme_k)+'</b>'],
    ['of which personnel instrument', k(sp.personnel_k)]
  ]));
  put('st-spend-src', 'Rijksfinancien open data (CC-0) · jaarverslag ' + (S.year || '') +
      ' · the personnel instrument measures which ministries use the label, not the state wage bill.');

  /* ---- b: largest chapters on programme spending ---- */
  var ranked = (sp.ranked_chapters || []);
  put('st-chapter-table', ranked.length ? table(['Chapter', 'Programme spending'],
    ranked.map(function(c){ return [esc(c.chapter)+' · '+esc(c.name), k(c.spending_k)]; }))
    : '<p class="panelnote">No chapter rows available.</p>');

  /* ---- c: where the registers join ---- */
  var j = S.join || {};
  var jEl = document.getElementById('st-joinable');
  if (jEl) jEl.textContent = j.joinable_share == null ? '' : share(j.joinable_share) + ' by vocabulary';
  put('st-join-basis', j.basis ? 'Basis: ' + esc(j.basis) + '.' : '');
  put('st-join-table', table(['Instrument label', 'Expenditure', 'Share'], [
    ['carries a type the recipient register also prints', k(j.joinable_k), share(j.joinable_share)],
    ['policy instrument name the register never prints', k(j.other_policy_k), share(j.other_policy_share)],
    ['blank, or the literal "0"', k(j.blank_or_zero_k), share(j.blank_or_zero_share)],
    ['<b>total realised expenditure</b>', '<b>'+k(j.total_k)+'</b>', '']
  ]) + table(['How much of expenditure can be compared', 'Expenditure', 'Share'], [
    // Three different questions. The widest is a vocabulary test and belongs in a table, not in a headline.
    ['a label appears on both sides, any year, any chapter', k((j.screens||{}).vocabulary_k), share((j.screens||{}).vocabulary_share)],
    ['the year, chapter and instrument type coincide', k((j.screens||{}).same_key_k), share((j.screens||{}).same_key_share)],
    ['the same, without the two outside-appropriation types', k((j.screens||{}).same_key_excluding_outside_k), share((j.screens||{}).same_key_excluding_outside_share)]
  ]) + table(['Overshoot class', 'Groups', 'Excess'], [
    ['financed outside the appropriation', String((j.classes||{})['outside-appropriation'] ? j.classes['outside-appropriation'].groups : ''), mln(((j.classes||{})['outside-appropriation']||{}).overshoot_k)],
    ['chapter-transfer structure', String((j.classes||{})['transfer-structure'] ? j.classes['transfer-structure'].groups : ''), mln(((j.classes||{})['transfer-structure']||{}).overshoot_k)],
    ['unexplained', String((j.classes||{}).unexplained ? j.classes.unexplained.groups : ''), mln(((j.classes||{}).unexplained||{}).overshoot_k)]
  ]));
  if (j.total_k) {
    var jp1 = (100 * (j.joinable_k || 0) / j.total_k);
    var jp2 = (100 * (j.other_policy_k || 0) / j.total_k);
    var jp3 = (100 * (j.blank_or_zero_k || 0) / j.total_k);
    put('st-join-visual',
      '<div style="font-family:var(--sans);font-size:11px;font-weight:600;color:var(--ink)">Realised expenditure (2016–2025) by instrument-label vocabulary</div>' +
      '<div class="propbar" role="img" aria-label="48.6% shared vocabulary, 50.4% policy labels, 0.97% blank or zero">' +
        '<div style="width:'+jp1.toFixed(2)+'%;background:var(--accent)" title="Shared vocabulary: '+sig(jp1,3)+'%">'+sig(jp1,3)+'% shared</div>' +
        '<div style="width:'+jp2.toFixed(2)+'%;background:var(--sub)" title="Policy labels only: '+sig(jp2,3)+'%">'+sig(jp2,3)+'% policy labels</div>' +
        '<div style="width:'+Math.max(1.2, jp3).toFixed(2)+'%;background:var(--und);color:var(--ink)" title="Blank or 0: '+sig(jp3,2)+'%"></div>' +
      '</div>' +
      '<div class="propbar-leg">' +
        '<span class="key"><i class="sw gift"></i>Shared vocabulary ('+sig(jp1,3)+'%)</span>' +
        '<span class="key"><i class="sw"></i>Policy instrument names ('+sig(jp2,3)+'%)</span>' +
        '<span class="key"><i class="sw und"></i>Blank or literal "0" ('+sig(jp3,2)+'%)</span>' +
      '</div>');
  }
  put('st-join-src', 'Join at chapter × instrument type. ' +
      (j.rbv_blank_rows != null ? NF.format(j.rbv_blank_rows) + ' of ' + NF.format(j.rbv_rows) +
       ' expenditure rows carry an empty rbv_model, so no field in either register bridges the two vocabularies.' : ''));

  /* ---- d: the money the appropriation never carried ---- */
  var o = S.outside || {};
  var oEl = document.getElementById('st-outside');
  if (oEl) oEl.textContent = o.overshoot_k == null ? 'not measured'
    : '\u20ac\u00a0' + sig(o.overshoot_k / 1e6, 3) + '\u00a0bn over';
  var rows = (o.rows || []).map(function(r){
    // The artifact decides whether a factor exists; the page only formats it. Computing it here once produced a
    // division the register cannot support (zero baseline), and 'n/a' with no explanation reads as a rendering gap.
    var factor = (r.factor != null) ? '×' + new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}).format(r.factor)
                                   : '<span class="na">undefined: no baseline</span>';
    return [String(r.jaar), 'ch '+esc(r.chapter)+' · '+esc(r.instrument), k(r.budget_k), k(r.register_k), factor];
  });
  // Two money columns with no unit, and a table that is six rows out of eighteen. Both were unlabelled.
  put('st-outside-table', rows.length ? table(['Year', 'Chapter and instrument',
      'Appropriation<span class="unit">realised JV</span>',
      'In the register<span class="unit">as paid</span>', 'Factor'], rows)
    : '<p class="panelnote">No rows available.</p>');
  put('st-outside-src', (o.note || '') +
      (rows.length ? ' All ' + rows.length + ' groups in this class are listed.' : '') +
      (o.zero_baseline_groups ? ' Across all ' + NF.format(o.groups_total || 0) + ' compared groups, ' +
        NF.format(o.zero_baseline_groups) + ' have a zero or negative appropriation baseline, so their factor is ' +
        'undefined rather than infinite: the register records a payment against a line that carries nothing.' : ''));

  /* ---- rung 6 ---- */
  var rk = S.rekenkamer || {};
  var v25 = rk.verdicts_2025 || null;
  if (v25 && v25.reports && v25.reports.length) {
    var totSer = 0, totImp = 0, totRes = 0;
    v25.reports.forEach(function(r){
      totSer += (r.serious_imperfections || 0);
      totImp += (r.imperfections_count || 0);
      totRes += (r.resolved_in_2025 || 0);
    });
    put('rk-v25-count', v25.reports.length + ' reports · ' + v25.chapters_covered + ' chapters · ' +
        totSer + ' serious · ' + totImp + ' imperfections · ' + totRes + ' resolved');
    put('rk-v25-note',
      'Parsed directly from the official structured HTML summary pages of the <b>Resultaten verantwoordingsonderzoek 2025</b> ' +
      '(published 20 May 2026 on rekenkamer.nl). Symbols on rekenkamer.nl: <b>ernstige onvolkomenheid</b> (serious imperfection), ' +
      '<b>onvolkomenheid</b> (imperfection), and <b>opgelost</b> (resolved in 2025). This covers only the 20 official 2025 ministry audit summaries; ' +
      'the broader 2,677-document corpus below remains titles-only.');
    var vRows = v25.reports.map(function(r){
      var chLbl = (r.chapters || []).join(', ');
      var titleShort = String(r.title || '').replace(/^Resultaten verantwoordingsonderzoek 2025\s*/i, '');
      var badges = [];
      if (r.serious_imperfections > 0) badges.push('<span class="vbadge serious">' + r.serious_imperfections + ' serious</span>');
      if (r.imperfections_count > 0) badges.push('<span class="vbadge warn">' + r.imperfections_count + ' imperf.</span>');
      if (r.serious_imperfections === 0 && r.imperfections_count === 0) badges.push('<span class="vbadge ok">0 open</span>');
      if (r.resolved_in_2025 > 0) badges.push('<span class="vbadge res">' + r.resolved_in_2025 + ' resolved</span>');
      var links = '<a href="' + esc(r.page_url) + '" target="_blank" rel="noopener">HTML</a>' +
                  (r.pdf_url ? ' · <a href="' + esc(r.pdf_url) + '" target="_blank" rel="noopener">PDF</a>' : '');
      return [
        '<span class="nw"><b>' + esc(chLbl || '—') + '</b></span>',
        esc(titleShort),
        badges.join(' '),
        links
      ];
    });
    put('rk-verdicts-table', table(['Chapter(s)', 'Ministry / Report (2025 VO)', '2025 Verdict (Onvolkomenheden)', 'Source'], vRows));
  }
  var kinds = rk.by_kind || {};
  var attk = rk.attachments_by_kind || {};
  var kindRows = Object.keys(kinds).sort(function(a,b){ return kinds[b]-kinds[a]; })
    .map(function(x){ return [esc(x), NF.format(kinds[x]),
                              attk[x] == null ? '' : NF.format(attk[x])]; });
  // Attachments, not publications: one publication naming two ministries is two attachments. No column says
  // "findings", because the form the publisher gives a document cannot establish that it finds anything.
  put('rk-kinds-table', table(['Publication form', 'Publications', 'Chapter attachments'], kindRows.concat([
    ['<b>total</b>', '<b>'+NF.format(rk.pages)+'</b>',
     '<b>'+(rk.attached_attachments == null ? '' : NF.format(rk.attached_attachments))+'</b>'],
    ['publications carrying at least one attachment',
     rk.attached_pages == null ? '' : NF.format(rk.attached_pages), ''],
    ['body text read', '<span class="na">not measured</span>', '<span class="na">not measured</span>']
  ])));
  // The 574 is not a findings count: it is attachments on three publisher forms. Name the parts.
  var sel = rk.attachments_by_selected_form || {};
  var selKeys = Object.keys(sel);
  var selSum = selKeys.reduce(function(s,k){ return s + sel[k]; }, 0);
  put('rk-selected', selKeys.length
    ? '<span class="nw"><b>' + NF.format(selSum) + '</b></span> attachments sit on the three forms that typically carry ' +
      'a review \u2014 ' + selKeys.map(function(k){ return esc(k) + ' ' + NF.format(sel[k]); }).join(', ') +
      ' \u2014 counted because of the form the publisher gave each document, not because a finding was found on a line.'
    : '');
  put('rk-src', (rk.pages != null ? NF.format(rk.pages) + ' of ' + NF.format(rk.pages_in_scope) + ' in-scope publications' : '') +
      ' enumerated from the Rekenkamer sitemap index · no PDF read, so the body-match count is unmeasured, not zero.');

  var byCh = rk.by_chapter || {};
  var chKeys = Object.keys(byCh).slice(0, 10);
  // "Findings attached" was a label the paragraph beside it explicitly disclaims: a title rule sees the word
  // "verantwoordingsonderzoek", not a finding about article 3. The column counts attachments whose title names a
  // ministry, and it now says so.
  put('rk-chapter-table', chKeys.length ? table(['Chapter', 'Title-vocabulary attachments'],
    chKeys.map(function(c){ return ['ch '+esc(c), NF.format(byCh[c])]; })) : '');
  /* ---- sources and footer for the state page ---- */
  // The party block filled the masthead strip and footer on the one-page site. This page has its own ids so neither
  // block depends on the other page's markup.
  var stripEl = document.getElementById('st-srcstrip');
  if (stripEl) {
    // The party page's strip is a four-column grid of .srccard cells; an anchor child became a grid cell with the
    // card's own rules cutting through the label, so the state strip renders the same card structure.
    stripEl.innerHTML = (S.sources || []).map(function(x){
      return '<div class="srccard">' +
        '<div class="sid">' + esc(x.id || '') + '</div>' +
        '<div class="slabel"><a href="' + esc(x.url) + '" rel="noopener">' + esc(x.label) + '</a></div>' +
        '<div class="slic">' + esc(x.licence) + '</div>' +
      '</div>';
    }).join('');
  }
  var footEl = document.getElementById('st-foot-meta');
  if (footEl) {
    footEl.textContent = 'state side · ' + (S.sources || []).length + ' sources · ' +
      (S.generated_at || '') + ' · realised fase only · no network requests';
  }

})();


/* ------------------------------------------------------------------------------------------
   Provenance. Was section 11 inside the state block, which meant the party page could only show it while carrying
   the entire state payload. It now reads its own small payload (#prov-data, built by build_provenance.py) so both
   pages can carry it without either page embedding the other's data.
   ------------------------------------------------------------------------------------------ */
(function(){
  'use strict';

  var pel = document.getElementById('prov-data');
  if (!pel) return;
  var P;
  try { P = JSON.parse(pel.textContent); } catch (e) { return; }

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function table(head, rows){
    var h = '<table><thead><tr>' + head.map(function(c){ return '<th>'+c+'</th>'; }).join('') + '</tr></thead><tbody>';
    h += rows.map(function(r){
      return '<tr>' + r.map(function(c,i){ return '<t'+(i===0?'h':'d')+'>'+c+'</t'+(i===0?'h':'d')+'>'; }).join('') + '</tr>';
    }).join('');
    return h + '</tbody></table>';
  }
  function put(id, html){
    var node = document.getElementById(id);
    if (node) node.innerHTML = html;
  }

  /* provenance: the route back to the documents */
  // The route back to the documents. Built from docs/INDEX.md and out/ by scripts/build_provenance.py, so this list
  // cannot drift from the repository the way a typed index would.
  var prov = P;
  if(prov){
    document.getElementById('prov-repo').innerHTML =
      'Repository: <a href="'+esc(prov.repo)+'" rel="noopener"><b>'+esc(prov.repo.replace(/^https?:\/\//,''))+'</b></a>'+
      ' \u00b7 the code, the findings and every artifact below. '+
      'This page is generated from the same commit; what you are reading and what you can check are the same build.';
    // The filename is a path, not a title: it carries the number, the kind and the slug the reader does not need
    // twice. The link keeps the ref and the slug, shortened, and the claim gets the rest of the width and wraps.
    function provList(rows, firstCol){
      if(!rows || !rows.length) return '<p class="fine">None published.</p>';
      return table([firstCol, 'What it establishes'],
        rows.map(function(r){
          var slug = r.file.replace(/\.md$/,'').replace(/^(FINDING|PROBE)-\d+-/, '');
          return ['<a href="'+esc(r.url)+'" rel="noopener" title="'+esc(r.file)+'"><b>'+esc(r.ref)+'</b> '+esc(slug)+'</a>',
                  esc(r.claim)];
        }));
    }
    put('prov-find-table', provList(prov.findings, 'Finding'));
    put('prov-probe-table', provList(prov.probes, 'Probe'));
    document.getElementById('prov-count').textContent =
      prov.findings.length+' findings \u00b7 '+prov.probes.length+' probes';
    var arts = prov.artifacts || [];
    // Sizes below a kilobyte rounded to "0 kB", which reads as an empty file. The extension is already in the name,
    // so a separate format column repeated what the reader could see.
    function sizeLabel(b){
      if(b < 1024) return b+' B';
      if(b < 1048576) return Math.max(1, Math.round(b/1024))+' kB';
      return (b/1048576).toFixed(1)+' MB';
    }
    put('prov-art-table', arts.length ? table(['Artifact', 'Size'], arts.map(function(f){
      return ['<a href="'+esc(f.url)+'" rel="noopener">'+esc(f.name)+'</a>', sizeLabel(f.bytes)];
    })) : '');
    document.getElementById('prov-art-count').textContent = arts.length+' files';
  }

})();


/* ------------------------------------------------------------------------------------------
   Interactive click-through navigation, shared tooltips, SVG bubble explorer, dossiers,
   and side-by-side comparison for both Parties (index.html) and The Rijk (state.html).
   Zero external dependencies; works offline from file:// and passes Node render checks.
   ------------------------------------------------------------------------------------------ */
(function(){
  'use strict';

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  var NF = new Intl.NumberFormat('en-GB');
  function sig(x, sf){
    sf = sf || 3;
    var a = Math.abs(x);
    if (a === 0) return '0';
    var d = Math.max(0, sf - 1 - Math.floor(Math.log(a) / Math.LN10));
    return new Intl.NumberFormat('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}).format(x);
  }
  function fmtEurCompact(eur){
    if (eur == null) return 'n/a';
    var a = Math.abs(eur);
    if (a >= 1e12) return '€\u00a0' + sig(eur / 1e12, 3) + '\u00a0tn';
    if (a >= 1e9)  return '€\u00a0' + sig(eur / 1e9, 3) + '\u00a0bn';
    if (a >= 1e6)  return '€\u00a0' + sig(eur / 1e6, 3) + '\u00a0m';
    if (a >= 1e3)  return '€\u00a0' + sig(eur / 1e3, 3) + '\u00a0k';
    return '€\u00a0' + NF.format(Math.round(eur));
  }
  function fmtEurExact(eur){
    if (eur == null) return 'n/a';
    var d = Math.abs(eur - Math.round(eur)) < 0.005 ? 0 : 2;
    return '€\u00a0' + new Intl.NumberFormat('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}).format(eur);
  }
  function fmtPct(v, d){
    if (v == null) return 'n/a';
    return new Intl.NumberFormat('en-GB',{minimumFractionDigits:d==null?1:d,maximumFractionDigits:d==null?1:d}).format(v) + '%';
  }
  function arr(nl){ return Array.prototype.slice.call(nl || []); }

  /* ---------- 1. Shared tooltips (works on both index.html and state.html) ---------- */
  var tip = document.getElementById('tip');
  function placeTip(x, y){
    if (!tip || !tip.getBoundingClientRect) return;
    var r = tip.getBoundingClientRect();
    var left = x + 14, top = y - r.height - 12;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if (left < 8) left = 8;
    if (top < 8) top = y + 18;
    if (top + r.height > window.innerHeight - 8) top = window.innerHeight - r.height - 8;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }
  function showTip(text, x, y){
    if (!tip) return;
    tip.textContent = text;
    tip.classList.add('on');
    tip.setAttribute('aria-hidden', 'false');
    placeTip(x, y);
  }
  function hideTip(){
    if (!tip) return;
    tip.classList.remove('on');
    tip.setAttribute('aria-hidden', 'true');
  }
  function findTipTarget(el){
    return (el && typeof el.closest === 'function') ? el.closest('[data-tip]') : null;
  }
  document.addEventListener('pointerover', function(e){
    var t = findTipTarget(e.target);
    if (t) showTip(t.getAttribute('data-tip'), e.clientX, e.clientY);
  });
  document.addEventListener('pointermove', function(e){
    if (tip && tip.classList && tip.classList.contains('on')) placeTip(e.clientX, e.clientY);
  });
  document.addEventListener('pointerout', function(e){
    if (findTipTarget(e.target)) hideTip();
  });
  document.addEventListener('focusin', function(e){
    var t = findTipTarget(e.target);
    if (!t || !t.getBoundingClientRect) return;
    var r = t.getBoundingClientRect();
    showTip(t.getAttribute('data-tip'), r.left + r.width / 2, r.top);
  });
  document.addEventListener('focusout', function(e){
    if (findTipTarget(e.target)) hideTip();
  });

  /* ---------- 2. Collapsible Sources Drawer ---------- */
  var srcBtn = document.getElementById('src-toggle');
  var srcDrawer = document.getElementById('src-drawer');
  if (srcBtn && srcDrawer) {
    srcBtn.addEventListener('click', function(){
      var open = srcDrawer.classList.toggle('open');
      srcBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      srcBtn.textContent = open ? 'Sources loaded ▴' : 'Sources loaded ▾';
    });
  }

  /* ---------- 3. Click-through View Navigation + Sub-tabs + Show-All ---------- */
  var viewBtns = arr(document.querySelectorAll('#viewnav .vbtn[data-view]'));
  var viewPanels = arr(document.querySelectorAll('.view-panel[data-panel]'));
  var showAllBtn = document.getElementById('show-all-btn');

  var LEGACY_VIEWS = {
    spending: { view: 'limits', sub: 'st-acct-tab' },
    join: { view: 'limits', sub: 'st-acct-tab' },
    outside: { view: 'limits', sub: 'st-acct-tab' },
    map: { view: 'explore' },
    budget: { view: 'neven', sub: 'neven-budget' }
  };

  function activateView(name, pushHash){
    if (!viewPanels.length) return;
    var subTarget = null;
    if (LEGACY_VIEWS[name]) {
      subTarget = LEGACY_VIEWS[name].sub || null;
      name = LEGACY_VIEWS[name].view;
    }
    var found = viewPanels.some(function(p){ return p.getAttribute('data-panel') === name; });
    if (!found) return;
    if (document.body && document.body.classList) document.body.classList.remove('show-all');
    if (showAllBtn) {
      showAllBtn.classList.remove('active');
      showAllBtn.setAttribute('aria-pressed', 'false');
      showAllBtn.textContent = 'Show all at once';
    }
    viewPanels.forEach(function(p){
      var on = p.getAttribute('data-panel') === name;
      p.classList.toggle('active', on);
    });
    viewBtns.forEach(function(b){
      var on = b.getAttribute('data-view') === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (subTarget) {
      var stBtn = document.querySelector('.stbtn[data-sub="' + subTarget + '"]');
      if (stBtn) stBtn.click();
    }
    if (pushHash && window.history && window.history.replaceState) {
      try { window.history.replaceState(null, '', '#' + name); } catch (e) {}
    }
  }

  viewBtns.forEach(function(b){
    b.addEventListener('click', function(){
      activateView(b.getAttribute('data-view'), true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  if (showAllBtn) {
    showAllBtn.addEventListener('click', function(){
      var on = document.body.classList.toggle('show-all');
      showAllBtn.classList.toggle('active', on);
      showAllBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      showAllBtn.textContent = on ? 'Back to tabbed view' : 'Show all at once';
      if (on) {
        viewBtns.forEach(function(b){ b.classList.remove('active'); });
      } else {
        var first = viewBtns[0] && viewBtns[0].getAttribute('data-view');
        if (first) activateView(first, false);
      }
    });
  }

  // Sub-tabs inside views
  arr(document.querySelectorAll('.subtabs')).forEach(function(bar){
    var btns = arr(bar.querySelectorAll('.stbtn[data-sub]'));
    btns.forEach(function(btn){
      btn.addEventListener('click', function(){
        var target = btn.getAttribute('data-sub');
        var scope = bar.parentElement || document;
        btns.forEach(function(b){ b.classList.toggle('active', b === btn); });
        arr(scope.querySelectorAll('.subpanel[data-subpanel]')).forEach(function(sp){
          sp.classList.toggle('active', sp.getAttribute('data-subpanel') === target);
        });
      });
    });
  });

  // Restore view from URL hash if present
  var initHash = (window.location && window.location.hash || '').replace(/^#/, '');
  if (initHash) activateView(initHash, false);

  /* ---------- 4. Deterministic SVG Circle Packing Engine ---------- */
  // Places circles largest-first tangent to existing pairs, minimizing distance to centroid.
  // Area is strictly proportional to value (r = sqrt(value)).
  function packCircles(items){
    var valid = items.filter(function(it){ return it.value > 0; })
      .sort(function(a, b){ return b.value - a.value; });
    if (!valid.length) return [];

    var maxVal = valid[0].value;
    var nodes = valid.map(function(it){
      // Scale radius so largest circle has r ~ 100 and smallest stays clickable (>= 15)
      var rawR = 100 * Math.sqrt(it.value / maxVal);
      return { item: it, r: Math.max(15, rawR), x: 0, y: 0 };
    });

    var gap = 4;
    if (nodes.length >= 1) { nodes[0].x = 0; nodes[0].y = 0; }
    if (nodes.length >= 2) { nodes[1].x = nodes[0].r + nodes[1].r + gap; nodes[1].y = 0; }

    function overlaps(x, y, r, placed){
      for (var i = 0; i < placed.length; i++) {
        var p = placed[i];
        var dx = x - p.x, dy = y - p.y;
        var minD = r + p.r + gap - 0.5;
        if (dx * dx + dy * dy < minD * minD) return true;
      }
      return false;
    }

    function tangentCandidates(a, b, r){
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var r1 = a.r + r + gap, r2 = b.r + r + gap;
      if (d === 0 || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
      var ex = dx / d, ey = dy / d;
      var x = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
      var h2 = r1 * r1 - x * x;
      var h = h2 > 0 ? Math.sqrt(h2) : 0;
      var px = a.x + x * ex, py = a.y + x * ey;
      return [
        { x: px - h * ey, y: py + h * ex },
        { x: px + h * ey, y: py - h * ex }
      ];
    }

    var placed = nodes.slice(0, Math.min(2, nodes.length));
    for (var i = 2; i < nodes.length; i++) {
      var cur = nodes[i];
      // Weighted centroid of placed circles
      var cx = 0, cy = 0, wsum = 0;
      for (var k = 0; k < placed.length; k++) {
        var w = placed[k].r * placed[k].r;
        cx += placed[k].x * w; cy += placed[k].y * w; wsum += w;
      }
      cx /= wsum; cy /= wsum;

      var best = null, bestDist = Infinity;
      for (var a = 0; a < placed.length; a++) {
        for (var b = a + 1; b < placed.length; b++) {
          var cands = tangentCandidates(placed[a], placed[b], cur.r);
          for (var c = 0; c < cands.length; c++) {
            var pt = cands[c];
            if (!overlaps(pt.x, pt.y, cur.r, placed)) {
              var dist = (pt.x - cx) * (pt.x - cx) + (pt.y - cy) * (pt.y - cy);
              if (dist < bestDist) { bestDist = dist; best = pt; }
            }
          }
        }
      }
      if (!best) {
        // Fallback spiral placement
        for (var ang = 0; ang < 64; ang++) {
          var th = ang * 0.5;
          var rad = placed[0].r + cur.r + gap + ang * 8;
          var fx = cx + Math.cos(th) * rad, fy = cy + Math.sin(th) * rad;
          if (!overlaps(fx, fy, cur.r, placed)) { best = { x: fx, y: fy }; break; }
        }
      }
      cur.x = best ? best.x : 0;
      cur.y = best ? best.y : 0;
      placed.push(cur);
    }
    return placed;
  }

  function renderBubbleSVG(container, nodes, selectedId, compareIds, onSelect){
    if (!container) return;
    if (!nodes.length) {
      container.innerHTML = '<p class="panelnote">No positive values for this measure.</p>';
      return;
    }
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    nodes.forEach(function(n){
      if (n.x - n.r < minX) minX = n.x - n.r;
      if (n.x + n.r > maxX) maxX = n.x + n.r;
      if (n.y - n.r < minY) minY = n.y - n.r;
      if (n.y + n.r > maxY) maxY = n.y + n.r;
    });
    var pad = 16;
    var vbX = minX - pad, vbY = minY - pad;
    var vbW = (maxX - minX) + pad * 2;
    var vbH = (maxY - minY) + pad * 2;

    var svgParts = [
      '<svg viewBox="'+vbX.toFixed(1)+' '+vbY.toFixed(1)+' '+vbW.toFixed(1)+' '+vbH.toFixed(1)+'" role="img" aria-label="Interactive proportional bubble chart">'
    ];
    nodes.forEach(function(n){
      var it = n.item;
      var isSel = it.id === selectedId;
      var isCmp = compareIds.indexOf(it.id) >= 0;
      var r = n.r;
      var ringR = Math.max(4, r - 3.5);
      var circ = 2 * Math.PI * ringR;
      var frac = Math.max(0, Math.min(1, it.accentShare || 0));
      var dashA = (circ * frac).toFixed(2);
      var dashB = (circ * (1 - frac)).toFixed(2);
      var fillCol = it.fill || '#fffdf8';
      var ringBase = it.baseStroke || '#39434b';
      var ringAccent = it.accentStroke || '#9a2c25';
      var darkCls = it.darkText === false ? ' dark-fill' : '';
      var cls = 'bnode' + darkCls + (isSel ? ' selected' : '') + (isCmp ? ' in-compare' : '');

      var labelTxt = it.shortLabel || it.label;
      if (r < 25 && labelTxt.length > 5) labelTxt = labelTxt.slice(0, 4) + '.';
      else if (r < 42 && labelTxt.length > 9) labelTxt = labelTxt.slice(0, 8) + '…';
      var maxFitSize = labelTxt.length ? ((r * 1.52) / (labelTxt.length * 0.62)) : 12;
      var nameSize = Math.max(7.2, Math.min(20, r * 0.34, maxFitSize));
      var valSize = Math.max(7.5, Math.min(13.5, r * 0.22));
      var showVal = r >= 28;
      var showName = r >= 17;

      svgParts.push(
        '<g class="'+cls+'" data-bid="'+esc(it.id)+'" tabindex="0" role="button" aria-label="'+esc(it.label + ': ' + it.valLabel)+'" data-tip="'+esc(it.tip)+'" transform="translate('+n.x.toFixed(1)+','+n.y.toFixed(1)+')">' +
          '<circle class="b-sel" r="'+(r + 5).toFixed(1)+'" fill="none" stroke="#1a1c1e" stroke-width="2.5" stroke-dasharray="4 3" opacity="'+(isSel ? '1' : '0')+'"/>' +
          '<circle class="b-cmp" r="'+(r + 2.5).toFixed(1)+'" fill="none" stroke="#9a2c25" stroke-width="2" opacity="'+(isCmp ? '1' : '0')+'"/>' +
          '<circle class="b-bg" r="'+r.toFixed(1)+'" fill="'+fillCol+'" stroke="#d8d3c5" stroke-width="1"/>' +
          '<circle class="b-ring" r="'+ringR.toFixed(1)+'" fill="none" stroke="'+ringBase+'" stroke-width="'+(r >= 40 ? '5' : '3.5')+'" opacity="0.88"/>' +
          (frac > 0.005
            ? '<circle class="b-ring-accent" r="'+ringR.toFixed(1)+'" fill="none" stroke="'+ringAccent+'" stroke-width="'+(r >= 40 ? '5.5' : '3.8')+'" stroke-dasharray="'+dashA+' '+dashB+'" transform="rotate(-90)"/>'
            : '') +
          (showName
            ? '<text class="b-name" text-anchor="middle" y="'+(showVal ? (-valSize * 0.35).toFixed(1) : (nameSize * 0.35).toFixed(1))+'" font-size="'+nameSize.toFixed(1)+'">'+esc(labelTxt)+'</text>'
            : '') +
          (showVal
            ? '<text class="b-val" text-anchor="middle" y="'+(valSize * 1.1).toFixed(1)+'" font-size="'+valSize.toFixed(1)+'">'+esc(it.valLabel)+'</text>'
            : '') +
        '</g>'
      );
    });
    svgParts.push('</svg>');
    container.innerHTML = svgParts.join('');

    arr(container.querySelectorAll('.bnode[data-bid]')).forEach(function(g){
      g.addEventListener('click', function(){ onSelect(g.getAttribute('data-bid')); });
      g.addEventListener('keydown', function(e){
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(g.getAttribute('data-bid'));
        }
      });
    });
  }

  /* ==========================================================================================
     5. PARTY BUBBLE EXPLORER + DOSSIER + COMPARISON (index.html)
     ========================================================================================== */
  var partyPayloadEl = document.getElementById('data');
  if (partyPayloadEl && partyPayloadEl.textContent && document.getElementById('party-bubbles')) {
    var D;
    try { D = JSON.parse(partyPayloadEl.textContent); } catch (e) { D = null; }
    if (D && D.subsidy && D.gifts) {
      var YS = ['2022', '2023', '2024'];
      var subTotalAll = YS.reduce(function(a, y){ return a + (D.subsidy.totals[y] || 0); }, 0);
      var giftTotalAll = YS.reduce(function(a, y){ return a + (D.gifts.totals[y] || 0); }, 0);
      var L = D.latest || {};

      // KPI strip
      var kpiEl = document.getElementById('party-kpis');
      if (kpiEl) {
        kpiEl.innerHTML = [
          { lbl: '2025 Election Gifts', val: fmtEurCompact(L.total_to_election), sub: '1 Jan – 29 Oct 2025 (incl. ' + fmtEurCompact(L.total_final_3_weeks) + ' in final 3 wks)', accent: true },
          { lbl: 'Private Gifts (2022–24)', val: fmtEurCompact(giftTotalAll), sub: NF.format(D.gifts.donors.length) + ' donor labels · 18 positive filers' },
          { lbl: 'State Subsidy (2022–24)', val: fmtEurCompact(subTotalAll), sub: 'Wfpp payouts across ' + D.subsidy.parties.length + ' parties' },
          { lbl: 'PRO (GL + PvdA) Combined', val: fmtEurCompact((D.lineage && D.lineage.combined && D.lineage.combined[0]) ? (D.lineage.combined[0].total_subsidy + D.lineage.combined[0].total_gifts) : 0), sub: 'Merged 1 Jul 2026 · largest in 2022–24 window' }
        ].map(function(k){
          return '<div class="kpi'+(k.accent?' accent':'')+'">' +
            '<div class="kpi-label">'+esc(k.lbl)+'</div>' +
            '<div class="kpi-val">'+esc(k.val)+'</div>' +
            '<div class="kpi-sub">'+esc(k.sub)+'</div>' +
          '</div>';
        }).join('');
      }

      // Build unified party index
      var P = {};
      function ensureParty(name){
        if (!P[name]) {
          P[name] = {
            name: name, sub: {}, gift: {}, subSum: null, giftSum: null, total: 0,
            gifts2025: null, gifts2025Pre: null, gifts2025Post: null,
            debts22mo: null, debts3wk: null, seats2025: null,
            typ: null, donors: [], entities: {}, mediaEur: null
          };
        }
        return P[name];
      }
      D.subsidy.parties.forEach(function(p){
        var rec = ensureParty(p.name);
        rec.sub = p.by_year || {};
        var vals = YS.map(function(y){ return rec.sub[y]; }).filter(function(v){ return v != null; });
        rec.subSum = vals.length ? vals.reduce(function(a,b){ return a+b; }, 0) : null;
      });
      D.gifts.parties.forEach(function(p){
        var rec = ensureParty(p.name);
        rec.gift = p.by_year || {};
        var vals = YS.map(function(y){ return rec.gift[y]; }).filter(function(v){ return v != null; });
        rec.giftSum = vals.length ? vals.reduce(function(a,b){ return a+b; }, 0) : null;
      });
      Object.keys(P).forEach(function(k){
        var rec = P[k];
        rec.total = (rec.subSum || 0) + (rec.giftSum || 0);
        if (D.typology && D.typology.by_party && D.typology.by_party[k]) {
          rec.typ = D.typology.by_party[k];
        }
      });
      // Attach 2025 election data
      (L.parties || []).forEach(function(lp){
        var key = lp.partij;
        // Map GL-PvdA or direct party names
        var targets = P[key] ? [key] : ((lp.filers || []).filter(function(f){ return P[f]; }));
        if (!targets.length && (lp.gifts_to_8oct || lp.gifts_final_3_weeks)) {
          ensureParty(key);
          targets = [key];
        }
        targets.forEach(function(t){
          var rec = P[t];
          if (targets.length === 1) {
            rec.gifts2025Pre = lp.gifts_to_8oct;
            rec.gifts2025Post = lp.gifts_final_3_weeks;
            rec.gifts2025 = (lp.gifts_to_8oct == null && lp.gifts_final_3_weeks == null) ? null : (lp.gifts_to_8oct || 0) + (lp.gifts_final_3_weeks || 0);
            rec.debts22mo = lp.debts_22mo;
            rec.debts3wk = lp.debts_3wk;
          } else {
            // Joint list (GL + PvdA): note joint 2025 total
            rec.joint2025Note = key + ' joint list: ' + fmtEurCompact((lp.gifts_to_8oct || 0) + (lp.gifts_final_3_weeks || 0));
          }
        });
      });
      // Attach seats
      var seatMap = L.seats_2025 || {};
      Object.keys(P).forEach(function(k){
        if (seatMap[k] != null) P[k].seats2025 = seatMap[k];
        else if ((k === 'GL' || k === 'PvdA') && seatMap['GL-PvdA'] != null) P[k].seats2025 = seatMap['GL-PvdA'] + ' (GL-PvdA)';
      });
      // Attach media debt
      (L.media || []).forEach(function(m){
        if (P[m.partij]) P[m.partij].mediaEur = m.media_eur;
      });
      // Attach top donors per party
      var donorByParty = {};
      D.gifts.donors.forEach(function(dn){
        var byP = {};
        dn.edges.forEach(function(e){
          byP[e.partij] = (byP[e.partij] || 0) + (e.bedrag || 0);
          if (e.entity && P[e.partij]) {
            P[e.partij].entities[e.entity] = (P[e.partij].entities[e.entity] || 0) + (e.bedrag || 0);
          }
        });
        Object.keys(byP).forEach(function(pt){
          if (!donorByParty[pt]) donorByParty[pt] = [];
          donorByParty[pt].push({ name: dn.name, amount: byP[pt] });
        });
      });
      Object.keys(donorByParty).forEach(function(pt){
        if (P[pt]) {
          P[pt].donors = donorByParty[pt].sort(function(a,b){ return b.amount - a.amount; }).slice(0, 6);
        }
      });

      var initP = new URLSearchParams(window.location ? window.location.search : '');
      var combinePro = initP.get('pro') === '1';
      var partyMetric = initP.get('metric') || 'total';
      var selectedParty = initP.get('party') || (combinePro ? 'PRO' : 'VVD');
      var compareParties = initP.get('cmp') ? initP.get('cmp').split(',').filter(Boolean) : (combinePro ? ['PRO', 'VVD', 'D66'] : ['GL', 'PvdA', 'VVD']);

      function getPartyMap(){
        if (!combinePro || !P['GL'] || !P['PvdA']) return P;
        var outP = {};
        Object.keys(P).forEach(function(k){
          if (k !== 'GL' && k !== 'PvdA') outP[k] = P[k];
        });
        var gl = P['GL'], pv = P['PvdA'];
        var subY = {}, giftY = {};
        YS.forEach(function(y){
          subY[y] = (gl.sub[y] || 0) + (pv.sub[y] || 0);
          giftY[y] = (gl.gift[y] || 0) + (pv.gift[y] || 0);
        });
        var subSum = (gl.subSum || 0) + (pv.subSum || 0);
        var giftSum = (gl.giftSum || 0) + (pv.giftSum || 0);
        var typTot = ((gl.typ && gl.typ.total) || 0) + ((pv.typ && pv.typ.total) || 0);
        var typEnt = ((gl.typ && gl.typ.entity) || 0) + ((pv.typ && pv.typ.entity) || 0);
        var typInd = ((gl.typ && gl.typ.individual) || 0) + ((pv.typ && pv.typ.individual) || 0);
        var typBeq = ((gl.typ && gl.typ.bequest) || 0) + ((pv.typ && pv.typ.bequest) || 0);
        var typVeh = ((gl.typ && gl.typ.party_vehicle) || 0) + ((pv.typ && pv.typ.party_vehicle) || 0);
        var pro25 = (L.parties || []).filter(function(x){ return x.partij === 'PRO'; })[0];
        var g25 = pro25 ? ((pro25.gifts_to_8oct || 0) + (pro25.gifts_final_3_weeks || 0)) : null;
        var mergedDonors = (gl.donors || []).concat(pv.donors || []).sort(function(a,b){ return b.amount - a.amount; }).slice(0, 6);
        var mergedEntities = {};
        Object.keys(gl.entities || {}).forEach(function(ek){ mergedEntities[ek] = (mergedEntities[ek] || 0) + gl.entities[ek]; });
        Object.keys(pv.entities || {}).forEach(function(ek){ mergedEntities[ek] = (mergedEntities[ek] || 0) + pv.entities[ek]; });
        outP['PRO'] = {
          name: 'PRO (GL + PvdA)',
          sub: subY,
          gift: giftY,
          subSum: subSum,
          giftSum: giftSum,
          total: subSum + giftSum,
          typ: {
            total: typTot,
            entity: typEnt,
            individual: typInd,
            bequest: typBeq,
            party_vehicle: typVeh,
            entity_share: typTot > 0 ? (100 * typEnt / typTot) : 0
          },
          donors: mergedDonors,
          entities: mergedEntities,
          gifts2025: g25,
          seats2025: seatMap['PRO'] != null ? seatMap['PRO'] : (seatMap['GL-PvdA'] != null ? seatMap['GL-PvdA'] : 20),
          proMerged: true
        };
        return outP;
      }

      function buildPartyBubbleItems(){
        var PM = getPartyMap();
        var list = [];
        if (partyMetric === 'gifts2025') {
          (L.parties || []).forEach(function(lp){
            var tot = (lp.gifts_to_8oct == null && lp.gifts_final_3_weeks == null) ? 0 : (lp.gifts_to_8oct || 0) + (lp.gifts_final_3_weeks || 0);
            if (tot <= 0) return;
            var pre = lp.gifts_to_8oct || 0;
            var post = lp.gifts_final_3_weeks || 0;
            list.push({
              id: lp.partij,
              label: lp.partij,
              shortLabel: lp.partij,
              value: tot,
              valLabel: fmtEurCompact(tot),
              accentShare: tot > 0 ? (post / tot) : 0,
              baseStroke: '#9a2c25',
              accentStroke: '#a8823f',
              fill: '#fffdf8',
              tip: lp.partij + ' — 2025 Election Gifts\n' +
                   'To 8 Oct:       ' + fmtEurExact(lp.gifts_to_8oct) + '\n' +
                   'Final 3 weeks:  ' + fmtEurExact(lp.gifts_final_3_weeks) + '\n' +
                   'Total:          ' + fmtEurExact(tot)
            });
          });
          return list;
        }
        Object.keys(PM).forEach(function(k){
          var rec = PM[k];
          var val = partyMetric === 'gifts' ? (rec.giftSum || 0)
                  : partyMetric === 'subsidy' ? (rec.subSum || 0)
                  : rec.total;
          if (val <= 0) return;
          var gShare = rec.total > 0 ? ((rec.giftSum || 0) / rec.total) : 0;
          list.push({
            id: k,
            label: k,
            shortLabel: k,
            value: val,
            valLabel: fmtEurCompact(val),
            accentShare: partyMetric === 'subsidy' ? 0 : (partyMetric === 'gifts' ? 1 : gShare),
            baseStroke: '#39434b',
            accentStroke: '#9a2c25',
            fill: '#fffdf8',
            tip: (rec.proMerged ? 'PRO (GL + PvdA combined)' : k) + ' — 2022–2024\n' +
                 'State subsidy:  ' + fmtEurExact(rec.subSum) + '\n' +
                 'Private gifts:  ' + fmtEurExact(rec.giftSum) + '\n' +
                 'Two-source sum: ' + fmtEurExact(rec.total)
          });
        });
        return list;
      }

      function renderPartyDossier(id){
        var el = document.getElementById('party-dossier');
        if (!el) return;
        var PM = getPartyMap();
        var rec = PM[id];
        // Handle joint list like GL-PvdA if clicked in 2025 mode
        if (!rec) {
          var lp = (L.parties || []).filter(function(x){ return x.partij === id; })[0];
          if (lp) {
            var tot25 = (lp.gifts_to_8oct || 0) + (lp.gifts_final_3_weeks || 0);
            el.innerHTML =
              '<div class="dossier-head"><div><h3 class="dossier-title">'+esc(lp.partij)+'</h3>' +
              '<div class="dossier-sub">2025 election filing group'+(lp.filers && lp.filers.length ? ' · filed as '+esc(lp.filers.join(' + ')) : '')+'</div></div></div>' +
              '<div class="d-metrics">' +
                '<div class="d-stat"><div class="dl">Gifts to 8 Oct 2025</div><div class="dv">'+esc(fmtEurCompact(lp.gifts_to_8oct))+'</div><div class="ds">'+esc(fmtEurExact(lp.gifts_to_8oct))+'</div></div>' +
                '<div class="d-stat"><div class="dl">Final 3 weeks</div><div class="dv">'+esc(fmtEurCompact(lp.gifts_final_3_weeks))+'</div><div class="ds">'+esc(lp.gifts_final_3_weeks == null ? 'no supplementary filing' : fmtEurExact(lp.gifts_final_3_weeks))+'</div></div>' +
                '<div class="d-stat"><div class="dl">2025 Total</div><div class="dv">'+esc(fmtEurCompact(tot25))+'</div><div class="ds">'+esc(fmtEurExact(tot25))+'</div></div>' +
                '<div class="d-stat"><div class="dl">2025 Seats</div><div class="dv">'+esc(seatMap[lp.partij] != null ? String(seatMap[lp.partij]) : '0')+'</div><div class="ds">Tweede Kamer</div></div>' +
              '</div>' +
              '<div class="d-note">In 2022–2024 annual reports, filers are listed separately. Switch to <b>2022–24 Subtotal</b> to inspect individual annual-report filers.</div>';
            return;
          }
          return;
        }

        var inCmp = compareParties.indexOf(id) >= 0;
        var gShare = (rec.subSum != null && rec.giftSum != null && rec.total > 0)
          ? fmtPct(100 * rec.giftSum / rec.total, 1)
          : 'n/a';
        var subPct = rec.total > 0 ? (100 * (rec.subSum || 0) / rec.total) : 0;
        var giftPct = rec.total > 0 ? (100 * (rec.giftSum || 0) / rec.total) : 0;

        // Year breakdown
        var yrMax = Math.max.apply(null, YS.map(function(y){ return (rec.sub[y] || 0) + (rec.gift[y] || 0); }).concat([1]));
        var yrHtml = YS.map(function(y){
          var s = rec.sub[y], g = rec.gift[y];
          var t = (s == null && g == null) ? null : (s || 0) + (g || 0);
          var sw = t ? (100 * (s || 0) / t) : 0;
          var gw = t ? (100 * (g || 0) / t) : 0;
          return '<div class="d-yr">' +
            '<div class="dy-lbl">'+y+'</div>' +
            '<div class="dy-v">'+esc(t == null ? 'n/a' : fmtEurCompact(t))+'</div>' +
            '<div class="dy-b"><i class="s" style="width:'+sw.toFixed(1)+'%"></i><i class="g" style="width:'+gw.toFixed(1)+'%"></i></div>' +
          '</div>';
        }).join('');

        // Typology bar
        var typHtml = '';
        if (rec.typ && rec.typ.total > 0) {
          var t = rec.typ;
          var segs = [
            { k: 'individual', lbl: 'Individual', col: 'var(--sub)' },
            { k: 'entity', lbl: 'Entity', col: 'var(--accent)' },
            { k: 'bequest', lbl: 'Bequest', col: 'var(--bequest)' },
            { k: 'party_vehicle', lbl: 'Vehicle', col: 'var(--vehicle)' }
          ];
          typHtml = '<div class="d-block"><h4>Who gave (2022–24 donor typology)</h4>' +
            '<div class="d-bar">' + segs.map(function(sg){
              var v = t[sg.k] || 0;
              return v > 0 ? '<i style="width:'+(100*v/t.total).toFixed(1)+'%;background:'+sg.col+'" title="'+sg.lbl+': '+fmtEurExact(v)+'"></i>' : '';
            }).join('') + '</div>' +
            '<div class="legend" style="margin:4px 0 0;font-size:10px">' + segs.filter(function(sg){ return (t[sg.k]||0) > 0; }).map(function(sg){
              return '<span class="key"><i class="sw" style="background:'+sg.col+'"></i>'+sg.lbl+' '+fmtPct(100*(t[sg.k]||0)/t.total,1)+'</span>';
            }).join('') + '</div></div>';
        }

        // Top donors
        var donHtml = rec.donors.length
          ? '<div class="d-block"><h4>Largest disclosed donors (2022–24)</h4><ul class="d-list">' +
            rec.donors.map(function(dn){
              return '<li><span class="d-name" title="'+esc(dn.name)+'">'+esc(dn.name)+'</span><span class="n">'+esc(fmtEurCompact(dn.amount))+'</span></li>';
            }).join('') + '</ul></div>'
          : '';

        // Entities
        var entKeys = Object.keys(rec.entities).sort(function(a,b){ return rec.entities[b] - rec.entities[a]; }).slice(0, 4);
        var entHtml = entKeys.length
          ? '<div class="d-block"><h4>Gift-receiving neveninstellingen</h4><ul class="d-list">' +
            entKeys.map(function(ek){
              return '<li><span class="d-name" title="'+esc(ek)+'">'+esc(ek)+'</span><span class="n">'+esc(fmtEurCompact(rec.entities[ek]))+'</span></li>';
            }).join('') + '</ul></div>'
          : '';

        var lineageNote = (id === 'GL' || id === 'PvdA')
          ? '<div class="d-note"><b>Merger note:</b> GroenLinks and PvdA campaigned on one list from 2023 and merged into <b>PRO (Progressief Nederland)</b> on 1 July 2026. Add both to Compare to see them together.</div>'
          : (id === 'PVV'
            ? '<div class="d-note"><b>Disclosure note:</b> PVV has no row in the state subsidy table (its reports state €0 subsidies received). Gift share of a two-source subtotal is suppressed because one component is absent.</div>'
            : '');

        el.innerHTML =
          '<div class="dossier-head">' +
            '<div><h3 class="dossier-title">'+esc(rec.name)+'</h3>' +
            '<div class="dossier-sub">2022–24 two-source subtotal' + (rec.seats2025 != null ? ' · ' + esc(String(rec.seats2025)) + ' seats (2025)' : '') + '</div></div>' +
            '<button type="button" class="cmp-btn'+(inCmp?' active':'')+'" id="party-cmp-toggle">'+(inCmp ? '✓ Comparing' : '+ Compare')+'</button>' +
          '</div>' +
          '<div class="d-metrics">' +
            '<div class="d-stat"><div class="dl">State Subsidy (22–24)</div><div class="dv">'+esc(fmtEurCompact(rec.subSum))+'</div><div class="ds">'+esc(fmtEurExact(rec.subSum))+'</div></div>' +
            '<div class="d-stat"><div class="dl">Private Gifts (22–24)</div><div class="dv">'+esc(fmtEurCompact(rec.giftSum))+'</div><div class="ds">'+esc(fmtEurExact(rec.giftSum))+'</div></div>' +
            '<div class="d-stat"><div class="dl">2025 Election Gifts</div><div class="dv">'+esc(rec.gifts2025 != null ? fmtEurCompact(rec.gifts2025) : (rec.joint2025Note ? 'Joint list' : 'n/a'))+'</div><div class="ds">'+esc(rec.joint2025Note || (rec.gifts2025 != null ? fmtEurExact(rec.gifts2025) : 'no 2025 filing'))+'</div></div>' +
            '<div class="d-stat"><div class="dl">Gift Share (22–24)</div><div class="dv">'+esc(gShare)+'</div><div class="ds">'+(rec.mediaEur != null ? 'Media debt: ' + fmtEurCompact(rec.mediaEur) : 'of two-source subtotal')+'</div></div>' +
          '</div>' +
          '<div class="d-bar" title="Subsidy '+fmtPct(subPct,1)+' / Gifts '+fmtPct(giftPct,1)+'">' +
            '<i style="width:'+subPct.toFixed(1)+'%;background:var(--sub)"></i>' +
            '<i style="width:'+giftPct.toFixed(1)+'%;background:var(--accent)"></i>' +
          '</div>' +
          '<div class="d-block"><h4>Year by year (2022–2024)</h4><div class="d-years">'+yrHtml+'</div></div>' +
          typHtml + donHtml + entHtml + lineageNote;

        var cmpToggle = document.getElementById('party-cmp-toggle');
        if (cmpToggle) {
          cmpToggle.addEventListener('click', function(){
            var idx = compareParties.indexOf(id);
            if (idx >= 0) compareParties.splice(idx, 1);
            else {
              if (compareParties.length >= 4) compareParties.shift();
              compareParties.push(id);
            }
            refreshPartyExplorer();
          });
        }
      }

      function renderCompareMatrix(pickerEl, gridEl, allOpts, selectedIds, cols, rows, onToggle, onRemove, onInspect){
        if (pickerEl) {
          pickerEl.innerHTML = '<span class="compare-picker-lbl">Toggle (up to 4):</span>' +
            allOpts.map(function(o){
              var on = selectedIds.indexOf(o.id) >= 0;
              return '<button type="button" class="cmp-chip'+(on?' active':'')+'" data-cid="'+esc(o.id)+'" title="'+esc(o.title || o.label)+'">'+esc(o.label)+'</button>';
            }).join('');
          arr(pickerEl.querySelectorAll('.cmp-chip[data-cid]')).forEach(function(b){
            b.addEventListener('click', function(){ onToggle(b.getAttribute('data-cid')); });
          });
        }
        if (!gridEl) return;
        if (!cols.length) {
          gridEl.innerHTML = '<p class="panelnote" style="margin:4px 0 0">Click any chip above, pick a preset, or click <b>+ Compare</b> in a dossier to compare up to 4 items side by side.</p>';
          return;
        }
        var thead = '<thead><tr><th class="cmp-metric-col">Metric</th>' + cols.map(function(c){
          return '<th><div class="cmp-col-title">' +
            '<strong style="cursor:pointer" data-insp="'+esc(c.id)+'" title="Open dossier">'+esc(c.title)+'</strong>' +
            '<button type="button" class="cmp-rm" data-rm="'+esc(c.id)+'" title="Remove">&times;</button>' +
          '</div>' + (c.sub ? '<div class="cmp-col-sub">'+esc(c.sub)+'</div>' : '') + '</th>';
        }).join('') + '</tr></thead>';

        var tbody = '<tbody>' + rows.map(function(row){
          var vals = cols.map(function(c){ return row.num(c); });
          var posVals = vals.filter(function(v){ return v != null && v > 0; });
          var maxV = posVals.length ? Math.max.apply(null, posVals) : 0;
          return '<tr><td class="cmp-m">'+esc(row.label)+'</td>' + cols.map(function(c, idx){
            var v = vals[idx];
            var txt = row.fmt(c);
            var isBest = maxV > 0 && v != null && v === maxV && posVals.length > 1;
            var pctW = (maxV > 0 && v != null && v > 0) ? Math.max(3, (v / maxV) * 100) : 0;
            return '<td>' +
              '<div class="cmp-cell-val'+(isBest?' best':'')+'"><span>'+esc(txt)+'</span></div>' +
              (row.bar !== false && maxV > 0
                ? '<div class="cmp-bar-track"><div class="cmp-bar-fill" style="width:'+pctW.toFixed(1)+'%"></div></div>'
                : '') +
            '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody>';

        gridEl.innerHTML = '<table class="cmp-table">' + thead + tbody + '</table>';
        arr(gridEl.querySelectorAll('.cmp-rm[data-rm]')).forEach(function(b){
          b.addEventListener('click', function(){ onRemove(b.getAttribute('data-rm')); });
        });
        arr(gridEl.querySelectorAll('[data-insp]')).forEach(function(el){
          el.addEventListener('click', function(){ onInspect(el.getAttribute('data-insp')); });
        });
      }

      function renderPartyCompare(){
        var PM = getPartyMap();
        var allPartyOpts = Object.keys(PM).sort(function(a,b){ return PM[b].total - PM[a].total; }).map(function(k){
          return { id: k, label: k, title: k + ' · ' + fmtEurCompact(PM[k].total) };
        });
        var cols = compareParties.filter(function(id){ return PM[id]; }).map(function(id){
          var rec = PM[id];
          return { id: id, title: rec.name, sub: rec.seats2025 != null ? (rec.seats2025 + ' seats (2025)') : '0 seats (2025)', rec: rec };
        });
        var rows = [
          { label: '2022–24 Subtotal', num: function(c){ return c.rec.total; }, fmt: function(c){ return fmtEurCompact(c.rec.total); } },
          { label: 'State Subsidy (22–24)', num: function(c){ return c.rec.subSum; }, fmt: function(c){ return fmtEurCompact(c.rec.subSum); } },
          { label: 'Private Gifts (22–24)', num: function(c){ return c.rec.giftSum; }, fmt: function(c){ return fmtEurCompact(c.rec.giftSum); } },
          { label: 'Gift Share (gross)', num: function(c){ return (c.rec.subSum != null && c.rec.giftSum != null && c.rec.total > 0) ? (100 * c.rec.giftSum / c.rec.total) : null; }, fmt: function(c){ return (c.rec.subSum != null && c.rec.giftSum != null && c.rec.total > 0) ? fmtPct(100 * c.rec.giftSum / c.rec.total, 1) : 'n/a'; } },
          { label: 'Entity Share of Gifts', num: function(c){ return c.rec.typ ? c.rec.typ.entity_share : null; }, fmt: function(c){ return c.rec.typ ? fmtPct(c.rec.typ.entity_share, 1) : 'n/a'; } },
          { label: '2025 Election Gifts', num: function(c){ return c.rec.gifts2025; }, fmt: function(c){ return c.rec.gifts2025 != null ? fmtEurCompact(c.rec.gifts2025) : (c.rec.joint2025Note ? 'GL-PvdA list' : 'n/a'); } }
        ];
        renderCompareMatrix(
          document.getElementById('party-compare-picker'),
          document.getElementById('party-compare-grid'),
          allPartyOpts, compareParties, cols, rows,
          function(id){
            var idx = compareParties.indexOf(id);
            if (idx >= 0) compareParties.splice(idx, 1);
            else { if (compareParties.length >= 4) compareParties.shift(); compareParties.push(id); }
            refreshPartyExplorer();
          },
          function(id){
            compareParties = compareParties.filter(function(x){ return x !== id; });
            refreshPartyExplorer();
          },
          function(id){
            selectedParty = id;
            refreshPartyExplorer();
          }
        );
      }

      function syncPartyUrl(){
        if (typeof window === 'undefined' || !window.history || !window.history.replaceState) return;
        try {
          var u = new URL(window.location.href);
          u.searchParams.set('party', selectedParty);
          if (partyMetric !== 'total') u.searchParams.set('metric', partyMetric); else u.searchParams.delete('metric');
          if (combinePro) u.searchParams.set('pro', '1'); else u.searchParams.delete('pro');
          if (compareParties.length) u.searchParams.set('cmp', compareParties.join(',')); else u.searchParams.delete('cmp');
          window.history.replaceState(null, '', u.toString());
        } catch (e) {}
      }

      function refreshPartyExplorer(){
        var items = buildPartyBubbleItems();
        if (!items.some(function(x){ return x.id === selectedParty; }) && items.length) {
          selectedParty = items[0].id;
        }
        var proBtn = document.getElementById('pro-toggle-btn');
        if (proBtn) {
          proBtn.classList.toggle('on', combinePro);
          proBtn.setAttribute('aria-pressed', combinePro ? 'true' : 'false');
        }
        arr(document.querySelectorAll('#party-metric-pills .mpill')).forEach(function(x){
          x.classList.toggle('active', x.getAttribute('data-metric') === partyMetric);
        });
        var packed = packCircles(items);
        renderBubbleSVG(document.getElementById('party-bubbles'), packed, selectedParty, compareParties, function(id){
          selectedParty = id;
          refreshPartyExplorer();
        });
        var pills = document.getElementById('party-pills');
        if (pills) {
          pills.innerHTML = items.sort(function(a,b){ return b.value - a.value; }).map(function(it){
            var cls = 'bpill' + (it.id === selectedParty ? ' selected' : '') + (compareParties.indexOf(it.id) >= 0 ? ' in-compare' : '');
            return '<button type="button" class="'+cls+'" data-pid="'+esc(it.id)+'">'+esc(it.label)+'</button>';
          }).join('');
          arr(pills.querySelectorAll('.bpill[data-pid]')).forEach(function(b){
            b.addEventListener('click', function(){
              selectedParty = b.getAttribute('data-pid');
              refreshPartyExplorer();
            });
          });
        }
        renderPartyDossier(selectedParty);
        renderPartyCompare();
        syncPartyUrl();
      }

      var proBtnEl = document.getElementById('pro-toggle-btn');
      if (proBtnEl) {
        proBtnEl.addEventListener('click', function(){
          combinePro = !combinePro;
          if (combinePro) {
            selectedParty = 'PRO';
            compareParties = compareParties.map(function(x){ return (x === 'GL' || x === 'PvdA') ? 'PRO' : x; })
              .filter(function(v, i, a){ return a.indexOf(v) === i; });
          } else {
            if (selectedParty === 'PRO') selectedParty = 'GL';
            compareParties = compareParties.reduce(function(acc, x){
              if (x === 'PRO') { acc.push('GL'); acc.push('PvdA'); }
              else acc.push(x);
              return acc;
            }, []).slice(0, 4);
          }
          refreshPartyExplorer();
        });
      }

      arr(document.querySelectorAll('#party-metric-pills .mpill')).forEach(function(b){
        b.addEventListener('click', function(){
          partyMetric = b.getAttribute('data-metric');
          refreshPartyExplorer();
        });
      });
      arr(document.querySelectorAll('#party-compare-presets .preset-btn')).forEach(function(b){
        b.addEventListener('click', function(){
          var pr = b.getAttribute('data-preset');
          var PM = getPartyMap();
          if (pr === 'clear') compareParties = [];
          else if (combinePro && pr === 'GL,PvdA,VVD') compareParties = ['PRO', 'VVD'];
          else compareParties = pr.split(',').map(function(x){
            return (combinePro && (x === 'GL' || x === 'PvdA')) ? 'PRO' : x;
          }).filter(function(v, i, a){ return PM[v] && a.indexOf(v) === i; });
          refreshPartyExplorer();
        });
      });

      refreshPartyExplorer();
    }
  }

  /* ==========================================================================================
     5b. DONATION TIMING & CAMPAIGN-WINDOW VISUAL (index.html, #timing-data)
     ========================================================================================== */
  var timingEl = document.getElementById('timing-data');
  if (timingEl && timingEl.textContent && document.getElementById('timing-chart')) {
    var TM;
    try { TM = JSON.parse(timingEl.textContent); } catch (e) { TM = null; }
    if (TM && TM.monthly_eur) {
      var activeWin = '90';
      var w2023 = (TM.windows || []).filter(function(w){ return w.election === '2023-11-22'; })[0];
      var mMetaEl = document.getElementById('timing-meta');
      if (mMetaEl && TM.meta) {
        mMetaEl.textContent = NF.format(TM.meta.dated_rows || 0) + ' dated gifts · ' + fmtEurCompact(TM.meta.total_dated_eur);
      }
      var tLedeEl = document.getElementById('timing-lede');
      if (tLedeEl && TM.meta) {
        tLedeEl.innerHTML = 'Of all 2022–2024 private gifts, <b>' + NF.format(TM.meta.dated_rows || 0) + ' rows (' +
          fmtEurCompact(TM.meta.total_dated_eur) + ')</b> carry a payment date. Comparing the 2023 Tweede Kamer election window (22 Nov 2023) ' +
          'against the <b>exact same calendar dates in 2022 and 2024</b> separates election spikes from year-end seasonal giving.';
      }
      var tNoteEl = document.getElementById('timing-note');
      if (tNoteEl && TM.meta) {
        tNoteEl.innerHTML = '<b>Caveat:</b> ' + esc(TM.meta.note || '') + ' Parties with low dated coverage (e.g. D66 at 27.0% in 2023) publish most gifts without dates.';
      }
      var tSrcEl = document.getElementById('timing-src');
      if (tSrcEl) {
        tSrcEl.textContent = 'Source: out/gift-timing.json · Dashboard partijfinanciering (2022–2024 dated contribution rows)';
      }

      function renderTimingChart(){
        var chartEl = document.getElementById('timing-chart');
        if (!chartEl) return;
        var wb = (w2023 && w2023.by_days && w2023.by_days[activeWin]) ? w2023.by_days[activeWin] : null;
        var winMonths = activeWin === '30' ? ['2023-10', '2023-11']
                      : activeWin === '60' ? ['2023-09', '2023-10', '2023-11']
                      : activeWin === '120' ? ['2023-07', '2023-08', '2023-09', '2023-10', '2023-11']
                      : ['2023-08', '2023-09', '2023-10', '2023-11'];

        var ratio22 = (wb && wb.same_window_year_before) ? (wb.inside_eur / wb.same_window_year_before) : null;
        var ratio24 = (wb && wb.same_window_year_after) ? (wb.inside_eur / wb.same_window_year_after) : null;

        var kpiHtml = wb ? (
          '<div class="tkpis">' +
            '<div class="tkpi"><div class="tkpi-lbl">2023 Election Window (' + esc(activeWin) + 'd lookback)</div>' +
              '<div class="tkpi-val">' + esc(fmtEurCompact(wb.inside_eur)) + '</div>' +
              '<div class="tkpi-sub">' + esc(wb.from) + ' to ' + esc(wb.to) + '</div></div>' +
            '<div class="tkpi"><div class="tkpi-lbl">Same dates in 2022 (baseline)</div>' +
              '<div class="tkpi-val">' + esc(fmtEurCompact(wb.same_window_year_before)) + '</div>' +
              '<div class="tkpi-sub">' + (ratio22 != null ? ('2023 was ' + ratio22.toFixed(2) + '× 2022') : '') + '</div></div>' +
            '<div class="tkpi"><div class="tkpi-lbl">Same dates in 2024 (baseline)</div>' +
              '<div class="tkpi-val">' + esc(fmtEurCompact(wb.same_window_year_after)) + '</div>' +
              '<div class="tkpi-sub">' + (ratio24 != null ? ('2023 was ' + ratio24.toFixed(2) + '× 2024') : '') + '</div></div>' +
          '</div>'
        ) : '';

        var months = Object.keys(TM.monthly_eur).sort();
        var maxM = Math.max.apply(null, months.map(function(m){ return TM.monthly_eur[m] || 0; }).concat([1]));
        var barsHtml = '<div class="tbars-wrap">' + months.map(function(m){
          var v = TM.monthly_eur[m] || 0;
          var h = Math.max(2, (v / maxM) * 100);
          var inWin = winMonths.indexOf(m) >= 0;
          var isJan = m.slice(5) === '01';
          var isEl = m === '2023-11';
          var tip = m + '\nDated gifts: ' + fmtEurExact(v) + (inWin ? '\n(Inside 2023 campaign window)' : '');
          return '<div class="tcol' + (isJan ? ' yr-start' : '') + '" data-tip="' + esc(tip) + '">' +
            (isEl ? '<span class="tcol-el">22 Nov ’23</span>' : '') +
            '<div class="tbar' + (inWin ? ' win' : '') + '" style="height:' + h.toFixed(1) + '%"></div>' +
            (isJan ? '<span class="tcol-yr">' + esc(m.slice(0, 4)) + '</span>' : '') +
          '</div>';
        }).join('') + '</div>';

        chartEl.innerHTML =
          '<div class="tchart-head">' +
            '<h3>Monthly dated private gifts (Jan 2022 – Dec 2024)</h3>' +
            '<div class="twin-pills" role="group" aria-label="Campaign window sensitivity">' +
              '<span class="metric-label" style="margin-right:4px">Window:</span>' +
              ['30', '60', '90', '120'].map(function(d){
                return '<button type="button" class="twin-pill' + (activeWin === d ? ' active' : '') + '" data-twin="' + d + '">' + d + 'd</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          kpiHtml + barsHtml;

        arr(chartEl.querySelectorAll('.twin-pill[data-twin]')).forEach(function(b){
          b.addEventListener('click', function(){
            activeWin = b.getAttribute('data-twin');
            renderTimingChart();
          });
        });
      }

      renderTimingChart();

      var pRows = (TM.per_party_2023 || []).slice().sort(function(a,b){ return (b.in_window || 0) - (a.in_window || 0); });
      var pcEl = document.getElementById('timing-party-count');
      if (pcEl) pcEl.textContent = pRows.length + ' parties with dated 2023 gifts';
      var tblEl = document.getElementById('timing-table');
      if (tblEl && pRows.length) {
        tblEl.innerHTML = '<table><thead><tr>' +
          '<th>Party</th><th class="r">In 91-day window (2023)</th><th class="r">2023 dated total</th>' +
          '<th class="r">Window share of 2023</th><th class="r">Dated coverage (2023)</th><th class="r">2022 dated</th><th class="r">2024 dated</th>' +
          '</tr></thead><tbody>' +
          pRows.map(function(r){
            return '<tr>' +
              '<td><b>' + esc(r.partij) + '</b></td>' +
              '<td class="n">' + esc(fmtEurCompact(r.in_window)) + '</td>' +
              '<td class="n">' + esc(fmtEurCompact(r.year_2023)) + '</td>' +
              '<td class="n">' + (r.share_of_2023_in_window != null ? r.share_of_2023_in_window.toFixed(1) + '%' : '—') + '</td>' +
              '<td class="n">' + (r.dated_share_of_2023 != null ? r.dated_share_of_2023.toFixed(1) + '%' : '—') + '</td>' +
              '<td class="n">' + esc(fmtEurCompact(r.year_2022)) + '</td>' +
              '<td class="n">' + esc(fmtEurCompact(r.year_2024)) + '</td>' +
            '</tr>';
          }).join('') +
          '</tbody></table>';
      }
    }
  }

  /* ==========================================================================================
     6. MINISTRY / DEPARTMENT BUBBLE EXPLORER + 2024–2027 TRAJECTORY + SHIFTS (state.html)
     ========================================================================================== */
  var statePayloadEl = document.getElementById('state-data');
  if (statePayloadEl && statePayloadEl.textContent && document.getElementById('state-bubbles')) {
    var S;
    try { S = JSON.parse(statePayloadEl.textContent); } catch (e) { S = null; }
    if (S && S.spend) {
      var sp = S.spend, jn = S.join || {}, out = S.outside || {}, rk = S.rekenkamer || {};
      var trajSeries = (S.trajectory && S.trajectory.series) ? S.trajectory.series : null;
      var rkAll = rk.by_chapter_all || rk.by_chapter || {};
      var outByCh = {};
      (out.rows || []).forEach(function(r){
        if (!outByCh[r.chapter]) outByCh[r.chapter] = { total_k: 0, rows: [] };
        outByCh[r.chapter].total_k += (r.overshoot_k || 0);
        outByCh[r.chapter].rows.push(r);
      });

      var CH_ACRONYM = {
        'I': 'Koning', 'II': 'Staten-Gen.', 'III': 'AZ', 'IV': 'KR',
        'V': 'BZ', 'VI': 'JenV', 'VII': 'BZK', 'VIII': 'OCW',
        'IX': 'FIN', 'X': 'DEF', 'XII': 'IenW', 'XIII': 'EZ',
        'XIV': 'LNV', 'XV': 'SZW', 'XVI': 'VWS', 'XVII': 'BHOS',
        'XX': 'AenM', 'XXII': 'VRO', 'XXIII': 'KGG',
        'A': 'Mobiliteit', 'B': 'Gemeente', 'C': 'Provincie',
        'F': 'Dierf.', 'H': 'BES', 'J': 'Delta', 'K': 'DMF', 'L': 'NGF', 'M': 'Klimaatf.'
      };

      var PHASE_META = {
        '2025_JV':  { yr: 2025, fase: 'JV',  label: '2025 Realised (JV)',  banner: '<b>2025 Realised (JV):</b> actual annual-account expenditure from Rijksfinanciën (CC-0). Includes new 2025 ministries AenM (XX), VRO (XXII), and KGG (XXIII).' },
        '2026_OWB': { yr: 2026, fase: 'OWB', label: '2026 Budget (OWB)',   banner: '<b>2026 Proposed Budget (OWB):</b> budgeted ceiling, <b>not</b> realised spending. From 2025 OWB onward, VWS (XVI) includes ~€ 100 bn of premium-financed healthcare (Zvw/Wlz).' },
        '2027_OWB': { yr: 2027, fase: 'OWB', label: '2027 Plan (OWB)',     banner: '<b>2027 Proposed Plan (OWB):</b> draft budget plan only — subject to parliamentary amendment and supplementary budgets, <b>not</b> realised spending.' },
        '2024_JV':  { yr: 2024, fase: 'JV',  label: '2024 Realised (JV)',  banner: '<b>2024 Realised (JV):</b> latest year with full recipient-register (Rung 4) overlap (2017–2024) and pre-split ministry structure.' }
      };

      var initS = new URLSearchParams(window.location ? window.location.search : '');
      var defaultSKey = (trajSeries && trajSeries['2025_JV']) ? '2025_JV' : '2024_JV';
      var activeSKey = (initS.get('year') && trajSeries && trajSeries[initS.get('year')]) ? initS.get('year') : defaultSKey;
      var activeShiftKey = '2024_JV:2025_JV';
      var stateMetric = initS.get('metric') || 'spending';
      var unitMode = (initS.get('unit') === 'capita' || initS.get('unit') === 'household') ? initS.get('unit') : 'total';
      var selectedCh = initS.get('ch') || 'XV';
      var compareChs = initS.get('cmp') ? initS.get('cmp').split(',').filter(Boolean) : ['XV', 'VIII', 'XVI', 'X'];
      var popData = S.population || null;
      var verdicts2025 = (rk.verdicts_2025 && rk.verdicts_2025.by_chapter) ? rk.verdicts_2025.by_chapter : {};

      function getPopInfo(yr){
        if (!popData || !popData.by_year) return { pop: 18044027, hh: 8430000, yr: 2025, fallback: true };
        var rec = popData.by_year[String(yr)];
        if (rec && rec.population && rec.households) {
          return { pop: rec.population, hh: rec.households, yr: rec.year, fallback: false };
        }
        var lat = popData.latest || {};
        return { pop: lat.population || 18044027, hh: lat.households || 8430000, yr: lat.year || 2026, fallback: true };
      }

      function fmtScaledEur(eurVal, yr, compact){
        if (eurVal == null || isNaN(eurVal)) return 'n/a';
        if (unitMode === 'total') return fmtEurCompact(eurVal);
        var pi = getPopInfo(yr);
        var div = unitMode === 'household' ? pi.hh : pi.pop;
        var v = eurVal / div;
        var abs = Math.abs(v);
        var sgn = v < 0 ? '−' : '';
        var sfx = compact ? (unitMode === 'household' ? '/hh' : '/res') : (unitMode === 'household' ? ' / hh.' : ' / res.');
        if (abs >= 100) return sgn + '€ ' + NF.format(Math.round(abs)) + sfx;
        if (abs >= 1) return sgn + '€ ' + abs.toFixed(1) + sfx;
        return sgn + '€ ' + abs.toFixed(2) + sfx;
      }

      function renderUnitNote(sd){
        var el = document.getElementById('state-unit-note');
        if (!el) return;
        if (unitMode === 'total') {
          el.innerHTML = 'Showing <b>national totals</b> in € (exact euro amounts in tooltips).';
          return;
        }
        var pi = getPopInfo(sd.year);
        var denom = unitMode === 'household' ? pi.hh : pi.pop;
        var what = unitMode === 'household' ? 'households' : 'residents';
        el.innerHTML = 'Divided by <b>' + NF.format(denom) + ' ' + what + '</b> (CBS 85496NED, 1 Jan ' + pi.yr +
          (pi.fallback ? ', latest published CBS count' : '') + '). Tooltips keep exact national €.';
      }

      function getSeriesData(skey){
        if (trajSeries && trajSeries[skey]) return trajSeries[skey];
        return {
          year: S.year || 2024, fase: 'JV', status: 'realised',
          national: sp,
          chapters: (sp.all_chapters && sp.all_chapters.length ? sp.all_chapters : sp.ranked_chapters || [])
        };
      }

      function buildChapterMap(skey){
        var sd = getSeriesData(skey);
        var map = {};
        (sd.chapters || []).forEach(function(c){
          map[c.chapter] = {
            code: c.chapter,
            abbr: CH_ACRONYM[c.chapter] || c.chapter,
            name: c.name,
            fase: c.fase || sd.fase || 'JV',
            spending_k: c.spending_k || 0,
            non_spending_k: c.non_spending_k != null ? c.non_spending_k : null,
            personnel_k: c.personnel_k != null ? c.personnel_k : null,
            articles: c.articles || [],
            instruments: c.instruments || [],
            rk_attachments: rkAll[c.chapter] || 0,
            outside_k: outByCh[c.chapter] ? outByCh[c.chapter].total_k : 0,
            outside_rows: outByCh[c.chapter] ? outByCh[c.chapter].rows : []
          };
        });
        return { sd: sd, map: map };
      }

      var dossierBreakMode = 'articles';

      function getChapterHistory(code){
        var keys = ['2024_JV', '2025_JV', '2026_OWB', '2027_OWB'];
        return keys.map(function(k){
          var sd = trajSeries && trajSeries[k];
          var hit = sd ? (sd.chapters || []).filter(function(c){ return c.chapter === code; })[0] : null;
          return {
            key: k,
            year: sd ? sd.year : parseInt(k, 10),
            fase: sd ? sd.fase : (k.indexOf('OWB') >= 0 ? 'OWB' : 'JV'),
            spending_k: hit ? hit.spending_k : null
          };
        });
      }

      function renderStateKPIs(sd){
        var nat = sd.national || sp;
        var persPct = (nat.personnel_k && nat.programme_k) ? (100 * nat.personnel_k / nat.programme_k) : null;
        var pm = PHASE_META[activeSKey] || { yr: sd.year, fase: sd.fase };
        var bannerEl = document.getElementById('state-phase-banner');
        if (bannerEl) bannerEl.innerHTML = pm.banner || '';
        renderUnitNote(sd);

        var skpi = document.getElementById('state-kpis');
        if (skpi) {
          skpi.innerHTML = [
            { lbl: 'Expenditure Axis (' + pm.yr + ' ' + pm.fase + ')', val: fmtScaledEur((nat.expenditure_axis_k || 0) * 1000, sd.year), sub: unitMode === 'total' ? ('vuo = U (' + (pm.fase === 'JV' ? 'realised' : 'proposed budget') + '), ' + (sd.chapters ? sd.chapters.length : 0) + ' chapters') : ('National: ' + fmtEurCompact((nat.expenditure_axis_k || 0) * 1000)) },
            { lbl: 'Programme Spending', val: fmtScaledEur((nat.programme_k || 0) * 1000, sd.year), sub: unitMode === 'total' ? 'Less loans & inter-chapter transfers' : ('National: ' + fmtEurCompact((nat.programme_k || 0) * 1000)), accent: true },
            { lbl: 'Personnel Instrument', val: fmtScaledEur((nat.personnel_k || 0) * 1000, sd.year), sub: (persPct != null ? fmtPct(persPct, 2) : 'n/a') + ' of programme (where reported)' },
            { lbl: 'Register Join (Vocabulary)', val: jn.joinable_share != null ? fmtPct(jn.joinable_share * 100, 1) : 'n/a', sub: '2016–2025 JV · 50.4% policy labels' }
          ].map(function(k){
            return '<div class="kpi'+(k.accent?' accent':'')+'">' +
              '<div class="kpi-label">'+esc(k.lbl)+'</div>' +
              '<div class="kpi-val">'+esc(k.val)+'</div>' +
              '<div class="kpi-sub">'+esc(k.sub)+'</div>' +
            '</div>';
          }).join('');
        }
      }

      function buildStateBubbleItems(CH, sd){
        return Object.keys(CH).map(function(code){
          var c = CH[code];
          var val = stateMetric === 'rekenkamer' ? c.rk_attachments
                  : stateMetric === 'outside' ? c.outside_k
                  : c.spending_k;
          if (!val || val <= 0) return null;
          var hasOutside = c.outside_k > 0;
          var valLbl = stateMetric === 'rekenkamer' ? (NF.format(val) + ' att.') : fmtScaledEur(val * 1000, sd.year, true);
          return {
            id: code,
            abbr: c.abbr,
            label: c.abbr + ' (Ch. ' + code + ') — ' + c.name,
            shortLabel: c.abbr,
            value: val,
            valLabel: valLbl,
            accentShare: stateMetric === 'outside' ? 1 : (hasOutside ? 0.35 : 0),
            baseStroke: sd.fase === 'OWB' ? '#a8823f' : '#39434b',
            accentStroke: '#9a2c25',
            fill: '#fffdf8',
            tip: c.abbr + ' · Chapter ' + code + ' — ' + c.name + '\n' +
                 sd.year + ' ' + sd.fase + ' programme: ' + fmtEurCompact(c.spending_k * 1000) +
                 (unitMode !== 'total' ? (' (' + fmtScaledEur(c.spending_k * 1000, sd.year) + ')') : '') + '\n' +
                 'Rekenkamer att.:  ' + NF.format(c.rk_attachments) + ' (titles)\n' +
                 'Outside-approp.:  ' + (c.outside_k > 0 ? fmtEurCompact(c.outside_k * 1000) : 'none')
          };
        }).filter(Boolean);
      }

      function renderStateDossier(code, CH, sd){
        var el = document.getElementById('state-dossier');
        var c = CH[code];
        if (!el || !c) return;
        var nat = sd.national || sp;
        var inCmp = compareChs.indexOf(code) >= 0;
        var natShare = nat.programme_k ? fmtPct(100 * c.spending_k / nat.programme_k, 1) : 'n/a';
        var persShare = (c.personnel_k && c.spending_k) ? fmtPct(100 * c.personnel_k / c.spending_k, 1) : null;

        // 4-year trajectory strip
        var hist = getChapterHistory(code);
        var maxH = Math.max.apply(null, hist.map(function(h){ return h.spending_k || 0; }).concat([1]));
        var trajHtml = '<div class="d-block"><h4>2024–2027 trajectory (JV realised vs OWB plan)</h4><div class="d-traj">' +
          hist.map(function(h){
            var w = h.spending_k != null && maxH > 0 ? Math.max(4, (h.spending_k / maxH) * 100) : 0;
            var isCur = h.key === activeSKey;
            var cls = 'd-tcol' + (h.fase === 'OWB' ? ' owb' : '') + (isCur ? ' cur' : '');
            return '<div class="'+cls+'">' +
              '<div class="dt-y"><span>'+h.year+'</span><span class="phase-tag '+(h.fase==='OWB'?'owb':'jv')+'">'+h.fase+'</span></div>' +
              '<div class="dt-v">'+esc(h.spending_k != null ? fmtScaledEur(h.spending_k * 1000, h.year, true) : 'absent')+'</div>' +
              '<div class="dt-bar"><i style="width:'+w.toFixed(1)+'%"></i></div>' +
            '</div>';
          }).join('') + '</div></div>';

        // Rekenkamer 2025 Verdict card (Rung 6)
        var vd = verdicts2025[code] || null;
        var rkVerdictHtml = '';
        if (vd) {
          var vCls = 'rk-verdict' + (vd.serious_imperfections > 0 ? ' has-serious' : (vd.imperfections_count === 0 ? ' clean' : ''));
          var badges = [];
          if (vd.serious_imperfections > 0) badges.push('<span class="vbadge serious">' + vd.serious_imperfections + ' serious imperfection' + (vd.serious_imperfections > 1 ? 's' : '') + '</span>');
          if (vd.imperfections_count > 0) badges.push('<span class="vbadge warn">' + vd.imperfections_count + ' imperfection' + (vd.imperfections_count > 1 ? 's' : '') + '</span>');
          if (vd.serious_imperfections === 0 && vd.imperfections_count === 0) badges.push('<span class="vbadge ok">0 open imperfections</span>');
          if (vd.resolved_in_2025 > 0) badges.push('<span class="vbadge res">' + vd.resolved_in_2025 + ' resolved in 2025</span>');
          var topImps = (vd.imperfections || []).filter(function(x){ return x.status !== 'opgelost'; }).slice(0, 4);
          var impList = topImps.length
            ? '<ul class="rk-vlist">' + topImps.map(function(it){
                var b = it.status === 'ernstige onvolkomenheid' ? '<span class="vbadge serious">serious</span>' : '<span class="vbadge warn">open</span>';
                return '<li><span>' + esc(it.topic) + '</span>' + b + '</li>';
              }).join('') + '</ul>'
            : '';
          rkVerdictHtml = '<div class="d-block"><h4>Algemene Rekenkamer 2025 Verdict (Rung 6)</h4>' +
            '<div class="' + vCls + '">' +
              '<div class="rk-vhead">' + badges.join('') + '</div>' +
              (vd.summary ? '<p class="rk-vsum">' + esc(vd.summary) + '</p>' : '') +
              impList +
              '<div class="rk-vlinks">' +
                '<a href="' + esc(vd.page_url) + '" target="_blank" rel="noopener">Read 2025 summary on rekenkamer.nl ↗</a>' +
                (vd.pdf_url ? '<a href="' + esc(vd.pdf_url) + '" target="_blank" rel="noopener">Official PDF ↗</a>' : '') +
              '</div>' +
            '</div></div>';
        }

        var outHtml = c.outside_rows.length
          ? '<div class="d-block"><h4>Outside-appropriation overshoots (2017–24, '+c.outside_rows.length+' groups)</h4><ul class="d-list">' +
            c.outside_rows.slice(0, 5).map(function(r){
              return '<li><span class="d-name">'+r.jaar+' · '+esc(r.instrument)+'</span><span class="n">'+esc(fmtScaledEur(r.overshoot_k * 1000, r.jaar))+'</span></li>';
            }).join('') + '</ul></div>'
          : '<div class="d-note">No outside-appropriation overshoot groups recorded for '+esc(c.abbr)+' (chapter '+esc(code)+') in the 2017–2024 register.</div>';

        var vwsNote = (code === 'XVI' && sd.fase === 'OWB')
          ? '<div class="d-note"><b>Accounting scope:</b> From 2025 OWB onward, VWS includes ~€ 100 bn of premium-financed healthcare (Zvw/Wlz) inside OWB, whereas JV reports only the ~€ 16 bn appropriated budget.</div>'
          : '';

        // Interactive spending breakdown: Policy articles (expandable to sub-parts) vs Instruments
        var breakHtml = '';
        var arts = c.articles || [], instrs = c.instruments || [];
        if (arts.length || instrs.length) {
          var isArt = dossierBreakMode !== 'instruments';
          var listHtml = '';
          if (isArt && arts.length) {
            var maxA = Math.max.apply(null, arts.map(function(a){ return Math.abs(a.amount_k || 0); }).concat([1]));
            listHtml = arts.slice(0, 8).map(function(a){
              var pctA = c.spending_k > 0 ? (100 * a.amount_k / c.spending_k) : null;
              var w = Math.max(2, (Math.abs(a.amount_k) / maxA) * 100);
              var parts = a.parts || [];
              var partsHtml = parts.length
                ? '<ul class="art-parts">' + parts.map(function(pt){
                    return '<li><span title="'+esc(pt.name)+'">'+esc(pt.name)+'</span><span class="n" data-tip="'+esc(fmtEurExact(pt.amount_k * 1000))+'">'+esc(fmtScaledEur(pt.amount_k * 1000, sd.year))+'</span></li>';
                  }).join('') + '</ul>'
                : '<ul class="art-parts"><li><span class="muted">No further sub-parts published on this article.</span></li></ul>';
              return '<details class="art-item">' +
                '<summary>' +
                  '<div class="art-row">' +
                    '<span class="art-name" title="'+esc(a.name)+'">'+(a.nr ? '<span class="art-nr">Art. '+esc(a.nr)+'</span>' : '')+esc(a.name)+(parts.length ? '<span class="art-caret">▸</span>' : '')+'</span>' +
                    '<span class="art-val" data-tip="'+esc(fmtEurExact(a.amount_k * 1000))+'">'+esc(fmtScaledEur(a.amount_k * 1000, sd.year))+(pctA != null ? '<span>'+fmtPct(pctA, 1)+'</span>' : '')+'</span>' +
                  '</div>' +
                  '<div class="art-bar"><i style="width:'+w.toFixed(1)+'%"></i></div>' +
                '</summary>' +
                partsHtml +
              '</details>';
            }).join('');
          } else if (instrs.length) {
            var maxI = Math.max.apply(null, instrs.map(function(i){ return Math.abs(i.amount_k || 0); }).concat([1]));
            listHtml = instrs.slice(0, 8).map(function(it){
              var pctI = c.spending_k > 0 ? (100 * it.amount_k / c.spending_k) : null;
              var w = Math.max(2, (Math.abs(it.amount_k) / maxI) * 100);
              return '<div class="art-item">' +
                '<div class="art-row">' +
                  '<span class="art-name" title="'+esc(it.name)+'">'+esc(it.name)+'</span>' +
                  '<span class="art-val" data-tip="'+esc(fmtEurExact(it.amount_k * 1000))+'">'+esc(fmtScaledEur(it.amount_k * 1000, sd.year))+(pctI != null ? '<span>'+fmtPct(pctI, 1)+'</span>' : '')+'</span>' +
                '</div>' +
                '<div class="art-bar"><i class="instr" style="width:'+w.toFixed(1)+'%"></i></div>' +
              '</div>';
            }).join('');
          }
          breakHtml = '<div class="d-block">' +
            '<div class="art-head"><h4>What it spends on ('+sd.year+' '+esc(sd.fase)+')</h4>' +
              '<div class="art-tabs">' +
                '<button type="button" class="art-tab'+(isArt?' active':'')+'" data-bmode="articles">Policy articles</button>' +
                '<button type="button" class="art-tab'+(!isArt?' active':'')+'" data-bmode="instruments">Instruments</button>' +
              '</div>' +
            '</div>' +
            '<div class="art-list">'+listHtml+'</div>' +
          '</div>';
        }

        el.innerHTML =
          '<div class="dossier-head">' +
            '<div><h3 class="dossier-title">'+esc(c.abbr)+' · '+esc(c.name)+'</h3>' +
            '<div class="dossier-sub">Budget Chapter '+esc(c.code)+' · '+sd.year+' '+esc(sd.fase)+' ('+(sd.fase==='JV'?'realised':'proposed')+') · '+esc(natShare)+' of national programme</div></div>' +
            '<button type="button" class="cmp-btn'+(inCmp?' active':'')+'" id="state-cmp-toggle">'+(inCmp ? '✓ Comparing' : '+ Compare')+'</button>' +
          '</div>' +
          '<div class="d-metrics">' +
            '<div class="d-stat"><div class="dl">Programme Spending</div><div class="dv">'+esc(fmtScaledEur(c.spending_k * 1000, sd.year))+'</div><div class="ds">'+esc(fmtEurExact(c.spending_k * 1000))+'</div></div>' +
            '<div class="d-stat"><div class="dl">Financial &amp; Transfers</div><div class="dv">'+esc(c.non_spending_k != null ? fmtScaledEur(c.non_spending_k * 1000, sd.year) : 'n/a')+'</div><div class="ds">Excluded from programme</div></div>' +
            '<div class="d-stat"><div class="dl">Personnel Instrument</div><div class="dv">'+esc(c.personnel_k != null ? fmtScaledEur(c.personnel_k * 1000, sd.year) : 'not published')+'</div><div class="ds">'+(persShare ? persShare + ' of chapter programme' : 'No personnel row')+'</div></div>' +
            '<div class="d-stat"><div class="dl">Rekenkamer Titles</div><div class="dv">'+esc(NF.format(c.rk_attachments))+'</div><div class="ds">Title-vocabulary attachments</div></div>' +
          '</div>' +
          trajHtml + rkVerdictHtml + breakHtml + vwsNote + outHtml;

        arr(el.querySelectorAll('.art-tab[data-bmode]')).forEach(function(b){
          b.addEventListener('click', function(){
            dossierBreakMode = b.getAttribute('data-bmode');
            renderStateDossier(code, CH, sd);
          });
        });

        var cmpToggle = document.getElementById('state-cmp-toggle');
        if (cmpToggle) {
          cmpToggle.addEventListener('click', function(){
            var idx = compareChs.indexOf(code);
            if (idx >= 0) compareChs.splice(idx, 1);
            else {
              if (compareChs.length >= 4) compareChs.shift();
              compareChs.push(code);
            }
            refreshStateExplorer();
          });
        }
      }

      function renderStateShifts(){
        var rowsEl = document.getElementById('state-shift-rows');
        var newEl = document.getElementById('state-shift-new');
        var noteEl = document.getElementById('state-shift-note');
        if (!rowsEl || !trajSeries) return;

        var parts = activeShiftKey.split(':');
        var k1 = parts[0], k2 = parts[1];
        var s1 = trajSeries[k1], s2 = trajSeries[k2];
        if (!s1 || !s2) return;

        var m1 = {}, m2 = {};
        (s1.chapters || []).forEach(function(c){ m1[c.chapter] = c; });
        (s2.chapters || []).forEach(function(c){ m2[c.chapter] = c; });

        var comparable = [], noBaseline = [];
        var allCodes = Object.keys(m1).concat(Object.keys(m2)).filter(function(v, i, a){ return a.indexOf(v) === i; });
        allCodes.forEach(function(code){
          var a = m1[code], b = m2[code];
          var abbr = CH_ACRONYM[code] || code;
          var name = (b && b.name) || (a && a.name) || code;
          if (!a || !b) {
            if (b && b.spending_k > 0) {
              noBaseline.push({ code: code, abbr: abbr, name: name, val_k: b.spending_k });
            }
            return;
          }
          var delta = (b.spending_k || 0) - (a.spending_k || 0);
          if (Math.abs(delta) < 1000) return; // < €1m noise
          var pctChg = a.spending_k > 0 ? (100 * delta / a.spending_k) : null;
          comparable.push({ code: code, abbr: abbr, name: name, v1: a.spending_k, v2: b.spending_k, delta: delta, pct: pctChg });
        });

        comparable.sort(function(x, y){ return y.delta - x.delta; });
        var maxAbs = Math.max.apply(null, comparable.map(function(r){ return Math.abs(r.delta); }).concat([1]));

        if (noteEl) {
          var isOwb = s2.fase === 'OWB';
          noteEl.innerHTML = 'Comparing <b>' + s1.year + ' ' + s1.fase + '</b> → <b>' + s2.year + ' ' + s2.fase + '</b> (same phase; ' +
            (isOwb ? 'proposed budget plans, not realised expenditure' : 'realised annual accounts') +
            '). Chapters absent in ' + s1.year + ' are listed separately below rather than treated as € 0. Click any row to open its dossier.';
        }

        rowsEl.innerHTML = comparable.map(function(r){
          var w = Math.max(2, (Math.abs(r.delta) / maxAbs) * 100);
          var isPos = r.delta >= 0;
          var sign = isPos ? '+' : '−';
          var valTxt = sign + fmtScaledEur(Math.abs(r.delta) * 1000, s2.year);
          var tip = r.abbr + ' (' + r.code + ') — ' + r.name + '\n' +
                    s1.year + ' ' + s1.fase + ': ' + fmtEurCompact(r.v1 * 1000) + '\n' +
                    s2.year + ' ' + s2.fase + ': ' + fmtEurCompact(r.v2 * 1000) + '\n' +
                    'Change: ' + sign + fmtEurCompact(Math.abs(r.delta) * 1000) + (r.pct != null ? ' (' + (isPos ? '+' : '') + r.pct.toFixed(1) + '%)' : '');
          return '<div class="srow" data-scode="'+esc(r.code)+'" data-tip="'+esc(tip)+'">' +
            '<div class="srow-lbl">'+esc(r.abbr)+'<span>'+esc(r.code)+'</span></div>' +
            '<div class="srow-neg">'+(isPos ? '' : '<div class="sbar-neg" style="width:'+w.toFixed(1)+'%"></div>')+'</div>' +
            '<div class="srow-axis"></div>' +
            '<div class="srow-pos">'+(isPos ? '<div class="sbar-pos" style="width:'+w.toFixed(1)+'%"></div>' : '')+'</div>' +
            '<div class="srow-val '+(isPos?'pos':'neg')+'">'+esc(valTxt)+'</div>' +
          '</div>';
        }).join('');

        arr(rowsEl.querySelectorAll('.srow[data-scode]')).forEach(function(row){
          row.addEventListener('click', function(){
            selectedCh = row.getAttribute('data-scode');
            refreshStateExplorer();
            var dEl = document.getElementById('state-dossier');
            if (dEl && typeof dEl.scrollIntoView === 'function') dEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        });

        if (newEl) {
          if (noBaseline.length) {
            noBaseline.sort(function(a,b){ return b.val_k - a.val_k; });
            newEl.innerHTML = '<span>New or no ' + s1.year + ' ' + s1.fase + ' baseline:</span>' +
              noBaseline.map(function(nb){
                return '<span class="shift-new-pill" title="'+esc(nb.name)+'"><b>'+esc(nb.abbr)+'</b> ('+esc(nb.code)+'): '+esc(fmtScaledEur(nb.val_k * 1000, s2.year))+'</span>';
              }).join('');
          } else {
            newEl.innerHTML = '';
          }
        }
      }

      function renderStateCompare(CH, sd){
        var pickerEl = document.getElementById('state-compare-picker');
        var gridEl = document.getElementById('state-compare-grid');
        var nat = sd.national || sp;
        var allOpts = Object.keys(CH).sort(function(a,b){ return CH[b].spending_k - CH[a].spending_k; }).map(function(code){
          var c = CH[code];
          return { id: code, label: c.abbr + ' (' + code + ')', title: c.name };
        });
        if (pickerEl) {
          pickerEl.innerHTML = '<span class="compare-picker-lbl">Toggle (up to 4):</span>' +
            allOpts.map(function(o){
              var on = compareChs.indexOf(o.id) >= 0;
              return '<button type="button" class="cmp-chip'+(on?' active':'')+'" data-cid="'+esc(o.id)+'" title="'+esc(o.title)+'">'+esc(o.label)+'</button>';
            }).join('');
          arr(pickerEl.querySelectorAll('.cmp-chip[data-cid]')).forEach(function(b){
            b.addEventListener('click', function(){
              var id = b.getAttribute('data-cid');
              var idx = compareChs.indexOf(id);
              if (idx >= 0) compareChs.splice(idx, 1);
              else { if (compareChs.length >= 4) compareChs.shift(); compareChs.push(id); }
              refreshStateExplorer();
            });
          });
        }
        if (!gridEl) return;
        var cols = compareChs.filter(function(code){ return CH[code]; }).map(function(code){
          var c = CH[code];
          return { id: code, title: c.abbr + ' (Ch. ' + c.code + ')', sub: c.name, c: c };
        });
        if (!cols.length) {
          gridEl.innerHTML = '<p class="panelnote" style="margin:4px 0 0">Click any ministry chip above, pick a preset, or click <b>+ Compare</b> in a dossier to compare up to 4 chapters side by side.</p>';
          return;
        }
        var rows = [
          { label: sd.year + ' ' + sd.fase + ' Programme', num: function(x){ return x.c.spending_k; }, fmt: function(x){ return fmtScaledEur(x.c.spending_k * 1000, sd.year); } },
          { label: 'Share of National', num: function(x){ return nat.programme_k ? (100 * x.c.spending_k / nat.programme_k) : null; }, fmt: function(x){ return nat.programme_k ? fmtPct(100 * x.c.spending_k / nat.programme_k, 1) : 'n/a'; } },
          { label: 'Financial & Transfers', num: function(x){ return x.c.non_spending_k; }, fmt: function(x){ return x.c.non_spending_k != null ? fmtScaledEur(x.c.non_spending_k * 1000, sd.year) : 'n/a'; } },
          { label: 'Personnel Instrument', num: function(x){ return x.c.personnel_k; }, fmt: function(x){ return x.c.personnel_k != null ? fmtScaledEur(x.c.personnel_k * 1000, sd.year) : 'not published'; } },
          { label: 'Outside-Appropriation', num: function(x){ return x.c.outside_k; }, fmt: function(x){ return x.c.outside_k > 0 ? fmtScaledEur(x.c.outside_k * 1000, 2024) : 'none'; } },
          { label: 'Rekenkamer Attachments', num: function(x){ return x.c.rk_attachments; }, fmt: function(x){ return NF.format(x.c.rk_attachments); } }
        ];
        var thead = '<thead><tr><th class="cmp-metric-col">Metric</th>' + cols.map(function(col){
          return '<th><div class="cmp-col-title">' +
            '<strong style="cursor:pointer" data-insp="'+esc(col.id)+'" title="Open dossier">'+esc(col.title)+'</strong>' +
            '<button type="button" class="cmp-rm" data-rm="'+esc(col.id)+'" title="Remove">&times;</button>' +
          '</div><div class="cmp-col-sub">'+esc(col.sub)+'</div></th>';
        }).join('') + '</tr></thead>';
        var tbody = '<tbody>' + rows.map(function(row){
          var vals = cols.map(function(col){ return row.num(col); });
          var posVals = vals.filter(function(v){ return v != null && v > 0; });
          var maxV = posVals.length ? Math.max.apply(null, posVals) : 0;
          return '<tr><td class="cmp-m">'+esc(row.label)+'</td>' + cols.map(function(col, idx){
            var v = vals[idx];
            var isBest = maxV > 0 && v != null && v === maxV && posVals.length > 1;
            var pctW = (maxV > 0 && v != null && v > 0) ? Math.max(3, (v / maxV) * 100) : 0;
            return '<td>' +
              '<div class="cmp-cell-val'+(isBest?' best':'')+'"><span>'+esc(row.fmt(col))+'</span></div>' +
              (maxV > 0 ? '<div class="cmp-bar-track"><div class="cmp-bar-fill" style="width:'+pctW.toFixed(1)+'%"></div></div>' : '') +
            '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody>';
        gridEl.innerHTML = '<table class="cmp-table">' + thead + tbody + '</table>';
        arr(gridEl.querySelectorAll('.cmp-rm[data-rm]')).forEach(function(b){
          b.addEventListener('click', function(){
            compareChs = compareChs.filter(function(x){ return x !== b.getAttribute('data-rm'); });
            refreshStateExplorer();
          });
        });
        arr(gridEl.querySelectorAll('[data-insp]')).forEach(function(el){
          el.addEventListener('click', function(){
            selectedCh = el.getAttribute('data-insp');
            refreshStateExplorer();
          });
        });
      }

      function syncStateUrl(){
        if (typeof window === 'undefined' || !window.history || !window.history.replaceState) return;
        try {
          var u = new URL(window.location.href);
          u.searchParams.set('year', activeSKey);
          u.searchParams.set('ch', selectedCh);
          if (unitMode !== 'total') u.searchParams.set('unit', unitMode); else u.searchParams.delete('unit');
          if (stateMetric !== 'spending') u.searchParams.set('metric', stateMetric); else u.searchParams.delete('metric');
          if (compareChs.length) u.searchParams.set('cmp', compareChs.join(',')); else u.searchParams.delete('cmp');
          window.history.replaceState(null, '', u.toString());
        } catch (e) {}
      }

      function refreshStateExplorer(){
        var built = buildChapterMap(activeSKey);
        var sd = built.sd, CH = built.map;
        arr(document.querySelectorAll('#state-year-pills .ypill')).forEach(function(x){
          x.classList.toggle('active', x.getAttribute('data-skey') === activeSKey);
        });
        arr(document.querySelectorAll('#state-unit-pills .upill')).forEach(function(x){
          x.classList.toggle('active', x.getAttribute('data-unit') === unitMode);
        });
        arr(document.querySelectorAll('#state-metric-pills .mpill')).forEach(function(x){
          x.classList.toggle('active', x.getAttribute('data-metric') === stateMetric);
        });
        renderStateKPIs(sd);
        var items = buildStateBubbleItems(CH, sd);
        if (!items.some(function(x){ return x.id === selectedCh; }) && items.length) {
          selectedCh = items[0].id;
        }
        var packed = packCircles(items);
        renderBubbleSVG(document.getElementById('state-bubbles'), packed, selectedCh, compareChs, function(id){
          selectedCh = id;
          refreshStateExplorer();
        });
        var pills = document.getElementById('state-pills');
        if (pills) {
          pills.innerHTML = items.sort(function(a,b){ return b.value - a.value; }).map(function(it){
            var cls = 'bpill' + (it.id === selectedCh ? ' selected' : '') + (compareChs.indexOf(it.id) >= 0 ? ' in-compare' : '');
            return '<button type="button" class="'+cls+'" data-cid="'+esc(it.id)+'" title="'+esc(it.label)+'">'+esc(it.abbr)+'<span class="bp-code">'+esc(it.id)+'</span></button>';
          }).join('');
          arr(pills.querySelectorAll('.bpill[data-cid]')).forEach(function(b){
            b.addEventListener('click', function(){
              selectedCh = b.getAttribute('data-cid');
              refreshStateExplorer();
            });
          });
        }
        renderStateDossier(selectedCh, CH, sd);
        renderStateCompare(CH, sd);
        renderStateShifts();
        syncStateUrl();
      }

      arr(document.querySelectorAll('#state-year-pills .ypill')).forEach(function(b){
        b.addEventListener('click', function(){
          activeSKey = b.getAttribute('data-skey');
          refreshStateExplorer();
        });
      });
      arr(document.querySelectorAll('#state-unit-pills .upill')).forEach(function(b){
        b.addEventListener('click', function(){
          unitMode = b.getAttribute('data-unit');
          refreshStateExplorer();
        });
      });
      arr(document.querySelectorAll('#state-metric-pills .mpill')).forEach(function(b){
        b.addEventListener('click', function(){
          stateMetric = b.getAttribute('data-metric');
          refreshStateExplorer();
        });
      });
      arr(document.querySelectorAll('#state-shift-pills .mpill')).forEach(function(b){
        b.addEventListener('click', function(){
          activeShiftKey = b.getAttribute('data-shift');
          arr(document.querySelectorAll('#state-shift-pills .mpill')).forEach(function(x){ x.classList.toggle('active', x === b); });
          renderStateShifts();
        });
      });
      arr(document.querySelectorAll('#state-compare-presets .preset-btn')).forEach(function(b){
        b.addEventListener('click', function(){
          var pr = b.getAttribute('data-preset');
          var built = buildChapterMap(activeSKey);
          compareChs = pr === 'clear' ? [] : pr.split(',').filter(function(x){ return built.map[x]; });
          refreshStateExplorer();
        });
      });

      refreshStateExplorer();

      // ------------------------------------------------------------------------------------
      // Revenue & Taxes + Who Gives & Who Takes in Society (CBS 84120NED & 84493NED)
      // ------------------------------------------------------------------------------------
      var REV = S.revenue || null;
      if (REV && REV.taxes && REV.society) {
        var PILLAR_COLORS = {
          social_premiums: '#2f6c6d',
          consumption_green: '#a8823f',
          labour_income: '#9a2c25',
          corporate_capital: '#4a5568',
          local_other: '#7c6f64'
        };
        var revUrl = (typeof window !== 'undefined' && window.location) ? new URLSearchParams(window.location.search || '') : null;
        var revYear = (revUrl && revUrl.get('rev_year') && REV.taxes.by_year[revUrl.get('rev_year')])
          ? revUrl.get('rev_year')
          : String(REV.taxes.latest_year || 2025);
        var revUnit = (revUrl && ['total','capita','household'].indexOf(revUrl.get('unit')) >= 0) ? revUrl.get('unit') : 'total';
        var revPillar = 'all';
        var revSlice = (revUrl && REV.society.slices[revUrl.get('rev_slice')]) ? revUrl.get('rev_slice') : 'income_deciles';
        var revScale = (revUrl && ['hh','total'].indexOf(revUrl.get('rev_scale')) >= 0) ? revUrl.get('rev_scale') : 'hh';
        var revSocYear = (revUrl && revUrl.get('soc_year') && REV.society.by_year && REV.society.by_year[revUrl.get('soc_year')])
          ? revUrl.get('soc_year')
          : String(REV.society.year || 2024);
        var revSocCmp = (revUrl && revUrl.get('soc_cmp') && (revUrl.get('soc_cmp') === 'none' || (REV.society.by_year && REV.society.by_year[revUrl.get('soc_cmp')])))
          ? revUrl.get('soc_cmp')
          : 'none';
        var revSelectedKey = null;
        var revSocYears = ((REV.society.years && REV.society.years.length) ? REV.society.years : Object.keys(REV.society.by_year || {}))
          .map(String).sort(function(a, b){ return Number(b) - Number(a); });
        (function buildSocYearPills(){
          var box = document.getElementById('rev-soc-year');
          if (!box) return;
          revSocYears.forEach(function(y){
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'ypill';
            b.setAttribute('data-syear', y);
            b.textContent = y;
            box.appendChild(b);
          });
        })();

        function isRevNl(){ return document.documentElement && document.documentElement.lang === 'nl'; }
        function revPopFor(yr){
          var pop = S.population && S.population.by_year;
          if (!pop) return { residents: 18044027, households: 8430000 };
          var y = String(yr);
          return pop[y] || pop['2025'] || pop['2024'] || { residents: 18044027, households: 8430000 };
        }
        function fmtRevMoney(mln, yr, u){
          if (mln == null || !isFinite(mln)) return '—';
          var eur = mln * 1e6;
          if (u === 'capita') {
            var p = revPopFor(yr);
            var v = eur / (p.residents || 18044027);
            return '€\u00A0' + Math.round(v).toLocaleString('en-US');
          }
          if (u === 'household') {
            var p2 = revPopFor(yr);
            var v2 = eur / (p2.households || 8430000);
            return '€\u00A0' + Math.round(v2).toLocaleString('en-US');
          }
          return fmtEurCompact(eur);
        }
        function fmtEurShort(v){
          var sign = v < 0 ? '−' : (v > 0 ? '+' : '');
          var av = Math.abs(v);
          if (av >= 1000) return sign + '€\u00A0' + (av / 1000).toFixed(1) + 'k';
          return sign + '€\u00A0' + Math.round(av);
        }
        function fmtBnSigned(mln){
          var sign = mln < 0 ? '−' : (mln > 0 ? '+' : '');
          var av = Math.abs(mln);
          if (av >= 1000) return sign + '€\u00A0' + (av / 1000).toFixed(1) + '\u00A0bn';
          return sign + '€\u00A0' + Math.round(av) + '\u00A0m';
        }
        function fmtRevExact(v){
          var sign = v < 0 ? '−' : '';
          return sign + '€\u00A0' + Math.round(Math.abs(v)).toLocaleString('en-US');
        }

        function syncRevUrl(){
          if (typeof window === 'undefined' || !window.history || !window.history.replaceState) return;
          try {
            var u = new URL(window.location.href);
            if (revYear !== String(REV.taxes.latest_year || 2025)) u.searchParams.set('rev_year', revYear); else u.searchParams.delete('rev_year');
            if (revSlice !== 'income_deciles') u.searchParams.set('rev_slice', revSlice); else u.searchParams.delete('rev_slice');
            if (revScale !== 'hh') u.searchParams.set('rev_scale', revScale); else u.searchParams.delete('rev_scale');
            if (revSocYear !== String(REV.society.year || 2024)) u.searchParams.set('soc_year', revSocYear); else u.searchParams.delete('soc_year');
            if (revSocCmp !== 'none') u.searchParams.set('soc_cmp', revSocCmp); else u.searchParams.delete('soc_cmp');
            if (typeof revOrigYear !== 'undefined') {
              if (revOrigYear !== String(OLD.year || '')) u.searchParams.set('orig_year', revOrigYear); else u.searchParams.delete('orig_year');
              if (revOrigCmp !== 'none') u.searchParams.set('orig_cmp', revOrigCmp); else u.searchParams.delete('orig_cmp');
              if (revOrigGen !== 'total') u.searchParams.set('orig_gen', revOrigGen); else u.searchParams.delete('orig_gen');
            }
            window.history.replaceState(null, '', u.toString());
          } catch (e) {}
        }

        function renderRevenueKPIs(){
          var el = document.getElementById('rev-kpis');
          if (!el) return;
          var nl = isRevNl();
          var yd = REV.taxes.by_year[revYear];
          var y20 = REV.taxes.by_year['2020'];
          if (!yd) return;
          var unitSub = revUnit === 'capita'
            ? (nl ? 'per inwoner' : 'per resident')
            : (revUnit === 'household' ? (nl ? 'per huishouden' : 'per household') : (nl ? 'alle overheidslagen' : 'all government layers'));
          var growthPct = (y20 && y20.total_m) ? ((yd.total_m - y20.total_m) / y20.total_m * 100) : null;
          var topItem = REV.taxes.items[0];
          var topVal = topItem ? (topItem.by_year_m[revYear] || 0) : 0;
          var taxShare = yd.total_m ? (100 * yd.taxes_m / yd.total_m) : 0;
          var premShare = yd.total_m ? (100 * yd.premiums_m / yd.total_m) : 0;

          el.innerHTML =
            '<div class="kpi">' +
              '<div class="kpi-l">' + esc(nl ? ('Totaal belastingen & premies (' + revYear + ')') : ('Total taxes & statutory premiums (' + revYear + ')')) + '</div>' +
              '<div class="kpi-v">' + esc(fmtRevMoney(yd.total_m, revYear, revUnit)) + '</div>' +
              '<div class="kpi-s">' + esc(unitSub + (growthPct != null && revYear !== '2020' ? (' · ' + (growthPct >= 0 ? '+' : '') + growthPct.toFixed(1) + '% vs 2020') : '')) + '</div>' +
            '</div>' +
            '<div class="kpi">' +
              '<div class="kpi-l">' + esc(nl ? 'Belastingen (Rijk + lokaal)' : 'Taxes (central + local)') + '</div>' +
              '<div class="kpi-v">' + esc(fmtRevMoney(yd.taxes_m, revYear, revUnit)) + '</div>' +
              '<div class="kpi-s">' + esc(taxShare.toFixed(1) + '% ' + (nl ? 'van totaal' : 'of total revenue')) + '</div>' +
            '</div>' +
            '<div class="kpi">' +
              '<div class="kpi-l">' + esc(nl ? 'Wettelijke sociale premies' : 'Statutory social premiums') + '</div>' +
              '<div class="kpi-v">' + esc(fmtRevMoney(yd.premiums_m, revYear, revUnit)) + '</div>' +
              '<div class="kpi-s">' + esc(premShare.toFixed(1) + '% ' + (nl ? 'van totaal (Zvw, WIA, AOW, Wlz, WW)' : 'of total (Zvw, WIA, AOW, Wlz, WW)')) + '</div>' +
            '</div>' +
            '<div class="kpi">' +
              '<div class="kpi-l">' + esc(nl ? 'Grootste enkele bron' : 'Single largest source') + '</div>' +
              '<div class="kpi-v">' + esc(fmtRevMoney(topVal, revYear, revUnit)) + '</div>' +
              '<div class="kpi-s">' + esc(topItem ? (nl ? topItem.nl : topItem.en) : '—') + '</div>' +
            '</div>';

          var brEl = document.getElementById('rev-inout-bridge');
          if (brEl) {
            var sp25 = (S.trajectory && S.trajectory.series && S.trajectory.series['2025_JV'] && S.trajectory.series['2025_JV'].national)
              ? (S.trajectory.series['2025_JV'].national.programme_k / 1000) : 341000;
            brEl.innerHTML =
              '<div class="rev-bridge-col">' +
                '<span class="rev-bridge-tag in">' + esc(nl ? 'Geld IN · hele overheid (' + revYear + ')' : 'Money IN · all government (' + revYear + ')') + '</span>' +
                '<strong>' + esc(fmtRevMoney(yd.total_m, revYear, revUnit)) + '</strong>' +
                esc(nl ? 'Alle belastingen (€ ' + (yd.taxes_m/1000).toFixed(0) + ' mld) + wettelijke premies (€ ' + (yd.premiums_m/1000).toFixed(0) + ' mld) over Rijk, fondsen, gemeenten & waterschappen.' : 'All taxes (€ ' + (yd.taxes_m/1000).toFixed(0) + ' bn) + statutory premiums (€ ' + (yd.premiums_m/1000).toFixed(0) + ' bn) across central, funds, municipalities & water boards.') +
              '</div>' +
              '<div class="rev-bridge-col">' +
                '<span class="rev-bridge-tag out">' + esc(nl ? 'Geld UIT · Rijksbegroting (2025 JV)' : 'Money OUT · Central budget (2025 JV)') + '</span>' +
                '<strong>' + esc(fmtRevMoney(sp25, '2025', revUnit)) + '</strong>' +
                esc(nl ? 'Centrale programma-uitgaven van ministeries (zie tab “Ontdek ministeries”). Dit is het deel dat via de Tweede Kamer wordt begroot.' : 'Central ministry programme spending (see “Explore Ministries” tab) — the share appropriated directly by Parliament.') +
              '</div>' +
              '<div class="rev-bridge-col">' +
                '<span class="rev-bridge-tag fund">' + esc(nl ? 'Buiten de begroting · sociale fondsen' : 'Off-budget · social security funds') + '</span>' +
                '<strong>' + esc(fmtRevMoney(yd.premiums_m, revYear, revUnit)) + '</strong>' +
                esc(nl ? 'Wettelijke premies (Zvw, WIA, AOW, Wlz, WW) financieren zorg en uitkeringen via aparte fondsen — daarom zie je ze bij “Buiten de begroting”.' : 'Statutory premiums (Zvw, WIA, AOW, Wlz, WW) fund healthcare & social security through dedicated off-budget funds (see “Outside Appropriation”).') +
              '</div>';
          }
        }

        function renderPillarBar(){
          var barEl = document.getElementById('rev-pillar-bar');
          var legEl = document.getElementById('rev-pillar-legend');
          if (!barEl || !legEl) return;
          var nl = isRevNl();
          var yd = REV.taxes.by_year[revYear];
          if (!yd) return;
          var tot = yd.total_m || 1;

          barEl.innerHTML = REV.taxes.pillars.map(function(p){
            var v = yd.pillars_m[p.id] || 0;
            var pct = (100 * v / tot);
            var dim = (revPillar !== 'all' && revPillar !== p.id) ? ' dim' : '';
            var lbl = nl ? p.nl : p.en;
            return '<button type="button" class="rev-pseg' + dim + '" data-pclick="' + esc(p.id) + '" style="width:' + pct.toFixed(2) + '%;background:' + PILLAR_COLORS[p.id] + '" title="' + esc(lbl + ': ' + fmtRevMoney(v, revYear, revUnit) + ' (' + pct.toFixed(1) + '%)') + '">' +
              (pct >= 9 ? (pct.toFixed(0) + '%') : '') +
            '</button>';
          }).join('');

          legEl.innerHTML = REV.taxes.pillars.map(function(p){
            var v = yd.pillars_m[p.id] || 0;
            var pct = (100 * v / tot);
            var act = (revPillar === p.id) ? ' active' : '';
            var lbl = nl ? p.nl : p.en;
            return '<button type="button" class="rev-pleg-item' + act + '" data-pclick="' + esc(p.id) + '">' +
              '<span class="rev-pleg-dot" style="background:' + PILLAR_COLORS[p.id] + '"></span>' +
              '<span class="rev-pleg-txt">' +
                '<div class="rev-pleg-name">' + esc(lbl) + '</div>' +
                '<div class="rev-pleg-val">' + esc(fmtRevMoney(v, revYear, revUnit)) + '<span>' + pct.toFixed(1) + '%</span></div>' +
              '</span>' +
            '</button>';
          }).join('');

          arr(document.querySelectorAll('[data-pclick]')).forEach(function(b){
            b.addEventListener('click', function(){
              var pid = b.getAttribute('data-pclick');
              revPillar = (revPillar === pid) ? 'all' : pid;
              renderRevenue();
            });
          });
        }

        function renderTrendSVG(){
          var el = document.getElementById('rev-trend-chart');
          if (!el) return;
          var nl = isRevNl();
          var yrs = REV.taxes.years;
          var W = 520, H = 230, ml = 46, mr = 18, mt = 14, mb = 28;
          var pw = W - ml - mr, ph = H - mt - mb;
          var maxV = 0;
          yrs.forEach(function(y){
            var yd = REV.taxes.by_year[String(y)];
            if (!yd) return;
            REV.taxes.pillars.forEach(function(p){
              var v = (yd.pillars_m[p.id] || 0) / 1000;
              if (v > maxV) maxV = v;
            });
          });
          maxV = Math.ceil(maxV / 25) * 25;
          function xAt(i){ return ml + (yrs.length > 1 ? (i / (yrs.length - 1)) * pw : pw / 2); }
          function yAt(v){ return mt + ph - (v / maxV) * ph; }

          var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(nl ? 'Ontwikkeling overheidsinkomsten 2020-2025' : 'Government revenue evolution 2020-2025') + '">';
          // Grid lines
          for (var g = 0; g <= maxV; g += 50) {
            var gy = yAt(g);
            svg += '<line x1="' + ml + '" y1="' + gy.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + gy.toFixed(1) + '" stroke="#e4e0d5" stroke-width="1"/>';
            svg += '<text x="' + (ml - 6) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="10" fill="#6b6f72">€' + g + 'bn</text>';
          }
          // Highlight active year vertical line
          var actIdx = yrs.indexOf(parseInt(revYear, 10));
          if (actIdx >= 0) {
            var ax = xAt(actIdx);
            svg += '<line x1="' + ax.toFixed(1) + '" y1="' + mt + '" x2="' + ax.toFixed(1) + '" y2="' + (H - mb) + '" stroke="#1f2326" stroke-width="1" stroke-dasharray="3,3" opacity="0.45"/>';
          }
          // X labels
          yrs.forEach(function(y, i){
            var x = xAt(i);
            var isCur = String(y) === revYear;
            svg += '<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-family="var(--num)" font-size="10.5" font-weight="' + (isCur ? '700' : '400') + '" fill="' + (isCur ? '#1f2326' : '#6b6f72') + '">' + y + '</text>';
          });
          // Pillar lines
          REV.taxes.pillars.forEach(function(p){
            var col = PILLAR_COLORS[p.id];
            var dim = (revPillar !== 'all' && revPillar !== p.id);
            var pts = yrs.map(function(y, i){
              var yd = REV.taxes.by_year[String(y)];
              var v = yd ? (yd.pillars_m[p.id] || 0) / 1000 : 0;
              return xAt(i).toFixed(1) + ',' + yAt(v).toFixed(1);
            });
            svg += '<polyline fill="none" stroke="' + col + '" stroke-width="' + (dim ? '1.2' : '2.4') + '" opacity="' + (dim ? '0.25' : '0.95') + '" points="' + pts.join(' ') + '"/>';
            yrs.forEach(function(y, i){
              var yd = REV.taxes.by_year[String(y)];
              var v = yd ? (yd.pillars_m[p.id] || 0) / 1000 : 0;
              var lbl = (nl ? p.nl : p.en) + ' (' + y + '): € ' + v.toFixed(1) + ' bn';
              svg += '<circle cx="' + xAt(i).toFixed(1) + '" cy="' + yAt(v).toFixed(1) + '" r="' + (String(y) === revYear ? '4' : '2.6') + '" fill="' + col + '" opacity="' + (dim ? '0.25' : '1') + '"><title>' + esc(lbl) + '</title></circle>';
            });
          });
          svg += '</svg>';
          el.innerHTML = svg;
        }

        function renderTopTaxBars(){
          var el = document.getElementById('rev-top-bars');
          var tag = document.getElementById('rev-top-year-tag');
          if (tag) tag.textContent = revYear;
          if (!el) return;
          var nl = isRevNl();
          var list = REV.taxes.items.filter(function(it){
            return revPillar === 'all' || it.pillar === revPillar;
          }).slice().sort(function(a, b){
            return (b.by_year_m[revYear] || 0) - (a.by_year_m[revYear] || 0);
          }).slice(0, 9);
          var maxV = list.length ? (list[0].by_year_m[revYear] || 1) : 1;
          el.innerHTML = list.map(function(it){
            var v = it.by_year_m[revYear] || 0;
            var pct = Math.max(2, (v / maxV) * 100);
            var col = PILLAR_COLORS[it.pillar] || '#4a5568';
            var name = nl ? it.nl : it.en;
            return '<div class="rev-tbar-row">' +
              '<div class="rev-tbar-lbl" title="' + esc(name) + '">' + esc(name) + '</div>' +
              '<div class="rev-tbar-track"><div class="rev-tbar-fill" style="width:' + pct.toFixed(1) + '%;background:' + col + '"></div></div>' +
              '<div class="rev-tbar-val">' + esc(fmtRevMoney(v, revYear, revUnit)) + '</div>' +
            '</div>';
          }).join('');
        }

        function renderTaxTable(){
          var el = document.getElementById('rev-tax-table');
          if (!el) return;
          var nl = isRevNl();
          var yd = REV.taxes.by_year[revYear];
          var tot = yd ? yd.total_m : 1;
          var pLabels = {};
          REV.taxes.pillars.forEach(function(p){ pLabels[p.id] = nl ? p.nl : p.en; });
          var rows = REV.taxes.items.filter(function(it){
            return revPillar === 'all' || it.pillar === revPillar;
          }).slice().sort(function(a, b){
            return (b.by_year_m[revYear] || 0) - (a.by_year_m[revYear] || 0);
          });

          var th = '<thead><tr>' +
            '<th>' + esc(nl ? 'Belasting / wettelijke premie' : 'Tax / statutory premium') + '</th>' +
            '<th>' + esc(nl ? 'Pijler' : 'Pillar') + '</th>' +
            '<th class="num">' + esc(revYear) + '</th>' +
            '<th class="num">' + esc(nl ? 'Aandeel' : 'Share') + '</th>' +
            '<th class="num">' + esc(nl ? 'vs. 2020' : 'vs. 2020') + '</th>' +
          '</tr></thead>';
          var tb = '<tbody>' + rows.map(function(it){
            var v = it.by_year_m[revYear] || 0;
            var v20 = it.by_year_m['2020'] || 0;
            var share = tot ? (100 * v / tot) : 0;
            var chg = (v20 > 0) ? ((v - v20) / v20 * 100) : null;
            var chgTxt = (chg == null || revYear === '2020') ? '—' : ((chg >= 0 ? '+' : '') + chg.toFixed(0) + '%');
            return '<tr>' +
              '<td>' + esc(nl ? it.nl : it.en) + '</td>' +
              '<td><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + PILLAR_COLORS[it.pillar] + ';margin-right:6px"></span>' + esc(pLabels[it.pillar] || it.pillar) + '</td>' +
              '<td class="num">' + esc(fmtRevMoney(v, revYear, revUnit)) + '</td>' +
              '<td class="num">' + share.toFixed(1) + '%</td>' +
              '<td class="num">' + esc(chgTxt) + '</td>' +
            '</tr>';
          }).join('') + '</tbody>';
          el.innerHTML = '<table>' + th + tb + '</table>';
        }

        function renderSocietySection(){
          var yrSlices = (REV.society.by_year && REV.society.by_year[revSocYear]) ? REV.society.by_year[revSocYear] : REV.society.slices;
          var groups = (yrSlices && yrSlices[revSlice]) || [];
          if (!groups.length) return;
          var hasCmp = (revSocCmp !== 'none' && revSocCmp !== revSocYear && REV.society.by_year && REV.society.by_year[revSocCmp] && REV.society.by_year[revSocCmp][revSlice]);
          var cmpMap = {};
          if (hasCmp) {
            REV.society.by_year[revSocCmp][revSlice].forEach(function(cg){ cmpMap[cg.key] = cg; });
          }
          if (!revSelectedKey || !groups.some(function(g){ return g.key === revSelectedKey; })) {
            revSelectedKey = (revSlice === 'income_deciles' || revSlice === 'wealth_deciles')
              ? groups[groups.length - 1].key
              : groups[0].key;
          }
          var nl = isRevNl();
          var isHH = (revScale === 'hh');

          // Key Takeaways 3-card strip (computed directly from active slice & year)
          var tkEl = document.getElementById('rev-soc-takeaways');
          if (tkEl) {
            var receivers = groups.filter(function(x){ return x.net_m < 0; });
            var contribs = groups.filter(function(x){ return x.net_m >= 0; });
            var totIncTax = groups.reduce(function(s, x){ return s + (x.gives.income_tax_m || 0); }, 0) || 1;
            var topContrib = groups.slice().sort(function(a, b){ return b.net_hh - a.net_hh; })[0];
            var topRecv = groups.slice().sort(function(a, b){ return a.net_hh - b.net_hh; })[0];
            var card1Val, card1Sub, card2Lbl, card2Val, card2Sub;
            if (revSlice === 'income_deciles') {
              var d10TaxPct = 100 * groups[9].gives.income_tax_m / totIncTax;
              var d910TaxPct = 100 * (groups[8].gives.income_tax_m + groups[9].gives.income_tax_m) / totIncTax;
              var firstPosIdx = groups.findIndex(function(x){ return x.net_m >= 0; });
              card1Val = firstPosIdx > 0
                ? ('D1–D' + firstPosIdx + (nl ? ' ontvangen · D' : ' net receivers · D') + (firstPosIdx + 1) + '–D10' + (nl ? ' betalen' : ' net payers'))
                : (nl ? 'Alle decielen dragen netto bij' : 'All deciles net payers');
              card1Sub = nl
                ? ('CBS ' + revSocYear + (hasCmp ? (' vs. ' + revSocCmp) : '') + ' · omslagpunt rond het ' + (firstPosIdx * 10) + 'e percentiel.')
                : ('CBS ' + revSocYear + (hasCmp ? (' vs. ' + revSocCmp) : '') + ' · crossover near the ' + (firstPosIdx * 10) + 'th percentile.');
              card2Lbl = nl ? ('Progressiviteit inkomstenbelasting (' + revSocYear + ')') : ('Income-tax concentration (' + revSocYear + ')');
              card2Val = d10TaxPct.toFixed(0) + '% ' + (nl ? 'door top 10%' : 'paid by top 10%');
              card2Sub = nl
                ? ('Top 20% (D9+D10) betaalt ' + d910TaxPct.toFixed(0) + '% van alle directe inkomstenbelasting (€ ' + ((groups[8].gives.income_tax_m + groups[9].gives.income_tax_m)/1000).toFixed(1) + ' mld).')
                : ('Top 20% (D9+D10) pays ' + d910TaxPct.toFixed(0) + '% of all direct income tax (€ ' + ((groups[8].gives.income_tax_m + groups[9].gives.income_tax_m)/1000).toFixed(1) + ' bn).');
            } else {
              card1Val = receivers.length + ' ' + (nl ? 'ontvangen · ' : 'receive · ') + contribs.length + ' ' + (nl ? 'dragen bij' : 'contribute');
              card1Sub = nl
                ? ('CBS ' + revSocYear + ' · netto ontvangers: ' + (receivers.length ? receivers.map(function(x){ return x.nl; }).join(', ') : 'geen'))
                : ('CBS ' + revSocYear + ' · net receivers: ' + (receivers.length ? receivers.map(function(x){ return x.en; }).join(', ') : 'none'));
              card2Lbl = nl ? 'Grootste netto bijdrager (per hh)' : 'Largest net contributor (per hh)';
              card2Val = (nl ? topContrib.nl : topContrib.en) + ' (' + fmtEurShort(topContrib.net_hh) + ')';
              card2Sub = nl
                ? ('Geeft ' + fmtRevExact(topContrib.gives.total_hh) + ' · ontvangt ' + fmtRevExact(topContrib.takes.total_hh) + ' per huishouden.')
                : ('Gives ' + fmtRevExact(topContrib.gives.total_hh) + ' · takes ' + fmtRevExact(topContrib.takes.total_hh) + ' per household.');
            }
            var card3Val = (nl ? topRecv.nl : topRecv.en) + ' (' + fmtEurShort(topRecv.net_hh) + ')';
            var card3Sub = nl
              ? ('Ontvangt ' + fmtRevExact(topRecv.takes.total_hh) + ' (AOW ' + fmtRevExact(topRecv.takes.aow_hh) + ', bijstand/kind ' + fmtRevExact(topRecv.takes.social_prov_hh) + ', toeslagen ' + fmtRevExact(topRecv.takes.allowances_hh) + ').')
              : ('Takes ' + fmtRevExact(topRecv.takes.total_hh) + ' (AOW ' + fmtRevExact(topRecv.takes.aow_hh) + ', assistance/child ' + fmtRevExact(topRecv.takes.social_prov_hh) + ', allowances ' + fmtRevExact(topRecv.takes.allowances_hh) + ').');

            tkEl.innerHTML =
              '<div class="rev-tk-card"><div class="rev-tk-lbl">' + esc(nl ? 'Omslagpunt (geeft vs. ontvangt)' : 'Crossover point (gives vs. takes)') + '</div><div class="rev-tk-val">' + esc(card1Val) + '</div><div class="rev-tk-sub">' + esc(card1Sub) + '</div></div>' +
              '<div class="rev-tk-card"><div class="rev-tk-lbl">' + esc(card2Lbl) + '</div><div class="rev-tk-val">' + esc(card2Val) + '</div><div class="rev-tk-sub">' + esc(card2Sub) + '</div></div>' +
              '<div class="rev-tk-card"><div class="rev-tk-lbl">' + esc(nl ? 'Grootste netto ontvanger (per hh)' : 'Largest net receiver (per hh)') + '</div><div class="rev-tk-val">' + esc(card3Val) + '</div><div class="rev-tk-sub">' + esc(card3Sub) + '</div></div>';
          }

          // Legend
          var legEl = document.getElementById('rev-society-legend');
          if (legEl) {
            legEl.innerHTML =
              '<span class="rev-sleg"><i style="background:#2f6c6d"></i>' + esc(nl ? 'AOW / Anw' : 'State pension (AOW)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#56999a"></i>' + esc(nl ? 'WW / WIA / Ziekte' : 'WW / WIA / Sickness') + '</span>' +
              '<span class="rev-sleg"><i style="background:#85b8b9"></i>' + esc(nl ? 'Bijstand, kinder- & studietoelage' : 'Assistance, child & student') + '</span>' +
              '<span class="rev-sleg"><i style="background:#b5d4d4"></i>' + esc(nl ? 'Huur- & zorgtoeslag' : 'Rent & health allowances') + '</span>' +
              '<span style="color:var(--rule)">|</span>' +
              '<span class="rev-sleg"><i style="background:#9a2c25"></i>' + esc(nl ? 'Inkomstenbelasting' : 'Income tax') + '</span>' +
              '<span class="rev-sleg"><i style="background:#c45c54"></i>' + esc(nl ? 'Sociale premies (AOW/WW/WIA)' : 'Social premiums (AOW/WW/WIA)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#de948d"></i>' + esc(nl ? 'Zorgpremies (Zvw + Wlz)' : 'Health premiums (Zvw + Wlz)') + '</span>' +
              '<span style="color:var(--rule)">|</span>' +
              '<span class="rev-sleg"><i class="diamond" style="background:#1f2326"></i>' + esc(nl ? ('Netto ' + revSocYear) : ('Net ' + revSocYear)) + '</span>' +
              (hasCmp ? '<span class="rev-sleg"><i class="diamond" style="background:#ffffff"></i>' + esc(nl ? ('Netto ' + revSocCmp) : ('Net ' + revSocCmp)) + '</span>' : '');
          }

          // Diverging Butterfly SVG
          var chartEl = document.getElementById('rev-society-chart');
          if (chartEl) {
            var rowH = 34;
            var maxLblChars = Math.max.apply(null, groups.map(function(g){ return (nl ? g.nl : g.en).length; }));
            var mt = 28, mb = 16, lblW = Math.max(152, Math.min(228, Math.round(maxLblChars * 6.8 + 18))), netW = hasCmp ? 148 : 86, padR = 10;
            var W = hasCmp ? 760 : 720;
            var chartW = W - lblW - netW - padR;
            var H = mt + groups.length * rowH + mb;

            var maxTake = 0, maxGive = 0;
            groups.forEach(function(g){
              var tk = isHH ? g.takes.total_hh : g.takes.total_m;
              var gv = isHH ? g.gives.total_hh : g.gives.total_m;
              if (tk > maxTake) maxTake = tk;
              if (gv > maxGive) maxGive = gv;
              if (hasCmp && cmpMap[g.key]) {
                var cg = cmpMap[g.key];
                var ctk = isHH ? cg.takes.total_hh : cg.takes.total_m;
                var cgv = isHH ? cg.gives.total_hh : cg.gives.total_m;
                if (ctk > maxTake) maxTake = ctk;
                if (cgv > maxGive) maxGive = cgv;
              }
            });
            var totalMax = Math.max(maxTake + maxGive, 1);
            var takeFrac = Math.max(0.24, Math.min(0.62, maxTake / totalMax));
            var zeroX = lblW + chartW * takeFrac;
            var pxPerUnit = (chartW - 16) / totalMax;

            var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(nl ? ('Wie geeft en wie ontvangt in Nederland (CBS ' + revSocYear + ')') : ('Who gives and who takes in Dutch society (CBS ' + revSocYear + ')')) + '">';
            svg += '<text x="' + (zeroX - 8).toFixed(1) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10.5" font-weight="700" fill="#2f6c6d">← ' + esc(nl ? 'ONTVANGT' : 'TAKES') + '</text>';
            svg += '<text x="' + (zeroX + 8).toFixed(1) + '" y="16" text-anchor="start" font-family="var(--sans)" font-size="10.5" font-weight="700" fill="#9a2c25">' + esc(nl ? 'GEEFT' : 'GIVES') + ' →</text>';
            if (hasCmp) {
              svg += '<text x="' + (W - padR - 68).toFixed(1) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc(revSocYear) + '</text>';
              svg += '<text x="' + (W - padR).toFixed(1) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">Δ vs ' + esc(revSocCmp) + '</text>';
            } else {
              svg += '<text x="' + (W - padR).toFixed(1) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc(nl ? 'NETTO' : 'NET') + '</text>';
            }

            svg += '<line x1="' + zeroX.toFixed(1) + '" y1="' + (mt - 4) + '" x2="' + zeroX.toFixed(1) + '" y2="' + (H - mb + 4) + '" stroke="#1f2326" stroke-width="1.2" opacity="0.6"/>';

            groups.forEach(function(g, idx){
              var y = mt + idx * rowH;
              var cy = y + rowH / 2;
              var isSel = g.key === revSelectedKey;
              var lbl = nl ? g.nl : g.en;
              var cg = hasCmp ? cmpMap[g.key] : null;

              var tkAow = isHH ? g.takes.aow_hh : g.takes.aow_m;
              var tkIns = isHH ? g.takes.ins_ben_hh : g.takes.ins_ben_m;
              var tkSoc = isHH ? g.takes.social_prov_hh : g.takes.social_prov_m;
              var tkAll = isHH ? g.takes.allowances_hh : g.takes.allowances_m;

              var gvTax = isHH ? g.gives.income_tax_hh : g.gives.income_tax_m;
              var gvSoc = isHH ? g.gives.social_prem_hh : g.gives.social_prem_m;
              var gvHlt = isHH ? g.gives.health_prem_hh : g.gives.health_prem_m;

              var netVal = isHH ? g.net_hh : g.net_m;
              var netTxt = isHH ? fmtEurShort(netVal) : fmtBnSigned(netVal);
              var netColor = netVal >= 0 ? '#9a2c25' : '#2f6c6d';

              svg += '<g class="rev-soc-row' + (isSel ? ' selected' : '') + '" data-rgrp="' + esc(g.key) + '">';
              svg += '<rect class="rev-row-bg" x="0" y="' + (y + 1) + '" width="' + W + '" height="' + (rowH - 2) + '" rx="4" fill="' + (isSel ? '#ede8d8' : 'transparent') + '"/>';
              svg += '<text x="6" y="' + (cy + 4).toFixed(1) + '" font-family="var(--sans)" font-size="11.5" font-weight="' + (isSel ? '700' : '500') + '" fill="#1f2326">' + esc(lbl) + '</text>';

              // Left stacked bars (Takes)
              var curL = zeroX;
              [
                [tkAow, '#2f6c6d'],
                [tkIns, '#56999a'],
                [tkSoc, '#85b8b9'],
                [tkAll, '#b5d4d4']
              ].forEach(function(seg){
                var w = Math.max(0, seg[0] * pxPerUnit);
                if (w > 0.3) {
                  curL -= w;
                  svg += '<rect x="' + curL.toFixed(1) + '" y="' + (y + 8) + '" width="' + w.toFixed(1) + '" height="18" fill="' + seg[1] + '"/>';
                }
              });

              // Right stacked bars (Gives)
              var curR = zeroX;
              [
                [gvTax, '#9a2c25'],
                [gvSoc, '#c45c54'],
                [gvHlt, '#de948d']
              ].forEach(function(seg){
                var w = Math.max(0, seg[0] * pxPerUnit);
                if (w > 0.3) {
                  svg += '<rect x="' + curR.toFixed(1) + '" y="' + (y + 8) + '" width="' + w.toFixed(1) + '" height="18" fill="' + seg[1] + '"/>';
                  curR += w;
                }
              });

              // Active year net diamond + optional comparison-year hollow diamond & shift connector
              var nx = zeroX + netVal * pxPerUnit;
              if (cg) {
                var cNet = isHH ? cg.net_hh : cg.net_m;
                var cnx = zeroX + cNet * pxPerUnit;
                svg += '<line x1="' + cnx.toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + nx.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="#1f2326" stroke-width="1.6" stroke-dasharray="2,2" opacity="0.75"/>';
                svg += '<polygon points="' + cnx.toFixed(1) + ',' + (cy - 5).toFixed(1) + ' ' + (cnx + 5).toFixed(1) + ',' + cy.toFixed(1) + ' ' + cnx.toFixed(1) + ',' + (cy + 5).toFixed(1) + ' ' + (cnx - 5).toFixed(1) + ',' + cy.toFixed(1) + '" fill="#ffffff" stroke="#1f2326" stroke-width="1.5"/>';
              }
              svg += '<polygon points="' + nx.toFixed(1) + ',' + (cy - 6).toFixed(1) + ' ' + (nx + 6).toFixed(1) + ',' + cy.toFixed(1) + ' ' + nx.toFixed(1) + ',' + (cy + 6).toFixed(1) + ' ' + (nx - 6).toFixed(1) + ',' + cy.toFixed(1) + '" fill="#1f2326" stroke="#ffffff" stroke-width="1.5"/>';

              if (cg) {
                var dNet = netVal - (isHH ? cg.net_hh : cg.net_m);
                var dTxt = isHH ? fmtEurShort(dNet) : fmtBnSigned(dNet);
                var dCol = dNet >= 0 ? '#9a2c25' : '#2f6c6d';
                svg += '<text x="' + (W - padR - 68).toFixed(1) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="11" font-weight="700" fill="' + netColor + '">' + esc(netTxt) + '</text>';
                svg += '<text x="' + (W - padR).toFixed(1) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="10.5" font-weight="600" fill="' + dCol + '">' + esc(dTxt) + '</text>';
              } else {
                svg += '<text x="' + (W - padR).toFixed(1) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="11.5" font-weight="700" fill="' + netColor + '">' + esc(netTxt) + '</text>';
              }
              svg += '<title>' + esc(lbl + ' (' + revSocYear + ') — ' + (nl ? 'Geeft: ' : 'Gives: ') + (isHH ? fmtRevExact(g.gives.total_hh) : fmtEurCompact(g.gives.total_m * 1e6)) + ' | ' + (nl ? 'Ontvangt: ' : 'Takes: ') + (isHH ? fmtRevExact(g.takes.total_hh) : fmtEurCompact(g.takes.total_m * 1e6)) + ' | Net: ' + netTxt) + '</title>';
              svg += '</g>';
            });

            svg += '</svg>';
            chartEl.innerHTML = svg;

            arr(chartEl.querySelectorAll('.rev-soc-row[data-rgrp]')).forEach(function(row){
              row.addEventListener('click', function(){
                revSelectedKey = row.getAttribute('data-rgrp');
                renderSocietySection();
              });
            });
          }

          // Contextual CBS reading note explaining well-known D1 / W1 / household anomalies
          var catchEl = document.getElementById('rev-soc-catch');
          if (catchEl) {
            var catchHtml = '';
            if (revSlice === 'income_deciles') {
              catchHtml = nl
                ? '<strong>Waarom oogt D1 (laagste 10%) anders dan D2–D3?</strong> Twee bekende CBS-effecten: (1) <b>AOW-gepensioneerden vallen in D2–D3</b> (hoge AOW-uitkering), terwijl D1 veel studenten en deeltijdhuishoudens telt die minder uitkering ontvangen; (2) <b>ondernemers met een tijdelijk verliesjaar</b> zakken naar D1 qua inkomen, maar betalen nog wel Box 3-/inkomstenbelasting — daardoor ligt de gemiddelde inkomstenbelasting in D1 vaak hoger dan in D2.'
                : '<strong>Why does D1 (bottom 10%) look unusual compared to D2–D3?</strong> Two well-known CBS effects: (1) <b>AOW pensioners sit in D2–D3</b> (high state-pension transfers), whereas D1 contains many students and part-year households receiving far fewer transfers; (2) <b>self-employed &amp; wealthy households with a temporary business loss</b> drop into D1 on income while still paying Box 3 wealth / provisional income tax — pulling D1’s average income tax above D2.';
            } else if (revSlice === 'wealth_deciles') {
              catchHtml = nl
                ? '<strong>Waarom draagt W1 (laagste 10% vermogen) netto méér bij dan W2–W4?</strong> In CBS-cijfers bestaat W1 uit huishoudens met een <b>negatief netto vermogen</b>: vooral jonge werkende afgestudeerden met een DUO-studieschuld en recente starters met een hoge hypotheek. Zij hebben een hoog arbeidsinkomen en nauwelijks AOW, terwijl W2–W3 vooral huurders, gepensioneerden en uitkeringsgerechtigden met vrijwel nul vermogen zijn.'
                : '<strong>Why does W1 (bottom 10% wealth) contribute MORE net than W2–W4?</strong> In CBS statistics, W1 consists of households with <b>negative net wealth</b> — mostly young working graduates with DUO student debt and recent first-time homebuyers with high mortgages. They earn solid salaries and are too young for AOW, whereas W2–W3 are largely zero-wealth renters, pensioners, and benefit recipients.';
            } else if (revSlice === 'household_type') {
              catchHtml = nl
                ? '<strong>Huishoudtypes vergeleken:</strong> Werkende paren (met of zonder kinderen) zijn de grootste netto bijdragers omdat twee inkomens samen veel loonbelasting en premies opbrengen. Eenoudergezinnen ontvangen meer kinder- en toeslagen, maar betalen gemiddeld toch meer belasting en premies dan ze ontvangen. Alleen AOW-huishoudens zijn als groep netto ontvanger.'
                : '<strong>Comparing household types:</strong> Working-age couples (with or without children) are the largest net contributors because dual earners pay substantial payroll tax &amp; premiums. Single parents receive higher child benefits &amp; allowances yet still pay more in taxes &amp; premiums on average. Only pension-age (AOW+) household groups are net receivers overall.';
            } else if (revSlice === 'housing') {
              catchHtml = nl
                ? '<strong>Woningbezit:</strong> Woningeigenaren zijn gemiddeld sterke netto bijdragers dankzij hogere inkomens, en huurders zonder huurtoeslag zijn eveneens netto bijdragers. Huurders mét huurtoeslag zijn als groep netto ontvanger. Let op: de hypotheekrenteaftrek is verwerkt in de lagere inkomstenbelasting van woningeigenaren.'
                : '<strong>Housing tenure:</strong> Homeowners are strong net contributors due to higher average incomes, and renters without rent allowance are also net contributors. Renters receiving <i>huurtoeslag</i> are net receivers overall. Note: mortgage-interest tax relief (<i>hypotheekrenteaftrek</i>) is already reflected inside homeowners’ lower income tax.';
            } else if (revSlice === 'source') {
              catchHtml = nl
                ? '<strong>Let op bij gepensioneerden:</strong> Alleen het publieke staatspensioen (AOW/Anw) telt hier als publieke uitkering (“Ontvangt”). Aanvullende 2e-pijler pensioenen (ABP, PFZW, enz.) zijn privaat uitgesteld loon en tellen niet als overheidsuitkering, al wordt er wel inkomstenbelasting over betaald.'
                : '<strong>Note on pensioners:</strong> Only the public state pension (AOW/Anw) is counted as public “Takes”. Private 2nd-pillar occupational pensions (ABP, PFZW, etc.) are deferred wages, not state transfers — though income tax paid on them is still included in “Gives”.';
            } else {
              catchHtml = nl
                ? '<strong>Levensloop-effect:</strong> Jongeren (&lt;25) omvatten veel studenten met laag primair inkomen; werkende leeftijdsgroepen (25–65) dragen het zwaarst bij aan belastingen en premies; 65+ ontvangt AOW en betaalt een lager AOW-premiepercentage.'
                : '<strong>Life-cycle effect:</strong> Under-25s include many students with low primary income; prime working-age households (25–65) are the main net contributors; 65+ households receive AOW state pensions and are exempt from AOW payroll premiums.';
            }
            catchEl.innerHTML = catchHtml;
          }

          // Detail Waterfall Card
          var detEl = document.getElementById('rev-group-detail');
          if (detEl) {
            var g = groups.filter(function(x){ return x.key === revSelectedKey; })[0] || groups[0];
            var cg = hasCmp ? cmpMap[g.key] : null;
            var f = function(hhV, mV){ return isHH ? fmtRevExact(hhV) : fmtEurCompact(mV * 1e6); };
            var fd = function(hhV, mV, cHh, cM){
              if (!cg) return '';
              var diff = isHH ? (hhV - cHh) : (mV - cM);
              var txt = isHH ? fmtEurShort(diff) : fmtBnSigned(diff);
              return ' <span style="font-size:10px;font-weight:500;color:var(--muted)">(' + esc(txt) + ')</span>';
            };
            var netPos = g.net_m >= 0;
            var giveRate = g.gross_m > 0 ? (100 * g.gives.total_m / g.gross_m) : 0;
            var takeRate = g.gross_m > 0 ? (100 * g.takes.total_m / g.gross_m) : 0;
            var badgeTxt = netPos
              ? (nl ? 'Netto bijdrager' : 'Net contributor')
              : (nl ? 'Netto ontvanger' : 'Net receiver');
            detEl.innerHTML =
              '<div class="d-head">' +
                '<div>' +
                  '<div class="d-kicker">' + esc('CBS 84493NED · ' + revSocYear + (cg ? (' vs ' + revSocCmp) : '')) + ' · ' + esc(Math.round(g.households_k).toLocaleString('en-US') + 'k ' + (nl ? 'huishoudens' : 'households')) + '</div>' +
                  '<h3 style="margin:2px 0 0 0">' + esc(nl ? g.nl : g.en) + '</h3>' +
                '</div>' +
                '<span class="vbadge ' + (netPos ? 'serious' : 'ok') + '">' + esc(badgeTxt) + '</span>' +
              '</div>' +
              '<div class="rev-wf">' +
                '<div class="rev-wf-row total"><span>' + esc(nl ? 'Primair inkomen (loon, winst, vermogen)' : 'Primary income (wages, business, capital)') + '</span><span class="rev-wf-val">' + esc(f(g.primary_hh, g.primary_m)) + (cg ? fd(g.primary_hh, g.primary_m, cg.primary_hh, cg.primary_m) : '') + '</span></div>' +
                '<div class="rev-wf-row"><span>+ ' + esc(nl ? 'Publieke uitkeringen & toeslagen (' + takeRate.toFixed(0) + '% bruto)' : 'Public benefits & allowances (' + takeRate.toFixed(0) + '% of gross)') + '</span><span class="rev-wf-val neg">+' + esc(f(g.takes.total_hh, g.takes.total_m)) + (cg ? fd(g.takes.total_hh, g.takes.total_m, cg.takes.total_hh, cg.takes.total_m) : '') + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'AOW / Anw staatspensioen' : 'State pension (AOW / Anw)') + '</span><span>' + esc(f(g.takes.aow_hh, g.takes.aow_m)) + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'WW, ziekte & WIA/WAO' : 'Unemployment, sickness & disability') + '</span><span>' + esc(f(g.takes.ins_ben_hh, g.takes.ins_ben_m)) + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'Bijstand, kinderbijslag, KGB, studie' : 'Assistance, child & student benefits') + '</span><span>' + esc(f(g.takes.social_prov_hh, g.takes.social_prov_m)) + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'Huurtoeslag & zorgtoeslag' : 'Rent & healthcare allowances') + '</span><span>' + esc(f(g.takes.allowances_hh, g.takes.allowances_m)) + '</span></div>' +
                '<div class="rev-wf-row"><span>− ' + esc(nl ? 'Directe belasting & premies (' + giveRate.toFixed(0) + '% bruto)' : 'Direct tax & premiums (' + giveRate.toFixed(0) + '% of gross)') + '</span><span class="rev-wf-val pos">−' + esc(f(g.gives.total_hh, g.gives.total_m)) + (cg ? fd(g.gives.total_hh, g.gives.total_m, cg.gives.total_hh, cg.gives.total_m) : '') + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'Belasting op inkomen' : 'Income tax') + '</span><span>' + esc(f(g.gives.income_tax_hh, g.gives.income_tax_m)) + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'Volks- & werknemerspremies (AOW/WW/WIA)' : 'Social insurance premiums (AOW/WW/WIA)') + '</span><span>' + esc(f(g.gives.social_prem_hh, g.gives.social_prem_m)) + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'Zorgpremies bruto (Zvw + Wlz)' : 'Gross health premiums (Zvw + Wlz)') + '</span><span>' + esc(f(g.gives.health_prem_hh, g.gives.health_prem_m)) + '</span></div>' +
                '<div class="rev-wf-row ' + (netPos ? 'net-pos' : 'net-neg') + '"><span><strong>' + esc(nl ? 'Netto publieke bijdrage (Geeft − Ontvangt)' : 'Net public contribution (Gives − Takes)') + '</strong></span><span class="rev-wf-val ' + (netPos ? 'pos' : 'neg') + '">' + esc((netPos ? '+' : '') + f(g.net_hh, g.net_m)) + (cg ? fd(g.net_hh, g.net_m, cg.net_hh, cg.net_m) : '') + '</span></div>' +
                '<div class="rev-wf-row total"><span>' + esc(nl ? 'Besteedbaar inkomen (incl. 2e-pijler pensioen)' : 'Disposable income (incl. 2nd-pillar pensions)') + '</span><span class="rev-wf-val">' + esc(f(g.disposable_hh, g.disposable_m)) + (cg ? fd(g.disposable_hh, g.disposable_m, cg.disposable_hh, cg.disposable_m) : '') + '</span></div>' +
              '</div>';
          }

          // Society Table
          var tblEl = document.getElementById('rev-society-table');
          if (tblEl) {
            var th = '<thead><tr>' +
              '<th>' + esc(nl ? ('Groep (' + revSocYear + ')') : ('Group (' + revSocYear + ')')) + '</th>' +
              '<th class="num">' + esc(nl ? 'Huishoudens' : 'Households') + '</th>' +
              '<th class="num">' + esc(nl ? 'Primair inkomen' : 'Primary income') + '</th>' +
              '<th class="num">' + esc(nl ? 'Ontvangt (publiek)' : 'Takes (public)') + '</th>' +
              '<th class="num">' + esc(nl ? 'Geeft (bel. + premie)' : 'Gives (tax + prem.)') + '</th>' +
              '<th class="num">' + esc(nl ? 'Druk % bruto' : 'Gives % gross') + '</th>' +
              '<th class="num">' + esc(nl ? 'Netto bijdrage' : 'Net contribution') + '</th>' +
              (hasCmp ? ('<th class="num">Δ vs ' + esc(revSocCmp) + '</th>') : '') +
              '<th class="num">' + esc(nl ? 'Besteedbaar' : 'Disposable') + '</th>' +
            '</tr></thead>';
            var tb = '<tbody>' + groups.map(function(g){
              var f = function(hhV, mV){ return isHH ? fmtRevExact(hhV) : fmtEurCompact(mV * 1e6); };
              var netPos = g.net_m >= 0;
              var gPct = g.gross_m > 0 ? (100 * g.gives.total_m / g.gross_m).toFixed(1) + '%' : '—';
              var cg = hasCmp ? cmpMap[g.key] : null;
              var dCell = '';
              if (hasCmp) {
                var dv = cg ? (isHH ? (g.net_hh - cg.net_hh) : (g.net_m - cg.net_m)) : 0;
                var dTxt = cg ? (isHH ? fmtEurShort(dv) : fmtBnSigned(dv)) : '—';
                dCell = '<td class="num" style="font-weight:600;color:' + (dv >= 0 ? 'var(--accent)' : 'var(--teal)') + '">' + esc(dTxt) + '</td>';
              }
              return '<tr data-rgrp-row="' + esc(g.key) + '" style="cursor:pointer' + (g.key === revSelectedKey ? ';background:#f1eee4;font-weight:600' : '') + '">' +
                '<td>' + esc(nl ? g.nl : g.en) + '</td>' +
                '<td class="num">' + Math.round(g.households_k).toLocaleString('en-US') + 'k</td>' +
                '<td class="num">' + esc(f(g.primary_hh, g.primary_m)) + '</td>' +
                '<td class="num" style="color:var(--teal)">' + esc(f(g.takes.total_hh, g.takes.total_m)) + '</td>' +
                '<td class="num" style="color:var(--accent)">' + esc(f(g.gives.total_hh, g.gives.total_m)) + '</td>' +
                '<td class="num">' + esc(gPct) + '</td>' +
                '<td class="num" style="font-weight:700;color:' + (netPos ? 'var(--accent)' : 'var(--teal)') + '">' + esc((netPos ? '+' : '') + f(g.net_hh, g.net_m)) + '</td>' +
                dCell +
                '<td class="num">' + esc(f(g.disposable_hh, g.disposable_m)) + '</td>' +
              '</tr>';
            }).join('') + '</tbody>';
            tblEl.innerHTML = '<table>' + th + tb + '</table>';
            arr(tblEl.querySelectorAll('tr[data-rgrp-row]')).forEach(function(tr){
              tr.addEventListener('click', function(){
                revSelectedKey = tr.getAttribute('data-rgrp-row');
                renderSocietySection();
              });
            });
          }
        }

        // ── Section d: labour participation by origin (CBS 85456NED, all years) ──
        var OLD = REV.origin_labour || {};
        var olPartial = OLD.partial_years || {};
        var olYears = ((OLD.years && OLD.years.length) ? OLD.years : Object.keys(OLD.by_year || {}))
          .map(String).sort(function(a, b){ return Number(b) - Number(a); });
        var revOrigGen = (revUrl && ['total','gen1','gen2'].indexOf(revUrl.get('orig_gen')) >= 0) ? revUrl.get('orig_gen') : 'total';
        var revOrigYear = (revUrl && revUrl.get('orig_year') && OLD.by_year && OLD.by_year[revUrl.get('orig_year')])
          ? revUrl.get('orig_year')
          : String(OLD.year || (olYears[0] || '2025'));
        var revOrigCmp = (revUrl && revUrl.get('orig_cmp') && OLD.by_year && OLD.by_year[revUrl.get('orig_cmp')] && revUrl.get('orig_cmp') !== revOrigYear)
          ? revUrl.get('orig_cmp')
          : 'none';
        var revOrigSel = 'H008859';

        function olYrLbl(y){
          var q = olPartial[y];
          return q ? (y + ' (Q' + Number(q[0]) + '–Q' + Number(q[q.length - 1]) + ')') : String(y);
        }
        function olMetric(g){
          if (!g) return null;
          return (revOrigGen === 'total' || g.key === '1012600') ? g.total : (g[revOrigGen] || null);
        }
        function olPts(v, nl){
          return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + (nl ? ' %-pt' : ' pp');
        }
        function olFill(g){
          if (g.key === '1012600') return '#4a5568';
          if (g.key === 'H007933') return '#2f6c6d';
          return g.tier === 'core' ? '#a8823f' : '#d4b97a';
        }

        (function buildOrigYearPills(){
          var box = document.getElementById('rev-orig-year');
          if (!box) return;
          olYears.forEach(function(y){
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'ypill';
            b.setAttribute('data-oyear', y);
            b.textContent = olPartial[y] ? (y + '*') : y;
            if (olPartial[y]) b.title = olYrLbl(y) + ' — provisional (average of published quarters)';
            box.appendChild(b);
          });
        })();

        function renderOriginLabour(){
          var chartEl = document.getElementById('rev-origin-chart');
          var tblEl = document.getElementById('rev-origin-table');
          var catchEl = document.getElementById('rev-origin-catch');
          var groups = (OLD.by_year && OLD.by_year[revOrigYear]) || OLD.groups || [];
          if (!groups.length) return;
          var nl = isRevNl();
          var hasCmp = (revOrigCmp !== 'none' && revOrigCmp !== revOrigYear && OLD.by_year && OLD.by_year[revOrigCmp]);
          var cmpMap = {};
          if (hasCmp) OLD.by_year[revOrigCmp].forEach(function(cg){ cmpMap[cg.key] = cg; });
          var yLbl = olYrLbl(revOrigYear), cLbl = hasCmp ? olYrLbl(revOrigCmp) : '';
          var genLbl = revOrigGen === 'gen1' ? (nl ? '1e generatie' : '1st generation')
            : (revOrigGen === 'gen2' ? (nl ? '2e generatie' : '2nd generation') : (nl ? '1e + 2e generatie' : '1st + 2nd generation'));

          // Controls state
          arr(document.querySelectorAll('#rev-orig-gen .mpill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-ogen') === revOrigGen);
          });
          arr(document.querySelectorAll('#rev-orig-year .ypill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-oyear') === revOrigYear);
          });
          var cSel = document.getElementById('rev-orig-cmp-sel');
          if (cSel) {
            var oh = '<option value="none">' + esc(nl ? 'Uit' : 'Off') + '</option>';
            olYears.forEach(function(y){ if (y !== revOrigYear) oh += '<option value="' + esc(y) + '">' + esc(olYrLbl(y)) + '</option>'; });
            cSel.innerHTML = oh;
            cSel.value = hasCmp ? revOrigCmp : 'none';
          }
          var noteEl = document.getElementById('rev-orig-yr-note');
          if (noteEl) {
            var fullYrs = olYears.filter(function(y){ return !olPartial[y]; });
            var partTxt = Object.keys(olPartial).map(function(y){ return olYrLbl(y); }).join(', ');
            noteEl.textContent = nl
              ? ('CBS-jaarcijfers ' + fullYrs[fullYrs.length - 1] + '–' + fullYrs[0] + (partTxt ? ('; * ' + partTxt + ' = voorlopig gemiddelde van de gepubliceerde kwartalen (seizoensinvloeden mogelijk).') : '.'))
              : ('CBS annual figures ' + fullYrs[fullYrs.length - 1] + '–' + fullYrs[0] + (partTxt ? ('; * ' + partTxt + ' = provisional average of the quarters published so far (may include seasonal effects).') : '.'));
          }

          var rows = groups.map(function(g){
            return { g: g, m: olMetric(g), c: hasCmp ? olMetric(cmpMap[g.key]) : null };
          }).filter(function(x){ return x.m != null; });
          if (!rows.length) return;
          if (!rows.some(function(r){ return r.g.key === revOrigSel; })) revOrigSel = rows[0].g.key;
          var byKey = {};
          rows.forEach(function(r){ byKey[r.g.key] = r; });
          var nlRow = byKey['1012600'];
          var nlP = nlRow ? nlRow.m.net_participation_pct : null;

          // Key takeaways
          var tkEl = document.getElementById('rev-orig-takeaways');
          if (tkEl && nlRow) {
            var oe = byKey['H008859'], eu = byKey['H007933'];
            var cards = [];
            if (oe) {
              var gap = oe.m.net_participation_pct - nlP;
              var gapC = (oe.c && nlRow.c) ? (oe.c.net_participation_pct - nlRow.c.net_participation_pct) : null;
              cards.push([
                nl ? ('Arbeidsdeelname-kloof buiten Europa vs. NL (' + yLbl + ')') : ('Employment gap: Outside Europe vs NL (' + yLbl + ')'),
                olPts(gap, nl),
                (nl ? 'Buiten Europa ' : 'Outside Europe ') + oe.m.net_participation_pct.toFixed(1) + '% vs. ' + (nl ? 'Nederland ' : 'Netherlands ') + nlP.toFixed(1) + '% · ' + genLbl +
                  (gapC != null ? ((nl ? ' · kloof in ' : ' · gap in ') + cLbl + ': ' + olPts(gapC, nl) + (nl ? ' (verandering ' : ' (change ') + olPts(gap - gapC, nl) + ')') : '')
              ]);
            }
            if (oe && eu && oe.m.unemployment_pct != null && nlRow.m.unemployment_pct != null) {
              var ratio = oe.m.unemployment_pct / (nlRow.m.unemployment_pct || 1);
              cards.push([
                nl ? ('Werkloosheid naar herkomst (' + yLbl + ')') : ('Unemployment by origin (' + yLbl + ')'),
                'NL ' + nlRow.m.unemployment_pct.toFixed(1) + '% · EU ' + (eu.m.unemployment_pct != null ? eu.m.unemployment_pct.toFixed(1) + '%' : '—') + ' · ' + (nl ? 'buiten EU ' : 'non-EU ') + oe.m.unemployment_pct.toFixed(1) + '%',
                (nl ? 'Werkloosheid buiten Europa is ' : 'Outside-Europe unemployment is ') + ratio.toFixed(1) + '× ' + (nl ? 'die van Nederlandse herkomst' : 'that of Dutch-origin residents') +
                  ((oe.c && oe.c.unemployment_pct != null) ? ((nl ? ' (in ' : ' (in ') + cLbl + ': ' + oe.c.unemployment_pct.toFixed(1) + '%)') : '') + '.'
              ]);
            }
            if (hasCmp) {
              var withC = rows.filter(function(r){ return r.c; });
              var best = withC.slice().sort(function(a, b){ return (b.m.net_participation_pct - b.c.net_participation_pct) - (a.m.net_participation_pct - a.c.net_participation_pct); })[0];
              if (best) {
                var dB = best.m.net_participation_pct - best.c.net_participation_pct;
                cards.push([
                  nl ? ('Grootste stijging sinds ' + cLbl) : ('Biggest change since ' + cLbl),
                  (nl ? best.g.nl : best.g.en) + ' ' + olPts(dB, nl),
                  (nl ? 'Van ' : 'From ') + best.c.net_participation_pct.toFixed(1) + '% ' + (nl ? 'naar ' : 'to ') + best.m.net_participation_pct.toFixed(1) + '% · ' + (nl ? 'Nederland: ' : 'Netherlands: ') + olPts(nlP - nlRow.c.net_participation_pct, nl) + '.'
                ]);
              }
            } else {
              var srt = rows.slice().sort(function(a, b){ return b.m.net_participation_pct - a.m.net_participation_pct; });
              var hi = srt[0], lo = srt[srt.length - 1];
              cards.push([
                nl ? 'Hoogste en laagste arbeidsdeelname' : 'Highest & lowest employment rate',
                (nl ? hi.g.nl : hi.g.en) + ' ' + hi.m.net_participation_pct.toFixed(1) + '% · ' + (nl ? lo.g.nl : lo.g.en) + ' ' + lo.m.net_participation_pct.toFixed(1) + '%',
                nl ? 'Kies een vergelijkingsjaar om de verandering per groep te zien.' : 'Pick a comparison year to see how each group has changed.'
              ]);
            }
            tkEl.innerHTML = cards.map(function(c){
              return '<div class="rev-tk-card"><div class="rev-tk-lbl">' + esc(c[0]) + '</div><div class="rev-tk-val">' + esc(c[1]) + '</div><div class="rev-tk-sub">' + esc(c[2]) + '</div></div>';
            }).join('');
          }

          // Legend
          var legEl = document.getElementById('rev-origin-legend');
          if (legEl) {
            legEl.innerHTML =
              '<span class="rev-sleg"><i style="background:#4a5568"></i>' + esc(nl ? 'Nederland' : 'Netherlands') + '</span>' +
              '<span class="rev-sleg"><i style="background:#2f6c6d"></i>' + esc(nl ? 'Europa (excl. NL)' : 'Europe (excl. NL)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#a8823f"></i>' + esc(nl ? 'Buiten Europa (totaal)' : 'Outside Europe (total)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#d4b97a"></i>' + esc(nl ? 'Herkomstlanden buiten Europa' : 'Countries outside Europe') + '</span>' +
              '<span style="color:var(--rule)">|</span>' +
              '<span class="rev-sleg"><i style="background:transparent;border-left:2px dashed #1f2326;border-radius:0;width:2px"></i>' + esc((nl ? 'NL-gemiddelde ' : 'NL average ') + (nlP != null ? nlP.toFixed(1) + '%' : '')) + '</span>' +
              (hasCmp ? '<span class="rev-sleg"><i class="diamond" style="background:#ffffff"></i>' + esc(cLbl) + '</span>' : '');
          }

          // Chart
          if (chartEl) {
            var rowH = 34;
            var maxLblChars = Math.max.apply(null, rows.map(function(r){ return (nl ? r.g.nl : r.g.en).length + (r.g.tier === 'sub' ? 2 : 0); }));
            var mt = 36, mb = 26, padR = 10;
            var lblW = Math.max(160, Math.min(228, Math.round(maxLblChars * 6.8 + 22)));
            var W = hasCmp ? 760 : 720;
            var colW = 62;
            var rightW = hasCmp ? colW * 3 : colW + 8;
            var barW = W - lblW - rightW - padR - 46;
            var H = mt + rows.length * rowH + mb;
            var xOf = function(p){ return lblW + (p / 100) * barW; };

            var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc((nl ? 'Netto arbeidsparticipatie en werkloosheid naar herkomst (CBS ' : 'Net employment rate and unemployment by origin (CBS ') + yLbl + (hasCmp ? ' vs ' + cLbl : '') + ')') + '">';
            svg += '<text x="' + lblW + '" y="14" font-family="var(--sans)" font-size="10.5" font-weight="700" fill="#2f6c6d">' + esc(nl ? 'NETTO ARBEIDSPARTICIPATIE (%)' : 'NET EMPLOYMENT RATE (%)') + '</text>';
            var colX = function(i){ return W - padR - (hasCmp ? (2 - i) * colW : 0); };
            svg += '<text x="' + colX(0) + '" y="14" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#9a2c25">' + esc(nl ? 'WERKLOOS' : 'UNEMP.') + '</text>';
            if (hasCmp) {
              svg += '<text x="' + colX(1) + '" y="14" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc('Δ ' + (nl ? 'deelname' : 'emp.')) + '</text>';
              svg += '<text x="' + colX(2) + '" y="14" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc('Δ ' + (nl ? 'werkl.' : 'unemp.')) + '</text>';
              svg += '<text x="' + colX(2) + '" y="27" text-anchor="end" font-family="var(--sans)" font-size="9" fill="#6b6f72">' + esc('vs ' + revOrigCmp) + '</text>';
            }

            // gridlines + axis labels
            [0, 25, 50, 75, 100].forEach(function(t){
              var gx = xOf(t);
              svg += '<line x1="' + gx.toFixed(1) + '" y1="' + (mt - 2) + '" x2="' + gx.toFixed(1) + '" y2="' + (H - mb + 2) + '" stroke="#e4e0d5" stroke-width="1"/>';
              svg += '<text x="' + gx.toFixed(1) + '" y="' + (H - mb + 15) + '" text-anchor="middle" font-family="var(--num)" font-size="9.5" fill="#6b6f72">' + t + '%</text>';
            });
            if (nlP != null) {
              var bx = xOf(nlP);
              svg += '<line x1="' + bx.toFixed(1) + '" y1="' + (mt - 4) + '" x2="' + bx.toFixed(1) + '" y2="' + (H - mb + 2) + '" stroke="#1f2326" stroke-width="1" stroke-dasharray="3,3" opacity="0.55"/>';
              svg += '<text x="' + bx.toFixed(1) + '" y="' + (mt - 7) + '" text-anchor="middle" font-family="var(--num)" font-size="9.5" font-weight="700" fill="#1f2326">NL ' + nlP.toFixed(1) + '%</text>';
            }

            rows.forEach(function(r, i){
              var g = r.g, m = r.m, c = r.c;
              var y = mt + i * rowH, cy = y + rowH / 2;
              var isSel = g.key === revOrigSel;
              var isSub = g.tier === 'sub';
              var lbl = (nl ? g.nl : g.en) + (g.key === '1012600' && revOrigGen !== 'total' ? ' (ref.)' : '');
              if (i > 0 && isSub && rows[i - 1].g.tier !== 'sub') {
                svg += '<line x1="0" y1="' + (y - 0.5) + '" x2="' + W + '" y2="' + (y - 0.5) + '" stroke="#d8d3c4" stroke-width="1" stroke-dasharray="2,2"/>';
              }
              svg += '<g class="rev-soc-row' + (isSel ? ' selected' : '') + '" data-ogrp="' + esc(g.key) + '">';
              svg += '<rect class="rev-row-bg" x="0" y="' + (y + 1) + '" width="' + W + '" height="' + (rowH - 2) + '" rx="4" fill="' + (isSel ? '#ede8d8' : 'transparent') + '"/>';
              svg += '<text x="' + (isSub ? 16 : 6) + '" y="' + (cy + 4).toFixed(1) + '" font-family="var(--sans)" font-size="' + (isSub ? '11' : '11.5') + '" font-weight="' + (isSel ? '700' : (isSub ? '400' : '600')) + '" fill="#1f2326">' + esc((isSub ? '↳ ' : '') + lbl) + '</text>';
              var p = m.net_participation_pct;
              var ex = xOf(p);
              svg += '<rect x="' + lblW + '" y="' + (y + 8) + '" width="' + Math.max(2, ex - lblW).toFixed(1) + '" height="18" rx="2" fill="' + olFill(g) + '"/>';
              var labelX = ex;
              if (c) {
                var cx = xOf(c.net_participation_pct);
                svg += '<line x1="' + cx.toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="#1f2326" stroke-width="1.6" stroke-dasharray="2,2" opacity="0.8"/>';
                svg += '<polygon points="' + cx.toFixed(1) + ',' + (cy - 5).toFixed(1) + ' ' + (cx + 5).toFixed(1) + ',' + cy.toFixed(1) + ' ' + cx.toFixed(1) + ',' + (cy + 5).toFixed(1) + ' ' + (cx - 5).toFixed(1) + ',' + cy.toFixed(1) + '" fill="#ffffff" stroke="#1f2326" stroke-width="1.5"/>';
                labelX = Math.max(ex, cx + 5);
              }
              svg += '<text x="' + (labelX + 6).toFixed(1) + '" y="' + (cy + 4).toFixed(1) + '" font-family="var(--num)" font-size="11" font-weight="700" fill="#1f2326">' + p.toFixed(1) + '%</text>';
              var unTxt = m.unemployment_pct != null ? (m.unemployment_pct.toFixed(1) + '%') : '—';
              svg += '<text x="' + colX(0) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="11" font-weight="600" fill="#9a2c25">' + esc(unTxt) + '</text>';
              if (hasCmp) {
                var dP = c ? (p - c.net_participation_pct) : null;
                var dU = (c && c.unemployment_pct != null && m.unemployment_pct != null) ? (m.unemployment_pct - c.unemployment_pct) : null;
                svg += '<text x="' + colX(1) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="10.5" font-weight="700" fill="' + (dP == null ? '#6b6f72' : (dP >= 0 ? '#2f6c6d' : '#9a2c25')) + '">' + esc(dP == null ? '—' : olPts(dP, nl).replace(' pp', '').replace(' %-pt', '')) + '</text>';
                svg += '<text x="' + colX(2) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="10.5" font-weight="600" fill="' + (dU == null ? '#6b6f72' : (dU <= 0 ? '#2f6c6d' : '#9a2c25')) + '">' + esc(dU == null ? '—' : olPts(dU, nl).replace(' pp', '').replace(' %-pt', '')) + '</text>';
              }
              svg += '<title>' + esc(lbl + ' (' + yLbl + ', ' + genLbl + ') — ' + (nl ? 'Netto arbeidsparticipatie ' : 'Net employment rate ') + p.toFixed(1) + '% | ' + (nl ? 'Werkloosheid ' : 'Unemployment ') + unTxt + (c ? (' | ' + cLbl + ': ' + c.net_participation_pct.toFixed(1) + '%') : '')) + '</title>';
              svg += '</g>';
            });
            svg += '</svg>';
            chartEl.innerHTML = svg;
            arr(chartEl.querySelectorAll('.rev-soc-row[data-ogrp]')).forEach(function(row){
              row.addEventListener('click', function(){ revOrigSel = row.getAttribute('data-ogrp'); renderOriginLabour(); });
            });
          }

          // Contextual reading note (computed from the selected year)
          if (catchEl) {
            var gOE = groups.filter(function(g){ return g.key === 'H008859'; })[0];
            var gID = groups.filter(function(g){ return g.key === 'H008632'; })[0];
            var nlTot = groups[0] && groups[0].total;
            var oe2 = gOE && gOE.gen2 ? gOE.gen2.net_participation_pct : null;
            var id1 = gID && gID.gen1 ? gID.gen1.net_participation_pct : null;
            var parts = [];
            if (oe2 != null && nlTot) {
              parts.push(nl
                ? ('De 2e generatie met herkomst buiten Europa heeft in ' + yLbl + ' een netto arbeidsparticipatie van ' + oe2.toFixed(1) + '% (Nederland: ' + nlTot.net_participation_pct.toFixed(1) + '%). Dat komt mede doordat de 2e generatie gemiddeld veel jonger is en weinig 65–75-jarigen telt.')
                : ('In ' + yLbl + ', 2nd-generation residents with origins outside Europe have a net employment rate of ' + oe2.toFixed(1) + '% (Netherlands: ' + nlTot.net_participation_pct.toFixed(1) + '%), partly because the 2nd generation is much younger on average, with few people aged 65–75.'));
            }
            if (id1 != null) {
              parts.push(nl
                ? ('Omgekeerd is de 1e generatie uit Indonesië (' + id1.toFixed(1) + '%) grotendeels op pensioenleeftijd.')
                : ('Conversely, 1st-generation Indonesian-born residents (' + id1.toFixed(1) + '%) are largely past retirement age.'));
            }
            parts.push(nl
              ? 'Dit zijn arbeidsmarktcijfers, geen fiscale saldi: ze zeggen niets direct over betaalde belasting of ontvangen uitkeringen.'
              : 'These are labour-market rates, not fiscal balances: they do not directly measure taxes paid or benefits received.');
            if (olPartial[revOrigYear] || (hasCmp && olPartial[revOrigCmp])) {
              parts.push(nl
                ? 'Let op: jaren met * zijn voorlopige kwartaalgemiddelden.'
                : 'Note: years marked * are provisional quarterly averages.');
            }
            catchEl.innerHTML = '<strong>' + esc(nl ? 'Lezen met leeftijdsopbouw (15–75 jaar):' : 'Read with age structure in mind (residents aged 15–75):') + '</strong> ' + esc(parts.join(' '));
          }

          // Detail card
          var detEl = document.getElementById('rev-origin-detail');
          if (detEl) {
            var sr = byKey[revOrigSel] || rows[0];
            var g = sr.g, m = sr.m, c = sr.c;
            var isRef = g.key === '1012600';
            var gapNl = nlP != null ? (m.net_participation_pct - nlP) : 0;
            var dk = function(cur, prev, kind){
              if (!c || cur == null || prev == null) return '';
              var d = cur - prev;
              var t = kind === 'k' ? ((d >= 0 ? '+' : '−') + Math.round(Math.abs(d)).toLocaleString('en-US') + 'k') : olPts(d, nl);
              return ' <span style="font-size:10px;font-weight:500;color:var(--muted)">(' + esc(t) + ')</span>';
            };
            var fk = function(v){ return v == null ? '—' : (Math.round(v).toLocaleString('en-US') + 'k'); };
            var fp = function(v){ return v == null ? '—' : (v.toFixed(1) + '%'); };
            var badge = isRef ? (nl ? 'Referentiegroep' : 'Reference group')
              : (gapNl >= 0 ? (nl ? 'Op/boven NL-gemiddelde' : 'At/above NL average') : (nl ? 'Onder NL-gemiddelde' : 'Below NL average'));
            var g1 = g.gen1, g2 = g.gen2;
            var cg = hasCmp ? cmpMap[g.key] : null;
            detEl.innerHTML =
              '<div class="d-head">' +
                '<div>' +
                  '<div class="d-kicker">' + esc('CBS 85456NED · ' + yLbl + (c ? (' vs ' + cLbl) : '') + ' · ' + (isRef ? (nl ? 'alle inwoners' : 'all residents') : genLbl)) + '</div>' +
                  '<h3 style="margin:2px 0 0 0">' + esc(nl ? g.nl : g.en) + '</h3>' +
                '</div>' +
                '<span class="vbadge ' + (isRef || gapNl >= 0 ? 'ok' : 'serious') + '">' + esc(badge) + '</span>' +
              '</div>' +
              '<div class="rev-wf">' +
                '<div class="rev-wf-row total"><span>' + esc(nl ? 'Bevolking 15–75 jaar' : 'Population aged 15–75') + '</span><span class="rev-wf-val">' + esc(fk(m.pop_15_75_k)) + dk(m.pop_15_75_k, c && c.pop_15_75_k, 'k') + '</span></div>' +
                '<div class="rev-wf-row"><span>' + esc(nl ? 'Werkzaam (betaald werk)' : 'In paid work') + '</span><span class="rev-wf-val">' + esc(fk(m.employed_k)) + dk(m.employed_k, c && c.employed_k, 'k') + '</span></div>' +
                '<div class="rev-wf-row ' + (isRef || gapNl >= 0 ? 'net-neg' : 'net-pos') + '"><span><strong>' + esc(nl ? 'Netto arbeidsparticipatie' : 'Net employment rate') + '</strong></span><span class="rev-wf-val ' + (isRef || gapNl >= 0 ? 'neg' : 'pos') + '">' + esc(fp(m.net_participation_pct)) + dk(m.net_participation_pct, c && c.net_participation_pct, 'p') + '</span></div>' +
                (isRef ? '' : '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'Verschil met Nederland' : 'Gap vs Netherlands') + '</span><span>' + esc(olPts(gapNl, nl)) + '</span></div>') +
                '<div class="rev-wf-row"><span>' + esc(nl ? 'Werkloosheid (% beroepsbevolking)' : 'Unemployment (% of labour force)') + '</span><span class="rev-wf-val pos">' + esc(fp(m.unemployment_pct)) + dk(m.unemployment_pct, c && c.unemployment_pct, 'p') + '</span></div>' +
                '<div class="rev-wf-row"><span>' + esc(nl ? 'Voltijd (% van werkenden)' : 'Full-time (% of employed)') + '</span><span class="rev-wf-val">' + esc(fp(m.fulltime_share_pct)) + dk(m.fulltime_share_pct, c && c.fulltime_share_pct, 'p') + '</span></div>' +
                (isRef ? '' :
                  '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? '1e generatie (geboren in buitenland)' : '1st gen (born abroad)') + '</span><span>' + esc(fp(g1 && g1.net_participation_pct)) + (cg && cg.gen1 && g1 && c ? dk(g1.net_participation_pct, cg.gen1.net_participation_pct, 'p') : '') + '</span></div>' +
                  '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? '2e generatie (geboren in NL)' : '2nd gen (born in NL)') + '</span><span>' + esc(fp(g2 && g2.net_participation_pct)) + (cg && cg.gen2 && g2 && c ? dk(g2.net_participation_pct, cg.gen2.net_participation_pct, 'p') : '') + '</span></div>') +
              '</div>';
          }

          // Table
          if (tblEl) {
            var th = '<thead><tr>' +
              '<th>' + esc((nl ? 'Herkomst (' : 'Origin (') + yLbl + ')') + '</th>' +
              '<th class="num">' + esc(nl ? 'Bevolking 15–75' : 'Pop. aged 15–75') + '</th>' +
              '<th class="num">' + esc(nl ? 'Netto participatie' : 'Net employment %') + '</th>' +
              (hasCmp ? ('<th class="num">' + esc('Δ vs ' + revOrigCmp) + '</th>') : '') +
              '<th class="num">' + esc(nl ? 'Werkloosheid %' : 'Unemployment %') + '</th>' +
              (hasCmp ? ('<th class="num">' + esc('Δ vs ' + revOrigCmp) + '</th>') : '') +
              '<th class="num">' + esc(nl ? 'Voltijd % werkenden' : 'Full-time % employed') + '</th>' +
              '<th class="num">' + esc(nl ? '1e gen. participatie' : '1st gen. emp. %') + '</th>' +
              '<th class="num">' + esc(nl ? '2e gen. participatie' : '2nd gen. emp. %') + '</th>' +
            '</tr></thead>';
            var tb = '<tbody>' + groups.map(function(g){
              var m = olMetric(g);
              var c = hasCmp ? olMetric(cmpMap[g.key]) : null;
              var fp = function(v){ return v == null ? '—' : (v.toFixed(1) + '%'); };
              var dCell = function(cur, prev, lowerIsGood){
                if (!hasCmp) return '';
                if (cur == null || prev == null) return '<td class="num">—</td>';
                var d = cur - prev;
                var good = lowerIsGood ? d <= 0 : d >= 0;
                return '<td class="num" style="font-weight:600;color:' + (good ? 'var(--teal)' : 'var(--accent)') + '">' + esc(olPts(d, nl)) + '</td>';
              };
              var sel = g.key === revOrigSel;
              var core = g.tier === 'core';
              return '<tr data-ogrp-row="' + esc(g.key) + '" style="cursor:pointer' + (sel ? ';background:#f1eee4;font-weight:600' : (core ? ';background:#faf8f3;font-weight:600' : '')) + '">' +
                '<td>' + (g.tier === 'sub' ? '&nbsp;&nbsp;↳ ' : '') + esc(nl ? g.nl : g.en) + '</td>' +
                '<td class="num">' + (m && m.pop_15_75_k != null ? (Math.round(m.pop_15_75_k).toLocaleString('en-US') + 'k') : '—') + '</td>' +
                '<td class="num" style="color:var(--teal);font-weight:700">' + fp(m && m.net_participation_pct) + '</td>' +
                dCell(m && m.net_participation_pct, c && c.net_participation_pct, false) +
                '<td class="num" style="color:var(--accent)">' + fp(m && m.unemployment_pct) + '</td>' +
                dCell(m && m.unemployment_pct, c && c.unemployment_pct, true) +
                '<td class="num">' + fp(m && m.fulltime_share_pct) + '</td>' +
                '<td class="num">' + fp(g.gen1 && g.gen1.net_participation_pct) + '</td>' +
                '<td class="num">' + fp(g.gen2 && g.gen2.net_participation_pct) + '</td>' +
              '</tr>';
            }).join('') + '</tbody>';
            tblEl.innerHTML = '<table>' + th + tb + '</table>';
            arr(tblEl.querySelectorAll('tr[data-ogrp-row]')).forEach(function(tr){
              tr.addEventListener('click', function(){ revOrigSel = tr.getAttribute('data-ogrp-row'); renderOriginLabour(); });
            });
          }
          syncRevUrl();
        }

        function renderRevenue(){
          arr(document.querySelectorAll('#rev-year-pills .ypill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-ryear') === revYear);
          });
          arr(document.querySelectorAll('#rev-unit-pills .upill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-runit') === revUnit);
          });
          arr(document.querySelectorAll('#rev-tax-filter .mpill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-pillar') === revPillar);
          });
          arr(document.querySelectorAll('#rev-slice-pills .mpill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-rslice') === revSlice);
          });
          arr(document.querySelectorAll('#rev-soc-scale .mpill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-rscale') === revScale);
          });
          arr(document.querySelectorAll('#rev-soc-year .ypill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-syear') === revSocYear);
          });
          var cmpSel = document.getElementById('rev-soc-cmp-sel');
          if (cmpSel) {
            var nlC = isRevNl();
            var optHtml = '<option value="none">' + esc(nlC ? 'Uit' : 'Off') + '</option>';
            revSocYears.forEach(function(y){
              if (y === revSocYear) return;
              optHtml += '<option value="' + esc(y) + '">' + esc(y) + '</option>';
            });
            cmpSel.innerHTML = optHtml;
            cmpSel.value = revSocCmp;
          }
          var yrNote = document.getElementById('rev-soc-yr-note');
          if (yrNote) {
            var yFirst = revSocYears[revSocYears.length - 1], yLast = revSocYears[0];
            yrNote.textContent = isRevNl()
              ? ('CBS-huishoudcijfers beschikbaar voor ' + yFirst + '–' + yLast + '. Nieuwere jaren verschijnen zodra CBS ze publiceert (doorgaans ~2 jaar na afloop van het jaar, omdat ze op definitieve belastingaangiften en uitkeringsdata zijn gebaseerd).')
              : ('CBS household data available for ' + yFirst + '–' + yLast + '. Newer years appear once CBS publishes them (usually ~2 years after year-end, because they are built from final tax returns and benefit records).');
          }
          renderRevenueKPIs();
          renderPillarBar();
          renderTrendSVG();
          renderTopTaxBars();
          renderTaxTable();
          renderSocietySection();
          renderOriginLabour();
          var srcEl = document.getElementById('rev-src');
          if (srcEl) {
            srcEl.innerHTML = (isRevNl() ? 'Bron: ' : 'Source: ') + '<a href="' + esc(REV.taxes.url) + '" target="_blank" rel="noopener">CBS StatLine 84120NED</a> (2020–2025), <a href="' + esc(REV.society.url) + '" target="_blank" rel="noopener">CBS StatLine 84493NED</a> (' + esc(revSocYears[revSocYears.length - 1] + '–' + revSocYears[0]) + ') &amp; <a href="https://opendata.cbs.nl/statline/#/CBS/nl/dataset/85456NED/table" target="_blank" rel="noopener">CBS StatLine 85456NED</a> (' + esc(olYears[olYears.length - 1] + '–' + olYears[0]) + ') · CC-BY 4.0 · <code>out/revenues.json</code>';
          }
          syncRevUrl();
        }

        arr(document.querySelectorAll('#rev-year-pills .ypill')).forEach(function(b){
          b.addEventListener('click', function(){ revYear = b.getAttribute('data-ryear'); renderRevenue(); });
        });
        arr(document.querySelectorAll('#rev-unit-pills .upill')).forEach(function(b){
          b.addEventListener('click', function(){ revUnit = b.getAttribute('data-runit'); renderRevenue(); });
        });
        arr(document.querySelectorAll('#rev-tax-filter .mpill')).forEach(function(b){
          b.addEventListener('click', function(){ revPillar = b.getAttribute('data-pillar'); renderRevenue(); });
        });
        arr(document.querySelectorAll('#rev-slice-pills .mpill')).forEach(function(b){
          b.addEventListener('click', function(){ revSlice = b.getAttribute('data-rslice'); revSelectedKey = null; renderRevenue(); });
        });
        arr(document.querySelectorAll('#rev-soc-scale .mpill')).forEach(function(b){
          b.addEventListener('click', function(){ revScale = b.getAttribute('data-rscale'); renderRevenue(); });
        });
        arr(document.querySelectorAll('#rev-soc-year .ypill')).forEach(function(b){
          b.addEventListener('click', function(){
            revSocYear = b.getAttribute('data-syear');
            if (revSocCmp === revSocYear) revSocCmp = 'none';
            renderRevenue();
          });
        });
        var revCmpSelEl = document.getElementById('rev-soc-cmp-sel');
        if (revCmpSelEl) {
          revCmpSelEl.addEventListener('change', function(){
            var v = revCmpSelEl.value;
            if (v !== revSocYear) { revSocCmp = v; renderRevenue(); }
          });
        }
        arr(document.querySelectorAll('#rev-orig-gen .mpill')).forEach(function(b){
          b.addEventListener('click', function(){ revOrigGen = b.getAttribute('data-ogen'); renderOriginLabour(); });
        });
        arr(document.querySelectorAll('#rev-orig-year .ypill')).forEach(function(b){
          b.addEventListener('click', function(){
            revOrigYear = b.getAttribute('data-oyear');
            if (revOrigCmp === revOrigYear) revOrigCmp = 'none';
            renderOriginLabour();
          });
        });
        var revOrigCmpEl = document.getElementById('rev-orig-cmp-sel');
        if (revOrigCmpEl) {
          revOrigCmpEl.addEventListener('change', function(){
            var v = revOrigCmpEl.value;
            if (v !== revOrigYear) { revOrigCmp = v; renderOriginLabour(); }
          });
        }

        window.__aerariumRefreshRevenue = renderRevenue;
        renderRevenue();
      }

      // ── VIEW 0c: COST OF GOVERNMENT / FULL OVERHEAD (CBS 84116NED + 84122NED + Rijksbegroting) ──
      if (S.overhead && S.overhead.layers && document.getElementById('ovh-kpis')) {
        var OVH = S.overhead;
        var ovhUrl = (typeof window !== 'undefined' && window.location) ? new URLSearchParams(window.location.search || '') : null;
        var ovhYears = (OVH.layers.years || Object.keys(OVH.layers.by_year || {})).map(String).sort(function(a, b){ return Number(b) - Number(a); });
        var ovhYear = (ovhUrl && ovhUrl.get('ovh_year') && OVH.layers.by_year[ovhUrl.get('ovh_year')])
          ? ovhUrl.get('ovh_year')
          : String(OVH.layers.year || ovhYears[0]);
        var ovhCmp = (ovhUrl && ovhUrl.get('ovh_cmp') && OVH.layers.by_year[ovhUrl.get('ovh_cmp')] && ovhUrl.get('ovh_cmp') !== ovhYear)
          ? ovhUrl.get('ovh_cmp')
          : 'none';
        var ovhUnit = (ovhUrl && ['total','capita','household'].indexOf(ovhUrl.get('ovh_unit')) >= 0) ? ovhUrl.get('ovh_unit') : 'total';
        var ovhSelLayer = 'A044940';

        function isOvhNl(){
          return (document.documentElement.getAttribute('lang') === 'nl');
        }
        function ovhPopDiv(yr){
          if (ovhUnit === 'total') return 1;
          var yrNum = Number(yr) || 2025;
          var pop = (S.population && S.population.by_year) ? (S.population.by_year[String(yrNum)] || S.population.by_year['2025'] || S.population.by_year['2024']) : null;
          if (!pop) return ovhUnit === 'capita' ? 18000000 : 8300000;
          return ovhUnit === 'capita' ? (pop.population || 18000000) : (pop.households || 8300000);
        }
        function fmtOvhVal(eurM, yr){
          if (eurM == null) return '—';
          var eur = eurM * 1e6;
          if (ovhUnit === 'total') return fmtEurCompact(eur);
          var v = eur / ovhPopDiv(yr);
          return (v < 0 ? '−' : '') + '€\u00A0' + Math.round(Math.abs(v)).toLocaleString('en-US');
        }
        function fmtOvhSigned(eurM, yr){
          if (eurM == null) return '—';
          var eur = eurM * 1e6;
          if (ovhUnit === 'total') {
            var bn = eurM / 1000;
            var s = bn >= 0 ? '+' : '−';
            if (Math.abs(bn) >= 1) return s + '€ ' + Math.abs(bn).toFixed(1) + ' bn';
            return s + '€ ' + Math.round(Math.abs(eurM)) + ' M';
          }
          var v = eur / ovhPopDiv(yr);
          return (v >= 0 ? '+' : '−') + '€\u00A0' + Math.round(Math.abs(v)).toLocaleString('en-US');
        }

        (function buildOvhYearPills(){
          var box = document.getElementById('ovh-year-pills');
          if (!box) return;
          ovhYears.forEach(function(y){
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'ypill';
            b.setAttribute('data-oyr', y);
            b.textContent = y;
            box.appendChild(b);
          });
        })();

        function syncOvhUrl(){
          if (typeof window === 'undefined' || !window.history || !window.history.replaceState) return;
          try {
            var u = new URL(window.location.href);
            if (ovhYear !== String(OVH.layers.year || '')) u.searchParams.set('ovh_year', ovhYear); else u.searchParams.delete('ovh_year');
            if (ovhCmp !== 'none') u.searchParams.set('ovh_cmp', ovhCmp); else u.searchParams.delete('ovh_cmp');
            if (ovhUnit !== 'total') u.searchParams.set('ovh_unit', ovhUnit); else u.searchParams.delete('ovh_unit');
            window.history.replaceState(null, '', u.toString());
          } catch (e) {}
        }

        function renderOverhead(){
          var nl = isOvhNl();
          var rows = OVH.layers.by_year[ovhYear] || [];
          if (!rows.length) return;
          var hasCmp = (ovhCmp !== 'none' && ovhCmp !== ovhYear && OVH.layers.by_year[ovhCmp]);
          var cmpMap = {};
          if (hasCmp) OVH.layers.by_year[ovhCmp].forEach(function(x){ cmpMap[x.key] = x; });

          // Controls sync
          arr(document.querySelectorAll('#ovh-year-pills .ypill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-oyr') === ovhYear);
          });
          arr(document.querySelectorAll('#ovh-unit-pills .upill')).forEach(function(x){
            x.classList.toggle('active', x.getAttribute('data-ounit') === ovhUnit);
          });
          var cSel = document.getElementById('ovh-cmp-sel');
          if (cSel) {
            var oh = '<option value="none">' + esc(nl ? 'Uit' : 'Off') + '</option>';
            ovhYears.forEach(function(y){ if (y !== ovhYear) oh += '<option value="' + esc(y) + '">' + esc(y) + '</option>'; });
            cSel.innerHTML = oh;
            cSel.value = hasCmp ? ovhCmp : 'none';
          }

          var totRow = rows[0];
          var cmpTot = hasCmp ? cmpMap[totRow.key] : null;
          var cofogYrs = (OVH.cofog && OVH.cofog.years) ? OVH.cofog.years.map(String) : [];
          var cofogYr = (OVH.cofog && OVH.cofog.by_year[ovhYear]) ? ovhYear : (OVH.cofog ? String(OVH.cofog.year) : '');
          var cofogRows = (OVH.cofog && OVH.cofog.by_year[cofogYr]) || [];
          var adminRows = cofogRows.filter(function(x){ return x.kind === 'admin'; });
          var adminTotM = adminRows.reduce(function(s, x){ return s + x.total_m; }, 0);
          var adminOpM = adminRows.reduce(function(s, x){ return s + x.operating_m; }, 0);
          var cofogAllM = (cofogRows[0] && cofogRows[0].total_m) || 1;
          var constTotM = (OVH.constitutional || []).reduce(function(s, x){ return s + x.total_m; }, 0);
          var minTot = (OVH.ministries && OVH.ministries.totals_m) || {};
          var unitSub = ovhUnit === 'capita' ? (nl ? 'per inwoner' : 'per resident') : (ovhUnit === 'household' ? (nl ? 'per huishouden' : 'per household') : '');

          // KPIs
          var kpiEl = document.getElementById('ovh-kpis');
          if (kpiEl) {
            var opDelta = cmpTot ? (' · ' + fmtOvhSigned(totRow.operating_m - cmpTot.operating_m, ovhYear) + ' vs ' + ovhCmp) : '';
            var cards = [
              {
                lbl: nl ? ('Directe uitvoeringskosten (' + ovhYear + ')') : ('Direct operating cost (' + ovhYear + ')'),
                val: fmtOvhVal(totRow.operating_m, ovhYear),
                sub: totRow.operating_pct.toFixed(1) + '% ' + (nl ? 'van alle overheidsuitgaven' : 'of all government spending') + ' · ' + (nl ? 'personeel ' : 'staff ') + fmtOvhVal(totRow.staff_m, ovhYear) + ' + ' + (nl ? 'materieel/ICT/inhuur ' : 'goods/ICT/ext. ') + fmtOvhVal(totRow.goods_m, ovhYear) + opDelta
              },
              {
                lbl: nl ? ('Zuiver bestuur & belastinginning (' + cofogYr + ')') : ('Pure governance & tax admin (' + cofogYr + ')'),
                val: fmtOvhVal(adminTotM, cofogYr),
                sub: (100 * adminTotM / cofogAllM).toFixed(1) + '% ' + (nl ? 'van overheidsuitgaven · COFOG 1.1+1.3+1.6 (waarvan ' : 'of spending · COFOG 1.1+1.3+1.6 (of which ') + fmtOvhVal(adminOpM, cofogYr) + (nl ? ' personeel + materieel)' : ' staff + goods)')
              },
              {
                lbl: nl ? 'Constitutionele kern (I, IIA, IIB, III)' : 'Constitutional core (I, IIA, IIB, III)',
                val: fmtOvhVal(constTotM, ovhYear),
                sub: (nl ? 'Koning, Staten-Generaal, Hoge Colleges & Algemene Zaken' : 'Royal House, Parliament, High Councils & PM’s Office') + (unitSub ? (' · ' + unitSub) : (nl ? ' · 0,16% van de rijksbegroting' : ' · 0.16% of central budget'))
              },
              {
                lbl: nl ? ('Rijksoverheid eigen apparaat (' + (OVH.ministries.year || 2025) + ' JV)') : ('Central ministries own apparatus (' + (OVH.ministries.year || 2025) + ' JV)'),
                val: fmtOvhVal(minTot.own_m || 0, OVH.ministries.year || 2025),
                sub: (nl ? 'Personeel ' : 'Staff ') + fmtOvhVal(minTot.staff_m || 0, 2025) + ' + ' + (nl ? 'materieel/RWS ' : 'material/RWS ') + fmtOvhVal(minTot.material_m || 0, 2025) + ' · +' + fmtOvhVal(minTot.agencies_m || 0, 2025) + (nl ? ' agentschappen' : ' agencies')
              }
            ];
            kpiEl.innerHTML = cards.map(function(c){
              return '<div class="kpi"><div class="kl">' + esc(c.lbl) + '</div><div class="kv">' + esc(c.val) + '</div><div class="ks">' + esc(c.sub) + '</div></div>';
            }).join('');
          }

          // PART A: Government layers (CBS 84116NED)
          var layerRows = rows.filter(function(r){ return r.tier === 'layer'; }).slice().sort(function(a, b){ return b.operating_m - a.operating_m; });
          if (!layerRows.some(function(r){ return r.key === ovhSelLayer; })) ovhSelLayer = layerRows[0].key;

          var legA = document.getElementById('ovh-layer-legend');
          if (legA) {
            legA.innerHTML =
              '<span class="rev-sleg"><i style="background:#2f6c6d"></i>' + esc(nl ? 'D1 Beloning werknemers (personeel)' : 'D1 Compensation of employees (staff)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#a8823f"></i>' + esc(nl ? 'P2 Intermediair verbruik (ICT, huisvesting, externe inhuur)' : 'P2 Goods & services (ICT, housing, external consultants)') + '</span>' +
              (hasCmp ? ('<span style="color:var(--rule)">|</span><span class="rev-sleg"><i class="diamond" style="background:#ffffff"></i>' + esc((nl ? 'Totaal ' : 'Total ') + ovhCmp) + '</span>') : '');
          }

          var chA = document.getElementById('ovh-layer-chart');
          if (chA) {
            var rowH = 34, mt = 30, mb = 16, padR = 10;
            var maxLbl = Math.max.apply(null, layerRows.map(function(r){ return (nl ? r.nl : r.en).length; }));
            var lblW = Math.max(175, Math.min(248, Math.round(maxLbl * 6.4 + 18)));
            var W = hasCmp ? 760 : 720;
            var rightW = hasCmp ? 156 : 92;
            var barW = W - lblW - rightW - padR - 12;
            var H = mt + layerRows.length * rowH + mb;
            var maxV = 1;
            layerRows.forEach(function(r){
              if (r.operating_m > maxV) maxV = r.operating_m;
              var c = cmpMap[r.key];
              if (c && c.operating_m > maxV) maxV = c.operating_m;
            });

            var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(nl ? ('Directe overheidsuitvoeringskosten per bestuurslaag (CBS ' + ovhYear + ')') : ('Direct government operating costs by layer (CBS ' + ovhYear + ')')) + '">';
            svg += '<text x="' + lblW + '" y="16" font-family="var(--sans)" font-size="10.5" font-weight="700" fill="#2f6c6d">' + esc(nl ? 'PERSONEEL (D1) + MATERIEEL/ICT/INHUUR (P2)' : 'STAFF (D1) + GOODS/ICT/CONSULTANTS (P2)') + '</text>';
            if (hasCmp) {
              svg += '<text x="' + (W - padR - 72) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc(ovhYear) + '</text>';
              svg += '<text x="' + (W - padR) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc('Δ vs ' + ovhCmp) + '</text>';
            } else {
              svg += '<text x="' + (W - padR) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc(nl ? 'OPER. KOSTEN' : 'OPERATING') + '</text>';
            }

            layerRows.forEach(function(r, i){
              var y = mt + i * rowH, cy = y + rowH / 2;
              var isSel = r.key === ovhSelLayer;
              var c = hasCmp ? cmpMap[r.key] : null;
              var wStaff = Math.max(0, (r.staff_m / maxV) * barW);
              var wGoods = Math.max(0, (r.goods_m / maxV) * barW);
              var endX = lblW + wStaff + wGoods;
              svg += '<g class="rev-soc-row' + (isSel ? ' selected' : '') + '" data-olayer="' + esc(r.key) + '">';
              svg += '<rect class="rev-row-bg" x="0" y="' + (y + 1) + '" width="' + W + '" height="' + (rowH - 2) + '" rx="4" fill="' + (isSel ? '#ede8d8' : 'transparent') + '"/>';
              svg += '<text x="6" y="' + (cy + 4).toFixed(1) + '" font-family="var(--sans)" font-size="11" font-weight="' + (isSel ? '700' : '500') + '" fill="#1f2326">' + esc(nl ? r.nl : r.en) + '</text>';
              svg += '<rect x="' + lblW + '" y="' + (y + 8) + '" width="' + wStaff.toFixed(1) + '" height="18" fill="#2f6c6d"/>';
              svg += '<rect x="' + (lblW + wStaff).toFixed(1) + '" y="' + (y + 8) + '" width="' + wGoods.toFixed(1) + '" height="18" fill="#a8823f"/>';
              if (c) {
                var cx = lblW + (c.operating_m / maxV) * barW;
                svg += '<line x1="' + cx.toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + endX.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="#1f2326" stroke-width="1.6" stroke-dasharray="2,2" opacity="0.8"/>';
                svg += '<polygon points="' + cx.toFixed(1) + ',' + (cy - 5).toFixed(1) + ' ' + (cx + 5).toFixed(1) + ',' + cy.toFixed(1) + ' ' + cx.toFixed(1) + ',' + (cy + 5).toFixed(1) + ' ' + (cx - 5).toFixed(1) + ',' + cy.toFixed(1) + '" fill="#ffffff" stroke="#1f2326" stroke-width="1.5"/>';
                var diff = r.operating_m - c.operating_m;
                svg += '<text x="' + (W - padR - 72) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="11" font-weight="700" fill="#1f2326">' + esc(fmtOvhVal(r.operating_m, ovhYear)) + '</text>';
                svg += '<text x="' + (W - padR) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="10.5" font-weight="600" fill="' + (diff >= 0 ? '#9a2c25' : '#2f6c6d') + '">' + esc(fmtOvhSigned(diff, ovhYear)) + '</text>';
              } else {
                svg += '<text x="' + (W - padR) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="11.5" font-weight="700" fill="#1f2326">' + esc(fmtOvhVal(r.operating_m, ovhYear)) + '</text>';
              }
              svg += '<title>' + esc((nl ? r.nl : r.en) + ' (' + ovhYear + ') — ' + (nl ? 'Personeel D1: ' : 'Staff D1: ') + fmtOvhVal(r.staff_m, ovhYear) + ' | ' + (nl ? 'Materieel/ICT P2: ' : 'Goods/ICT P2: ') + fmtOvhVal(r.goods_m, ovhYear) + ' | ' + (nl ? 'Totaal uitgaven: ' : 'Total spending: ') + fmtOvhVal(r.total_m, ovhYear)) + '</title>';
              svg += '</g>';
            });
            svg += '</svg>';
            chA.innerHTML = svg;
            arr(chA.querySelectorAll('.rev-soc-row[data-olayer]')).forEach(function(row){
              row.addEventListener('click', function(){ ovhSelLayer = row.getAttribute('data-olayer'); renderOverhead(); });
            });
          }

          var catchA = document.getElementById('ovh-layer-catch');
          if (catchA) {
            var ssf = rows.filter(function(x){ return x.key === 'A044944'; })[0];
            catchA.innerHTML = nl
              ? ('<strong>Waarom is D1+P2 (' + fmtOvhVal(totRow.operating_m, ovhYear) + ') veel hoger dan “ambtenaren op ministeries”?</strong> In de Nationale Rekeningen vallen leraren in het openbaar onderwijs, politieagenten, militairen, rechters, universiteitsmedewerkers en gemeentepersoneel allemaal onder de overheid. Ter vergelijking: de <b>socialezekerheidsfondsen</b> (UWV, SVB, ZiN) keren ' + (ssf ? fmtOvhVal(ssf.social_m, ovhYear) : '') + ' uit met slechts <b>' + (ssf ? ssf.operating_pct.toFixed(1) : '3.0') + '%</b> eigen uitvoeringskosten.')
              : ('<strong>Why is D1+P2 (' + fmtOvhVal(totRow.operating_m, ovhYear) + ') so much larger than “ministry bureaucrats”?</strong> In National Accounts, public-school teachers, police officers, soldiers, judges, university staff and municipal workers are all counted as government employees. By contrast, <b>social security funds</b> (UWV, SVB, ZiN) pay out ' + (ssf ? fmtOvhVal(ssf.social_m, ovhYear) : '') + ' with just <b>' + (ssf ? ssf.operating_pct.toFixed(1) : '3.0') + '%</b> operating overhead.');
          }

          // Layer detail card
          var detA = document.getElementById('ovh-layer-detail');
          if (detA) {
            var lr = layerRows.filter(function(r){ return r.key === ovhSelLayer; })[0] || layerRows[0];
            var lc = hasCmp ? cmpMap[lr.key] : null;
            var df = function(cur, prev){
              if (!lc) return '';
              return ' <span style="font-size:10px;font-weight:500;color:var(--muted)">(' + esc(fmtOvhSigned(cur - prev, ovhYear)) + ')</span>';
            };
            detA.innerHTML =
              '<div class="d-head">' +
                '<div>' +
                  '<div class="d-kicker">' + esc('CBS 84116NED · ' + ovhYear + (lc ? (' vs ' + ovhCmp) : '')) + '</div>' +
                  '<h3 style="margin:2px 0 0 0">' + esc(nl ? lr.nl : lr.en) + '</h3>' +
                '</div>' +
                '<span class="vbadge ok">' + esc(lr.operating_pct.toFixed(1) + '% ' + (nl ? 'uitvoering' : 'operating')) + '</span>' +
              '</div>' +
              '<div class="rev-wf">' +
                '<div class="rev-wf-row total"><span>' + esc(nl ? 'Totaal uitgaven deze laag' : 'Total spending (this layer)') + '</span><span class="rev-wf-val">' + esc(fmtOvhVal(lr.total_m, ovhYear)) + df(lr.total_m, lc && lc.total_m) + '</span></div>' +
                '<div class="rev-wf-row net-pos"><span><strong>' + esc(nl ? 'Directe uitvoeringskosten (D1 + P2)' : 'Direct operating cost (D1 + P2)') + '</strong></span><span class="rev-wf-val pos">' + esc(fmtOvhVal(lr.operating_m, ovhYear)) + df(lr.operating_m, lc && lc.operating_m) + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'D1 Beloning werknemers (' + lr.staff_pct.toFixed(1) + '%)' : 'D1 Employee payroll (' + lr.staff_pct.toFixed(1) + '%)') + '</span><span>' + esc(fmtOvhVal(lr.staff_m, ovhYear)) + df(lr.staff_m, lc && lc.staff_m) + '</span></div>' +
                '<div class="rev-wf-row rev-wf-sub"><span>↳ ' + esc(nl ? 'P2 Materieel, ICT, huisvesting & inhuur (' + lr.goods_pct.toFixed(1) + '%)' : 'P2 Goods, ICT, housing & consultants (' + lr.goods_pct.toFixed(1) + '%)') + '</span><span>' + esc(fmtOvhVal(lr.goods_m, ovhYear)) + df(lr.goods_m, lc && lc.goods_m) + '</span></div>' +
                '<div class="rev-wf-row"><span>' + esc(nl ? 'Afschrijving gebouwen & infra (P51c)' : 'Depreciation of buildings & IT (P51c)') + '</span><span class="rev-wf-val">' + esc(fmtOvhVal(lr.depr_m, ovhYear)) + '</span></div>' +
                '<div class="rev-wf-row"><span>' + esc(nl ? 'Sociale uitkeringen & zorg in natura' : 'Social benefits & healthcare in kind') + '</span><span class="rev-wf-val neg">' + esc(fmtOvhVal(lr.social_m, ovhYear)) + '</span></div>' +
                '<div class="rev-wf-row"><span>' + esc(nl ? 'Bruto investeringen (P51g)' : 'Capital investment (P51g)') + '</span><span class="rev-wf-val">' + esc(fmtOvhVal(lr.invest_m, ovhYear)) + '</span></div>' +
                '<div class="rev-wf-row"><span>' + esc(nl ? 'Subsidies & rente (D3 + D41)' : 'Subsidies & interest (D3 + D41)') + '</span><span class="rev-wf-val">' + esc(fmtOvhVal(lr.subsidies_m + lr.interest_m, ovhYear)) + '</span></div>' +
              '</div>';
          }

          // Layer table
          var tblA = document.getElementById('ovh-layer-table');
          if (tblA) {
            var th = '<thead><tr>' +
              '<th>' + esc((nl ? 'Bestuurslaag (' : 'Government layer (') + ovhYear + ')') + '</th>' +
              '<th class="num">' + esc(nl ? 'Totaal uitgaven' : 'Total spending') + '</th>' +
              '<th class="num">' + esc(nl ? 'Personeel (D1)' : 'Staff (D1)') + '</th>' +
              '<th class="num">' + esc(nl ? 'Materieel/ICT/inhuur (P2)' : 'Goods/ICT/ext. (P2)') + '</th>' +
              '<th class="num">' + esc(nl ? 'Directe uitvoering (D1+P2)' : 'Direct operating (D1+P2)') + '</th>' +
              '<th class="num">' + esc(nl ? '% van uitgaven' : '% of spend') + '</th>' +
              (hasCmp ? ('<th class="num">' + esc('Δ vs ' + ovhCmp) + '</th>') : '') +
              '<th class="num">' + esc(nl ? 'Afschrijving (P51c)' : 'Depr. (P51c)') + '</th>' +
            '</tr></thead>';
            var allDisp = [totRow].concat(layerRows);
            var tb = '<tbody>' + allDisp.map(function(r){
              var isTot = r.tier === 'total';
              var isSel = r.key === ovhSelLayer;
              var c = hasCmp ? cmpMap[r.key] : null;
              var dCell = '';
              if (hasCmp) {
                var dv = c ? (r.operating_m - c.operating_m) : 0;
                dCell = '<td class="num" style="font-weight:600;color:' + (dv >= 0 ? 'var(--accent)' : 'var(--teal)') + '">' + esc(c ? fmtOvhSigned(dv, ovhYear) : '—') + '</td>';
              }
              return '<tr' + (isTot ? ' style="font-weight:700;background:#faf8f3"' : (' data-olayer-row="' + esc(r.key) + '" style="cursor:pointer' + (isSel ? ';background:#f1eee4;font-weight:600' : '') + '"')) + '>' +
                '<td>' + esc(nl ? r.nl : r.en) + '</td>' +
                '<td class="num">' + esc(fmtOvhVal(r.total_m, ovhYear)) + '</td>' +
                '<td class="num" style="color:var(--teal)">' + esc(fmtOvhVal(r.staff_m, ovhYear)) + '</td>' +
                '<td class="num" style="color:#a8823f">' + esc(fmtOvhVal(r.goods_m, ovhYear)) + '</td>' +
                '<td class="num" style="font-weight:700">' + esc(fmtOvhVal(r.operating_m, ovhYear)) + '</td>' +
                '<td class="num">' + r.operating_pct.toFixed(1) + '%</td>' +
                dCell +
                '<td class="num">' + esc(fmtOvhVal(r.depr_m, ovhYear)) + '</td>' +
              '</tr>';
            }).join('') + '</tbody>';
            tblA.innerHTML = '<table>' + th + tb + '</table>';
            arr(tblA.querySelectorAll('tr[data-olayer-row]')).forEach(function(tr){
              tr.addEventListener('click', function(){ ovhSelLayer = tr.getAttribute('data-olayer-row'); renderOverhead(); });
            });
          }

          // PART B: COFOG pure admin vs frontline services (CBS 84122NED)
          var cSub = cofogRows.filter(function(x){ return x.kind !== 'total'; }).slice().sort(function(a, b){ return b.operating_m - a.operating_m; });
          var legB = document.getElementById('ovh-cofog-legend');
          if (legB) {
            legB.innerHTML =
              '<span class="rev-sleg"><i style="background:#a8823f"></i>' + esc(nl ? 'Zuiver bestuur & algemene diensten (COFOG 1.1, 1.3, 1.6)' : 'Pure governance & admin (COFOG 1.1, 1.3, 1.6)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#2f6c6d"></i>' + esc(nl ? 'Uitvoerende publieke taken (onderwijs, politie, defensie, zorg, enz.)' : 'Frontline public services (education, police, defence, health, etc.)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#e4e0d5"></i>' + esc(nl ? 'Overdrachten, uitkeringen, subsidies & investeringen (totaal)' : 'Transfers, benefits, subsidies & investment (rest of total)') + '</span>';
          }
          var chB = document.getElementById('ovh-cofog-chart');
          if (chB && cSub.length) {
            var rowH = 30, mt = 28, mb = 14, padR = 10, W = 820, lblW = 328, rightW = 138;
            var barW = W - lblW - rightW - padR - 10;
            var H = mt + cSub.length * rowH + mb;
            var maxOp = Math.max.apply(null, cSub.map(function(x){ return x.operating_m; })) || 1;
            var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(nl ? ('Uitvoeringskosten per overheidsfunctie (COFOG ' + cofogYr + ')') : ('Operating costs by government function (COFOG ' + cofogYr + ')')) + '">';
            svg += '<text x="' + lblW + '" y="16" font-family="var(--sans)" font-size="10.5" font-weight="700" fill="#2f6c6d">' + esc(nl ? ('DIRECTE UITVOERINGSKOSTEN D1+P2 (' + cofogYr + ')') : ('DIRECT OPERATING COST D1+P2 (' + cofogYr + ')')) + '</text>';
            svg += '<text x="' + (W - padR - 64) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#1f2326">' + esc(nl ? 'D1+P2' : 'OPER.') + '</text>';
            svg += '<text x="' + (W - padR) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc(nl ? 'TOTAAL' : 'TOTAL') + '</text>';
            cSub.forEach(function(x, i){
              var y = mt + i * rowH, cy = y + rowH / 2;
              var isAdmin = x.kind === 'admin';
              var bw = Math.max(2, (x.operating_m / maxOp) * barW);
              var fill = isAdmin ? '#a8823f' : (x.kind === 'other_g' ? '#8c9298' : '#2f6c6d');
              if (isAdmin) svg += '<rect x="0" y="' + (y + 1) + '" width="' + W + '" height="' + (rowH - 2) + '" rx="3" fill="rgba(168,130,63,0.09)"/>';
              svg += '<text x="6" y="' + (cy + 4).toFixed(1) + '" font-family="var(--sans)" font-size="11" font-weight="' + (isAdmin ? '700' : '400') + '" fill="#1f2326">' + esc(nl ? x.nl : x.en) + '</text>';
              svg += '<rect x="' + lblW + '" y="' + (y + 7) + '" width="' + bw.toFixed(1) + '" height="16" rx="2" fill="' + fill + '"/>';
              svg += '<text x="' + (W - padR - 64) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="11" font-weight="700" fill="' + (isAdmin ? '#8a6627' : '#1f2326') + '">' + esc(fmtOvhVal(x.operating_m, cofogYr)) + '</text>';
              svg += '<text x="' + (W - padR) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="10.5" fill="#6b6f72">' + esc(fmtOvhVal(x.total_m, cofogYr)) + '</text>';
              svg += '<title>' + esc((nl ? x.nl : x.en) + ' (' + cofogYr + ') — ' + (nl ? 'Uitvoering D1+P2: ' : 'Operating D1+P2: ') + fmtOvhVal(x.operating_m, cofogYr) + ' (' + (nl ? 'Personeel ' : 'Staff ') + fmtOvhVal(x.staff_m, cofogYr) + ' + ' + (nl ? 'Materieel ' : 'Goods ') + fmtOvhVal(x.goods_m, cofogYr) + ') | ' + (nl ? 'Totaal: ' : 'Total: ') + fmtOvhVal(x.total_m, cofogYr)) + '</title>';
            });
            svg += '</svg>';
            chB.innerHTML = svg;
          }
          var catchB = document.getElementById('ovh-cofog-catch');
          if (catchB && cofogRows[0]) {
            var allOp = cofogRows[0].operating_m || 1;
            catchB.innerHTML = nl
              ? ('<strong>Conclusie (' + cofogYr + '):</strong> Van de ' + fmtOvhVal(allOp, cofogYr) + ' aan directe overheids-uitvoeringskosten (personeel + materieel) gaat <b>' + (100 * adminOpM / allOp).toFixed(1) + '%</b> (' + fmtOvhVal(adminOpM, cofogYr) + ') naar zuiver bestuur, belastinginning en algemene diensten (COFOG 1.1, 1.3 & 1.6). De rest betaalt onderwijs, politie, defensie, infrastructuur, zorg en sociale uitvoering.')
              : ('<strong>Bottom line (' + cofogYr + '):</strong> Out of ' + fmtOvhVal(allOp, cofogYr) + ' in total public-sector operating costs (staff + goods/ICT), <b>' + (100 * adminOpM / allOp).toFixed(1) + '%</b> (' + fmtOvhVal(adminOpM, cofogYr) + ') goes to pure governance, tax collection &amp; general administration (COFOG 1.1, 1.3 &amp; 1.6). The remaining ' + (100 - 100 * adminOpM / allOp).toFixed(1) + '% funds teachers, police, soldiers, roads, health &amp; social services.');
          }
          var tblB = document.getElementById('ovh-cofog-table');
          if (tblB && cSub.length) {
            var thB = '<thead><tr>' +
              '<th>' + esc((nl ? 'COFOG-functie (' : 'COFOG function (') + cofogYr + ')') + '</th>' +
              '<th class="num">' + esc(nl ? 'Totaal uitgaven' : 'Total spending') + '</th>' +
              '<th class="num">' + esc(nl ? 'Personeel (D1)' : 'Staff (D1)') + '</th>' +
              '<th class="num">' + esc(nl ? 'Materieel/ICT (P2)' : 'Goods/ICT (P2)') + '</th>' +
              '<th class="num">' + esc(nl ? 'Directe uitvoering (D1+P2)' : 'Operating (D1+P2)') + '</th>' +
              '<th class="num">' + esc(nl ? 'Overdrachten & overig' : 'Transfers & other') + '</th>' +
            '</tr></thead>';
            var tbB = '<tbody>' + cSub.map(function(x){
              var isAdmin = x.kind === 'admin';
              return '<tr' + (isAdmin ? ' style="background:rgba(168,130,63,0.09);font-weight:600"' : '') + '>' +
                '<td>' + esc(nl ? x.nl : x.en) + '</td>' +
                '<td class="num">' + esc(fmtOvhVal(x.total_m, cofogYr)) + '</td>' +
                '<td class="num" style="color:var(--teal)">' + esc(fmtOvhVal(x.staff_m, cofogYr)) + '</td>' +
                '<td class="num" style="color:#a8823f">' + esc(fmtOvhVal(x.goods_m, cofogYr)) + '</td>' +
                '<td class="num" style="font-weight:700">' + esc(fmtOvhVal(x.operating_m, cofogYr)) + '</td>' +
                '<td class="num">' + esc(fmtOvhVal(x.non_operating_m, cofogYr)) + '</td>' +
              '</tr>';
            }).join('') + '</tbody>';
            tblB.innerHTML = '<table>' + thB + tbB + '</table>';
          }

          // PART C: Constitutional core + ministry-by-ministry apparatus
          var ccEl = document.getElementById('ovh-const-cards');
          if (ccEl && OVH.constitutional) {
            ccEl.innerHTML = OVH.constitutional.map(function(c){
              return '<div class="kpi"><div class="kl">' + esc(c.chapter + ' · ' + c.year + ' ' + c.fase) + '</div><div class="kv">' + esc(fmtOvhVal(c.total_m, c.year)) + '</div><div class="ks"><b>' + esc(nl ? c.nl : c.en) + '</b><br>' + esc(nl ? (c.desc_nl || c.desc) : c.desc) + '</div></div>';
            }).join('');
          }

          var mins = (OVH.ministries && OVH.ministries.chapters) || [];
          var mYr = (OVH.ministries && OVH.ministries.year) || 2025;
          var legC = document.getElementById('ovh-min-legend');
          if (legC) {
            legC.innerHTML =
              '<span class="rev-sleg"><i style="background:#2f6c6d"></i>' + esc(nl ? 'Eigen personeel (Personele uitgaven)' : 'Own staff (Personele uitgaven)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#a8823f"></i>' + esc(nl ? 'Eigen materieel / ICT / RWS' : 'Own material / ICT / RWS') + '</span>' +
              '<span class="rev-sleg"><i style="background:#5c8ab3"></i>' + esc(nl ? 'Agentschappen (DJI, RVO, IND, RIVM…)' : 'Executive agencies (DJI, RVO, IND, RIVM…)') + '</span>' +
              '<span class="rev-sleg"><i style="background:#b5a7c9"></i>' + esc(nl ? 'ZBO’s / RWT’s (Politie, UWV, SVB, COA…)' : 'ZBOs / RWTs (Police, UWV, SVB, COA…)') + '</span>';
          }
          var chC = document.getElementById('ovh-min-chart');
          if (chC && mins.length) {
            var topM = mins.slice(0, 14);
            var rowH = 30, mt = 28, mb = 14, padR = 10, W = 780, lblW = 264, rightW = 132;
            var barW = W - lblW - rightW - padR - 10;
            var H = mt + topM.length * rowH + mb;
            var maxB = Math.max.apply(null, topM.map(function(m){ return m.broad_m; })) || 1;
            var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(nl ? 'Apparaatskosten, agentschappen en ZBO’s per ministerie' : 'Own apparatus, agencies and ZBOs by ministry') + '">';
            svg += '<text x="' + lblW + '" y="16" font-family="var(--sans)" font-size="10.5" font-weight="700" fill="#2f6c6d">' + esc(nl ? ('EIGEN APPARAAT + AGENTSCHAPPEN + ZBO’S (' + mYr + ' JV)') : ('OWN APPARATUS + AGENCIES + ZBOS (' + mYr + ' JV)')) + '</text>';
            svg += '<text x="' + (W - padR - 58) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#1f2326">' + esc(nl ? 'TOTAAL' : 'TOTAL') + '</text>';
            svg += '<text x="' + (W - padR) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" font-weight="700" fill="#6b6f72">' + esc(nl ? 'EIGEN %' : 'OWN %') + '</text>';
            topM.forEach(function(m, i){
              var y = mt + i * rowH, cy = y + rowH / 2;
              var lbl = m.chapter + ' · ' + m.name;
              if (lbl.length > 36) lbl = lbl.slice(0, 35) + '…';
              svg += '<text x="6" y="' + (cy + 4).toFixed(1) + '" font-family="var(--sans)" font-size="11" fill="#1f2326">' + esc(lbl) + '</text>';
              var cx = lblW;
              [[m.staff_m, '#2f6c6d'], [m.material_m, '#a8823f'], [m.agencies_m, '#5c8ab3'], [m.zbos_m, '#b5a7c9']].forEach(function(seg){
                var w = Math.max(0, (seg[0] / maxB) * barW);
                if (w > 0.4) {
                  svg += '<rect x="' + cx.toFixed(1) + '" y="' + (y + 7) + '" width="' + w.toFixed(1) + '" height="16" fill="' + seg[1] + '"/>';
                  cx += w;
                }
              });
              svg += '<text x="' + (W - padR - 58) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="11" font-weight="700" fill="#1f2326">' + esc(fmtOvhVal(m.broad_m, mYr)) + '</text>';
              svg += '<text x="' + (W - padR) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="end" font-family="var(--num)" font-size="10.5" fill="#6b6f72">' + m.own_pct.toFixed(1) + '%</text>';
              svg += '<title>' + esc(m.chapter + ' ' + m.name + ' — ' + (nl ? 'Eigen apparaat: ' : 'Own: ') + fmtOvhVal(m.own_m, mYr) + ' (' + (nl ? 'Personeel ' : 'Staff ') + fmtOvhVal(m.staff_m, mYr) + ', ' + (nl ? 'Materieel ' : 'Material ') + fmtOvhVal(m.material_m, mYr) + ') | ' + (nl ? 'Agentschappen: ' : 'Agencies: ') + fmtOvhVal(m.agencies_m, mYr) + ' | ' + (nl ? 'ZBO’s: ' : 'ZBOs: ') + fmtOvhVal(m.zbos_m, mYr)) + '</title>';
            });
            svg += '</svg>';
            chC.innerHTML = svg;
          }

          var tblC = document.getElementById('ovh-min-table');
          if (tblC && mins.length) {
            var thC = '<thead><tr>' +
              '<th>' + esc(nl ? ('Ministerie / fonds (' + mYr + ' JV)') : ('Ministry / fund (' + mYr + ' JV)')) + '</th>' +
              '<th class="num">' + esc(nl ? 'Totaal uitgaven' : 'Total spending') + '</th>' +
              '<th class="num">' + esc(nl ? 'Eigen personeel' : 'Own staff') + '</th>' +
              '<th class="num">' + esc(nl ? 'Eigen materieel' : 'Own material') + '</th>' +
              '<th class="num">' + esc(nl ? 'Eigen apparaat %' : 'Own %') + '</th>' +
              '<th class="num">' + esc(nl ? 'Agentschappen' : 'Agencies') + '</th>' +
              '<th class="num">' + esc(nl ? 'ZBO’s / RWT’s' : 'ZBOs / RWTs') + '</th>' +
              '<th class="num">' + esc(nl ? 'Breed apparaat' : 'Broad total') + '</th>' +
            '</tr></thead>';
            var tbC = '<tbody>' + mins.map(function(m){
              return '<tr>' +
                '<td><b>' + esc(m.chapter) + '</b> · ' + esc(m.name) + '</td>' +
                '<td class="num">' + esc(fmtOvhVal(m.spending_m, mYr)) + '</td>' +
                '<td class="num" style="color:var(--teal)">' + esc(fmtOvhVal(m.staff_m, mYr)) + '</td>' +
                '<td class="num" style="color:#a8823f">' + esc(fmtOvhVal(m.material_m, mYr)) + '</td>' +
                '<td class="num">' + m.own_pct.toFixed(1) + '%</td>' +
                '<td class="num">' + esc(fmtOvhVal(m.agencies_m, mYr)) + '</td>' +
                '<td class="num">' + esc(fmtOvhVal(m.zbos_m, mYr)) + '</td>' +
                '<td class="num" style="font-weight:700">' + esc(fmtOvhVal(m.broad_m, mYr)) + '</td>' +
              '</tr>';
            }).join('') + '</tbody>';
            tblC.innerHTML = '<table>' + thC + tbC + '</table>';
          }

          var srcO = document.getElementById('ovh-src');
          if (srcO) {
            srcO.innerHTML = (nl ? 'Bron: ' : 'Source: ') + '<a href="' + esc(OVH.layers.url) + '" target="_blank" rel="noopener">CBS StatLine 84116NED</a> (2015–' + esc(OVH.layers.year) + '), <a href="' + esc(OVH.cofog.url) + '" target="_blank" rel="noopener">CBS StatLine 84122NED</a> (2015–' + esc(OVH.cofog.year) + ') &amp; <a href="https://www.rijksfinancien.nl/open-data" target="_blank" rel="noopener">rijksfinancien.nl open data</a> · CC-BY 4.0 / CC-0 · <code>out/overhead.json</code>';
          }
          syncOvhUrl();
        }

        arr(document.querySelectorAll('#ovh-year-pills .ypill')).forEach(function(b){
          b.addEventListener('click', function(){
            ovhYear = b.getAttribute('data-oyr');
            if (ovhCmp === ovhYear) ovhCmp = 'none';
            renderOverhead();
          });
        });
        var ovhCmpEl = document.getElementById('ovh-cmp-sel');
        if (ovhCmpEl) {
          ovhCmpEl.addEventListener('change', function(){
            var v = ovhCmpEl.value;
            if (v !== ovhYear) { ovhCmp = v; renderOverhead(); }
          });
        }
        arr(document.querySelectorAll('#ovh-unit-pills .upill')).forEach(function(b){
          b.addEventListener('click', function(){ ovhUnit = b.getAttribute('data-ounit'); renderOverhead(); });
        });

        window.__aerariumRefreshOverhead = renderOverhead;
        renderOverhead();
      }

    }
  }
})();


/* ------------------------------------------------------------------------------------------
   Bilingual EN / NL language switcher (persisted in localStorage & ?lang=nl|en).
   Default is EN so all automated verification gates read the canonical English text.
   ------------------------------------------------------------------------------------------ */
(function(){
  'use strict';

  var I18N = {
    en: {
      tab_parties: 'Parties and gifts',
      tab_state: 'The State',
      src_closed: 'Sources loaded ▾',
      src_open: 'Sources loaded ▴',
      show_all: 'Show all at once',
      back_tabs: 'Back to tabbed view',
      presets: 'Presets:',
      clear: 'Clear',
      // Parties page
      p_kicker: 'Party money in the Netherlands · 2016–2026',
      p_dek: 'Where Dutch party money comes from — state subsidy, private gifts, and the foundations around the parties — and <b>every figure carries its source</b>.',
      nav_explore: 'Explore Parties',
      nav_2025: '2025 Election',
      nav_map: 'Money Map (All)',
      nav_typ: 'Who Gives',
      nav_neven: 'Foundations & Subsidies',
      nav_budget: 'Budget 2016–26',
      nav_notes: 'Notes & Sources',
      size_by: 'Size bubbles by',
      m_subtotal: '2022–24 Subtotal',
      m_gifts2025: '2025 Election Gifts',
      m_gifts: 'Private Gifts (2022–24)',
      m_subsidy: 'State Subsidy (2022–24)',
      leg_sub: 'state subsidy',
      leg_gift: 'private gifts',
      p_bubble_hint: 'Bubble area is proportional to euro amount. Click any party to open its dossier.',
      p_cmp_title: 'Compare parties side by side',
      pr_pro: 'PRO (GL + PvdA) vs VVD',
      pr_top4: 'Top 4',
      pr_models: 'Funding models',
      // State page
      s_kicker: 'The State: appropriation, instrument, recipient · 2016–2026',
      s_dek: 'Where the money the Dutch state appropriates actually goes, followed from the begroting chapter outward — and <b>every figure carries its source and the rung of the chain it survives</b>.',
      snav_explore: 'Explore Ministries',
      snav_spending: 'Spending & Chapters',
      snav_join: 'Register Join',
      snav_outside: 'Outside Appropriation',
      snav_rung6: 'Audits (Rekenkamer)',
      snav_limits: 'Methodology & Sources',
      st_sub_acct: 'Accounting & Register Join',
      neven_sub_budget: 'd · Party subsidy budget (2016–26)',
      drawer_tax_tbl: 'Show full tax & premium table',
      drawer_soc_tbl: 'Show full group breakdown table',
      drawer_orig_tbl: 'Show full origin & generation table',
      drawer_ovh_layer: 'Show full government-layer table',
      drawer_ovh_cofog: 'Show full COFOG function table',
      drawer_ovh_min: 'Show full ministry apparatus table',
      drawer_rk_corpus: 'Show full Rekenkamer sitemap corpus (2,677 publications, titles only)',
      drawer_map_tbl: 'Show full 2022–2024 Money Map table (all parties)',
      s_size_by: 'Size ministries by',
      sm_spending: '2024 Programme Spending',
      sm_rk: 'Rekenkamer Title Attachments',
      sm_outside: 'Outside-Appropriation Excess',
      sleg_prog: 'programme spending',
      sleg_out: 'has outside-appropriation overshoot',
      s_bubble_hint: 'Bubble area is proportional to the selected measure. Click any ministry or fund to inspect its dossier.',
      s_cmp_title: 'Compare ministries side by side',
      spr_top4: 'Top 4 (SZW, OCW, Gem., JenV)',
      spr_out: 'Outside-approp. (SZW, VWS, FIN, DEF)',
      spr_new: '2025+ Ministries (AenM, VRO, KGG, DEF)',
      s_year_lbl: 'Year & phase',
      s_shifts_title: 'Where money is moving — year-over-year shifts (same phase)',
      share_btn: 'Copy link',
      pro_toggle: 'Combine GL + PvdA as PRO',
      sub_timing: 'Donation Timing (2022–24)',
      timing_h2: 'When donations arrive: campaign window vs. baseline',
      timing_tbl_h3: 'Per-party campaign-window share (2023)',
      s_unit_lbl: 'Show amounts as',
      u_total: 'Total €',
      u_capita: 'Per resident',
      u_household: 'Per household',
      rk_v25_h3: 'Official 2025 Verantwoordingsonderzoek verdicts (20 ministry reports, published 20 May 2026)',
      rk_corpus_h3: 'Full sitemap corpus (2,677 publications, titles only)',
      snav_revenue: 'Revenue & Taxes',
      snav_overhead: 'Cost of Government',
      ovh_h2: 'What the government itself costs — full overhead across every layer',
      ovh_meta: 'CBS StatLine 84116NED (2015–2025), 84122NED (2015–2024) & Rijksbegroting 2025 JV · CC-BY 4.0 / CC-0',
      ovh_lede: '“How much does the government itself cost?” has <b>three very different answers</b> depending on how wide you draw the circle: the <b>constitutional core</b> (King, Parliament, High Councils &amp; PM’s Office: ~€ 0.64 bn), <b>pure political &amp; administrative machinery</b> across all layers (COFOG 1.1+1.3+1.6: € 27.9 bn, or 5.6% of public spending), and <b>all public-sector operating costs</b> — every civil servant’s salary plus ICT, buildings &amp; external consultants (€ 180.6 bn in 2025, which includes teachers, police, soldiers &amp; municipal staff).',
      ovh_a_h3: 'a · Full operating overhead by government layer (staff + goods/ICT/consultants)',
      ovh_a_sub: 'CBS 84116NED · D1 compensation + P2 intermediate consumption',
      ovh_a_note: 'Bars show each government layer’s <b>direct operating cost</b>: <b>D1 civil-servant payroll</b> (wages, pensions &amp; employer premiums) stacked with <b>P2 goods &amp; services</b> (ICT, office housing, procurement &amp; external consultants / <i>externe inhuur</i>). Click any layer to inspect its full spending split vs. transfers and investments.',
      ovh_b_h3: 'b · Pure government machinery vs. frontline public services (COFOG)',
      ovh_b_sub: 'CBS 84122NED · where the € 173 bn of staff & operating costs actually goes',
      ovh_b_note: 'Most public-sector payroll and operating spend pays for <b>teachers, police officers, soldiers, judges &amp; road maintenance</b> — not desk bureaucracy. Highlighted in amber below is <b>pure governance &amp; administration</b> (COFOG 1.1 executive/legislative/tax/foreign affairs, 1.3 general services like CBS &amp; government buildings, and 1.6 elections/other admin).',
      ovh_c_h3: 'c · Constitutional core & central ministry apparatus (Rijksbegroting)',
      ovh_c_sub: 'rijksfinancien.nl open data · chapters I, IIA, IIB, III & 2025 JV ministry instruments',
      ovh_c_note: 'At the central state level, the four constitutional chapters (King, Parliament, High Councils of State &amp; PM’s Office) together cost <b>~€ 644 million</b>. Below them is every ministry’s own <b>Apparaat</b> (staff + material/ICT/RWS), plus its contributions to <b>executive agencies</b> (DJI, RVO, IND, RIVM) and <b>ZBOs/RWTs</b> (Politie, UWV, SVB, COA, Rechtspraak).',
      ovh_scope_h4: 'How to read these three layers without double-counting',
      ovh_scope_list: '<li><b>Layer total vs. All government (84116NED):</b> Individual layers sum to more than the consolidated “All Dutch government” total because inter-government transfers (e.g. Gemeentefonds from Rijk to municipalities) cancel out in consolidation. <b>D1 payroll and P2 goods/services do NOT double-count</b> across layers — they add up cleanly to the national total (€ 103.9 bn + € 76.7 bn = € 180.6 bn in 2025).</li><li><b>COFOG 84122NED latest year:</b> CBS publishes the COFOG functional split through 2024 (1 year behind 84116NED). When 2025 is selected above, section b automatically displays 2024 (the latest available COFOG year).</li><li><b>Constitutional chapters I &amp; III:</b> In the rijksfinancien.nl API, chapters IIA (Parliament) and IIB (High Councils) publish realised 2025 JV accounts, while I (De Koning) and III (Algemene Zaken) publish 2026 OWB budgets; each card labels its exact year &amp; phase.</li>',
      rev_h2: 'Where the money comes from — taxes, premiums & who gives vs. takes',
      rev_meta: 'CBS StatLine 84120NED (2020–2025), 84493NED (2011–2024) & 85456NED (2013–2026) · CC-BY 4.0',
      rev_lede: 'Every euro the Dutch public sector spends is funded by taxes and statutory social premiums — <b>€ 454 bn in 2025</b> across central government, social security funds, municipalities, and water boards. Below is where that money comes from, how it shifted since 2020, and which parts of Dutch society are net contributors vs. net receivers.',
      rev_year_lbl: 'Revenue year',
      rev_a_h3: 'a · Where Dutch public revenue comes from (5 pillars)',
      rev_a_sub: 'Taxes + statutory social premiums',
      rev_trend_h4: 'Revenue evolution 2020–2025 (by pillar)',
      rev_trend_unit: '€ bn · CBS 84120NED',
      rev_top_h4: 'Largest individual taxes & funds',
      rev_table_h3: 'b · Full tax & statutory premium breakdown',
      rev_all_pillars: 'All pillars',
      rev_p_social: 'Social premiums',
      rev_p_cons: 'Consumption & green',
      rev_p_labour: 'Labour & income',
      rev_p_corp: 'Corporate & capital',
      rev_p_local: 'Local & other',
      rev_soc_h3: 'c · Who gives & who takes in Dutch society',
      rev_soc_sub: 'Direct taxes & statutory premiums vs. public benefits & allowances',
      rev_soc_note: 'Measured from <b>CBS 84493NED</b> household microdata across all ~8.3 million private Dutch households. Bars extending <b>left (teal)</b> show public benefits &amp; allowances received (AOW, WW/WIA, bijstand, child/student benefits, huur- &amp; zorgtoeslag). Bars extending <b>right (red)</b> show direct income tax &amp; statutory social/health premiums paid. The <b>diamond marker</b> shows each group’s net public contribution (Gives − Takes). Pick a year (and optionally a comparison year) below; click any group to inspect its full income waterfall.',
      rev_slice_lbl: 'Slice society by',
      rev_sl_inc: 'Income deciles (1–10)',
      rev_sl_wlth: 'Wealth deciles (1–10)',
      rev_sl_hhtype: 'Household type',
      rev_sl_housing: 'Homeowner vs. renter',
      rev_sl_src: 'Main income source',
      rev_sl_age: 'Age group',
      rev_sc_hh: 'Per household (€)',
      rev_sc_tot: 'Group total (€ bn)',
      rev_soc_yr_lbl: 'Year',
      rev_soc_cmp_lbl: 'Compare vs.',
      rev_cmp_none: 'Off',
      rev_orig_h3: 'd · Labour participation by origin: Netherlands, Europe & Outside Europe',
      rev_orig_sub: 'CBS 85456NED · residents aged 15–75 · CC-BY 4.0',
      rev_orig_note: 'CBS does <b>not</b> publish household tax-vs-benefit balances by migration origin in open data (households are often mixed-origin). What CBS <i>does</i> publish openly, every year since 2013, is <b>labour-force participation and unemployment by origin</b> (Netherlands vs. Europe excl. NL vs. Outside Europe, split by 1st and 2nd generation). For broader economic context, see <a href="https://www.cpb.nl/en/economic-dynamics-and-migration" target="_blank" rel="noopener">CPB (2024), <i>Economic Dynamics and Migration</i></a>.',
      rev_orig_gen_lbl: 'Generation',
      rev_og_all: 'All (1st + 2nd gen)',
      rev_og_g1: '1st gen (born abroad)',
      rev_og_g2: '2nd gen (born in NL)',
      rev_scope_h4: 'Scope & what is NOT counted here',
      rev_scope_list: '<li><b>All government vs. central Rijksbegroting:</b> CBS 84120NED (€ 454 bn in 2025) covers <i>all</i> Dutch public layers — central government, social security funds (AOW, Zvw, Wlz, WIA, WW), municipalities, provinces, and water boards. The Ministry Explorer on this page covers only the central Rijksbegroting (€ 341 bn in 2025 JV, excluding off-budget social insurance funds).</li><li><b>Private 2nd-pillar pensions excluded:</b> Occupational pension fund premiums and payouts (ABP, PFZW, etc.) are private deferred wages, not state taxes or benefits, and are cleanly excluded from Gives &amp; Takes.</li><li><b>Not in household income microdata (84493NED):</b> Indirect taxes (BTW, fuel/tobacco excise, energy tax — which take a larger percentage of lower incomes), corporate tax (VPB), and <b>in-kind public services</b> (hospitals, schools, universities, roads, defence, policing — which benefit all households) are not allocated per household here.</li>'
    },
    nl: {
      tab_parties: 'Partijen en giften',
      tab_state: 'Het Rijk',
      src_closed: 'Bronnen geladen ▾',
      src_open: 'Bronnen geladen ▴',
      show_all: 'Alles tegelijk tonen',
      back_tabs: 'Terug naar tabbladen',
      presets: 'Voorbeelden:',
      clear: 'Wissen',
      share_btn: 'Kopieer link',
      pro_toggle: 'Voeg GL + PvdA samen als PRO',
      sub_timing: 'Timing van giften (2022–24)',
      timing_h2: 'Wanneer giften binnenkomen: campagneperiode vs. basislijn',
      timing_tbl_h3: 'Aandeel campagneperiode per partij (2023)',
      s_unit_lbl: 'Toon bedragen als',
      u_total: 'Totaal €',
      u_capita: 'Per inwoner',
      u_household: 'Per huishouden',
      rk_v25_h3: 'Officiële oordelen Verantwoordingsonderzoek 2025 (20 departementsrapporten, 20 mei 2026)',
      rk_corpus_h3: 'Volledig sitemap-corpus (2.677 publicaties, alleen titels)',
      // Parties page
      p_kicker: 'Partijfinanciering in Nederland · 2016–2026',
      p_dek: 'Waar Nederlands partijgeld vandaan komt — rijkssubsidie, particuliere giften en de stichtingen rond partijen — en <b>elk cijfer draagt zijn eigen bron</b>.',
      nav_explore: 'Verken partijen',
      nav_2025: 'Verkiezing 2025',
      nav_map: 'Geldkaart (alles)',
      nav_typ: 'Wie geeft',
      nav_neven: 'Stichtingen & subsidies',
      nav_budget: 'Begroting 2016–26',
      nav_notes: 'Toelichting & bronnen',
      size_by: 'Grootte bubbels op',
      m_subtotal: 'Subtotaal 2022–24',
      m_gifts2025: 'Giften verkiezing 2025',
      m_gifts: 'Giften (2022–24)',
      m_subsidy: 'Rijkssubsidie (2022–24)',
      leg_sub: 'rijkssubsidie',
      leg_gift: 'particuliere giften',
      p_bubble_hint: 'Oppervlakte is evenredig met het bedrag in euro’s. Klik op een partij om het dossier te openen.',
      p_cmp_title: 'Partijen naast elkaar vergelijken',
      pr_pro: 'PRO (GL + PvdA) vs VVD',
      pr_top4: 'Top 4',
      pr_models: 'Financieringsmodellen',
      // State page
      s_kicker: 'Het Rijk: begroting, instrument, ontvanger · 2016–2026',
      s_dek: 'Waar het geld dat de Rijksoverheid begroot werkelijk heen gaat, gevolgd vanaf het begrotingshoofdstuk — en <b>elk cijfer draagt zijn bron en de trede die het haalt</b>.',
      snav_explore: 'Ontdek ministeries',
      snav_revenue: 'Inkomsten & belastingen',
      snav_overhead: 'Overheidsapparaat',
      ovh_h2: 'Wat kost de overheid zelf? — volledige uitvoeringskosten per laag',
      ovh_meta: 'CBS StatLine 84116NED (2015–2025), 84122NED (2015–2024) & Rijksbegroting 2025 JV · CC-BY 4.0 / CC-0',
      ovh_lede: '“Wat kost de overheid zelf?” heeft <b>drie heel verschillende antwoorden</b>, afhankelijk van hoe ruim je de cirkel trekt: de <b>constitutionele kern</b> (Koning, Staten-Generaal, Hoge Colleges &amp; Algemene Zaken: ~€ 0,64 mld), het <b>zuivere bestuurs- en belastingapparaat</b> over alle lagen (COFOG 1.1+1.3+1.6: € 27,9 mld, oftewel 5,6% van de uitgaven), en de <b>totale publieke uitvoeringskosten</b> — alle ambtenarensalarissen plus ICT, huisvesting en externe inhuur (€ 180,6 mld in 2025, inclusief leraren, politie, militairen en gemeentepersoneel).',
      ovh_a_h3: 'a · Volledige uitvoeringskosten per bestuurslaag (personeel + materieel/ICT/inhuur)',
      ovh_a_sub: 'CBS 84116NED · D1 beloning werknemers + P2 intermediair verbruik',
      ovh_a_note: 'Elke balk toont de <b>directe uitvoeringskosten</b> per bestuurslaag: <b>D1 personeelsbeloning</b> (lonen, pensioenen &amp; werkgeverslasten) gestapeld met <b>P2 goederen &amp; diensten</b> (ICT, huisvesting, inkoop &amp; <i>externe inhuur</i>). Klik op een laag voor de volledige uitsplitsing ten opzichte van uitkeringen en investeringen.',
      ovh_b_h3: 'b · Zuiver bestuur versus uitvoerende publieke taken (COFOG)',
      ovh_b_sub: 'CBS 84122NED · waar de € 173 mld aan personeel en materieel écht naartoe gaat',
      ovh_b_note: 'Het overgrote deel van de publieke personeels- en materiaalkosten betaalt <b>leraren, politieagenten, militairen, rechters en wegonderhoud</b> — geen beleidskantoren. In geelbruin uitgelicht is het <b>zuivere bestuur &amp; algemene dienstverlening</b> (COFOG 1.1 uitvoerende/wetgevende organen &amp; belastinginning, 1.3 algemene diensten zoals CBS en Rijksvastgoed, en 1.6 verkiezingen/overig bestuur).',
      ovh_c_h3: 'c · Constitutionele kern & eigen apparaat per ministerie (Rijksbegroting)',
      ovh_c_sub: 'rijksfinancien.nl open data · hoofdstukken I, IIA, IIB, III & instrumenten 2025 JV',
      ovh_c_note: 'Op rijksniveau kosten de vier constitutionele hoofdstukken (Koning, Staten-Generaal, Hoge Colleges van Staat &amp; Algemene Zaken) samen <b>~€ 644 miljoen</b>. Daaronder staat per ministerie het eigen <b>apparaat</b> (personeel + materieel/ICT/RWS), plus de bijdragen aan <b>agentschappen</b> (DJI, RVO, IND, RIVM) en <b>ZBO’s/RWT’s</b> (Politie, UWV, SVB, COA, Rechtspraak).',
      ovh_scope_h4: 'Hoe je deze drie lagen zonder dubbeltelling leest',
      ovh_scope_list: '<li><b>Lagen vs. Overheid totaal (84116NED):</b> De losse lagen tellen op tot meer dan “Overheid totaal” omdat onderlinge overdrachten (zoals het Gemeentefonds) tegen elkaar wegvallen. <b>D1 personeel en P2 materieel/ICT/inhuur tellen NIET dubbel</b> — zij sluiten exact aan op het landelijk totaal (€ 103,9 mld + € 76,7 mld = € 180,6 mld in 2025).</li><li><b>COFOG 84122NED nieuwste jaar:</b> Het CBS publiceert de COFOG-uitsplitsing tot en met 2024 (1 jaar achter 84116NED). Als 2025 is gekozen, toont onderdeel b automatisch 2024.</li><li><b>Constitutionele hoofdstukken I &amp; III:</b> In de rijksfinancien.nl-API publiceren IIA (Staten-Generaal) en IIB (Hoge Colleges) gerealiseerde 2025 JV-cijfers, terwijl I (De Koning) en III (Algemene Zaken) 2026 OWB-begrotingen tonen; elke kaart vermeldt jaar en fase.</li>',
      snav_spending: 'Uitgaven & hoofdstukken',
      rev_h2: 'Waar het geld vandaan komt — belastingen, premies & wie geeft en ontvangt',
      rev_meta: 'CBS StatLine 84120NED (2020–2025), 84493NED (2011–2024) & 85456NED (2013–2026) · CC-BY 4.0',
      rev_lede: 'Elke euro die de Nederlandse overheid uitgeeft komt uit belastingen en wettelijke sociale premies — <b>€ 454 mld in 2025</b> over Rijk, sociale fondsen, gemeenten en waterschappen. Hieronder zie je waar dat geld vandaan komt, hoe het sinds 2020 verschoof, en welke groepen in Nederland netto bijdragen of ontvangen.',
      rev_year_lbl: 'Inkomstenjaar',
      rev_a_h3: 'a · Waar de Nederlandse overheidsinkomsten vandaan komen (5 pijlers)',
      rev_a_sub: 'Belastingen + wettelijke sociale premies',
      rev_trend_h4: 'Ontwikkeling inkomsten 2020–2025 (per pijler)',
      rev_trend_unit: '€ mld · CBS 84120NED',
      rev_top_h4: 'Grootste afzonderlijke belastingen & fondsen',
      rev_table_h3: 'b · Volledig overzicht belastingen & wettelijke premies',
      rev_all_pillars: 'Alle pijlers',
      rev_p_social: 'Sociale premies',
      rev_p_cons: 'Consumptie & milieu',
      rev_p_labour: 'Loon & inkomen',
      rev_p_corp: 'Winst & vermogen',
      rev_p_local: 'Lokaal & overig',
      rev_soc_h3: 'c · Wie geeft en wie ontvangt in Nederland',
      rev_soc_sub: 'Directe belastingen & wettelijke premies vs. publieke uitkeringen & toeslagen',
      rev_soc_note: 'Gemeten uit <b>CBS 84493NED</b> over alle ~8,3 miljoen particuliere huishoudens. Balken naar <b>links (groenblauw)</b> tonen ontvangen publieke uitkeringen en toeslagen (AOW, WW/WIA, bijstand, kinderbijslag, KGB, studie, huur- en zorgtoeslag). Balken naar <b>rechts (rood)</b> tonen betaalde inkomstenbelasting en wettelijke sociale/zorgpremies. De <b>ruit</b> toont de netto publieke bijdrage (Geeft − Ontvangt). Kies hieronder een jaar (en eventueel een vergelijkingsjaar); klik op een groep voor de volledige waterval.',
      rev_slice_lbl: 'Deel samenleving in op',
      rev_sl_inc: 'Inkomensdecielen (1–10)',
      rev_sl_wlth: 'Vermogensdecielen (1–10)',
      rev_sl_hhtype: 'Huishoudtype',
      rev_sl_housing: 'Koper vs. huurder',
      rev_sl_src: 'Voornaamste inkomensbron',
      rev_sl_age: 'Leeftijdsgroep',
      rev_sc_hh: 'Per huishouden (€)',
      rev_sc_tot: 'Groepstotaal (€ mld)',
      rev_soc_yr_lbl: 'Jaar',
      rev_soc_cmp_lbl: 'Vergelijk met',
      rev_cmp_none: 'Uit',
      rev_orig_h3: 'd · Arbeidsdeelname naar herkomst: Nederland, Europa & Buiten Europa',
      rev_orig_sub: 'CBS 85456NED · inwoners 15–75 jaar · CC-BY 4.0',
      rev_orig_note: 'Het CBS publiceert <b>geen</b> open data over netto belasting- en uitkeringssaldo per herkomstland (huishoudens zijn vaak gemengd). Wat het CBS wél openbaar publiceert, elk jaar sinds 2013, is <b>arbeidsdeelname en werkloosheid naar herkomst</b> (Nederland vs. Europa excl. NL vs. Buiten Europa, uitgesplitst naar 1e en 2e generatie). Zie voor bredere economische duiding <a href="https://www.cpb.nl/en/economic-dynamics-and-migration" target="_blank" rel="noopener">CPB (2024), <i>Economic Dynamics and Migration</i></a>.',
      rev_orig_gen_lbl: 'Generatie',
      rev_og_all: 'Totaal (1e + 2e gen.)',
      rev_og_g1: '1e gen. (geboren in buitenland)',
      rev_og_g2: '2e gen. (geboren in NL)',
      rev_scope_h4: 'Afbakening & wat hier NIET in zit',
      rev_scope_list: '<li><b>Hele overheid vs. Rijksbegroting:</b> CBS 84120NED (€ 454 mld in 2025) omvat <i>alle</i> overheidslagen — Rijk, sociale fondsen (AOW, Zvw, Wlz, WIA, WW), gemeenten, provincies en waterschappen. De ministerie-verkenner op deze pagina toont alleen de centrale Rijksbegroting (€ 341 mld in 2025 JV, exclusief sociale fondsen buiten de begroting).</li><li><b>2e-pijler pensioenen uitgesloten:</b> Premies en uitkeringen van pensioenfondsen (ABP, PFZW, enz.) zijn privaat uitgesteld loon, geen rijksbelasting of -uitkering, en zijn daarom zuiver buiten Geeft &amp; Ontvangt gehouden.</li><li><b>Niet in huishoudensmicrodata (84493NED):</b> Indirecte belastingen (btw, accijnzen, energiebelasting — relatief zwaarder voor lagere inkomens), vennootschapsbelasting (vpb) en <b>publieke voorzieningen in natura</b> (ziekenhuizen, scholen, wegen, defensie, politie — waar alle huishoudens gebruik van maken) zijn hier niet per huishouden toegerekend.</li>',
      snav_join: 'Koppeling registers',
      snav_outside: 'Buiten de begroting',
      snav_rung6: 'Oordelen (Rekenkamer)',
      snav_limits: 'Methodiek & bronnen',
      st_sub_acct: 'Boekhouding & registerkoppeling',
      neven_sub_budget: 'd · Partij-subsidiebegroting (2016–26)',
      drawer_tax_tbl: 'Toon volledige belasting- & premietabel',
      drawer_soc_tbl: 'Toon volledige groepen-tabel',
      drawer_orig_tbl: 'Toon volledige herkomst- & generatietabel',
      drawer_ovh_layer: 'Toon volledige tabel per bestuurslaag',
      drawer_ovh_cofog: 'Toon volledige COFOG-functietabel',
      drawer_ovh_min: 'Toon volledige tabel per ministerie',
      drawer_rk_corpus: 'Toon volledig Rekenkamer-sitemapcorpus (2.677 publicaties, alleen titels)',
      drawer_map_tbl: 'Toon volledige Geldkaart-tabel 2022–2024 (alle partijen)',
      s_size_by: 'Grootte ministeries op',
      sm_spending: 'Programma-uitgaven',
      sm_rk: 'Rekenkamer-titelkoppelingen',
      sm_outside: 'Buiten de begroting (overschrijding)',
      sleg_prog: 'programma-uitgaven',
      sleg_out: 'heeft posten buiten de begroting',
      s_bubble_hint: 'Oppervlakte is evenredig met de gekozen maatstaf. Klik op een ministerie of fonds om het dossier te openen.',
      s_cmp_title: 'Ministeries naast elkaar vergelijken',
      spr_top4: 'Top 4 (SZW, OCW, Gem., JenV)',
      spr_out: 'Buiten begroting (SZW, VWS, FIN, DEF)',
      spr_new: 'Ministeries 2025+ (AenM, VRO, KGG, DEF)',
      s_year_lbl: 'Jaar & fase',
      s_shifts_title: 'Waar het geld heen beweegt — jaar-op-jaar verschuivingen (zelfde fase)',
      // Shared provenance & legends
      prov_intro: 'Een cijfer dat de lezer niet kan controleren, moet de lezer op goed vertrouwen aannemen. Deze pagina toont uitsluitend berekende waarden die herleidbaar zijn tot onderstaande bestanden. De bevindingen beschrijven wat de data toonden op hun peildatum; de databestanden zijn de machineleesbare uitvoer; de code staat in de repository.',
      prov_fp_head: 'Bevindingen en probes',
      prov_fp_note: 'Uitgelezen uit <code>docs/INDEX.md</code>, waar dit project vastlegt wat elk document aantoont. Een bevinding beschrijft wat de data toonden; een probe beschrijft wat een bron teruggeeft.',
      prov_art_head: 'Databestanden',
      prov_art_note: 'Elke machineleesbare uitvoer met bestandsgrootte. Hieruit worden alle cijfers op deze pagina berekend; het overzicht van makers staat in <code>docs/MANIFEST.md</code>.',
      leg_bnamed: 'gerealiseerd · op naam',
      leg_brem: 'gerealiseerd · restant',
      leg_bceil: 'begroot plafond',
      // Party-side secondary prose
      p_note_cred: 'Een schuld is een geldschuld van <b>€ 25.000 of meer</b>, uit een afzonderlijke opgave bij de verkiezingsstukken. Kortlopende schulden die binnen veertien dagen zijn afgelost en administratieve schulden hoeven niet te worden gemeld; natuurlijke personen worden alleen met voorletters, achternaam en woonplaats gepubliceerd. Schuld is geen inkomen en wordt nooit bij giften opgeteld.',
      p_note_media: '<b>Dit is geregistreerde schuld, geen uitgave.</b> Het groepeert gemelde schulden van € 25.000 of meer aan media- en reclameleveranciers op de datum van indiening, over twee aparte periodes: 1 januari 2024 t/m 8 oktober 2025, en 9 t/m 29 oktober 2025. Drie beperkingen gelden: een crediteurnaam wijst op een sector, niet op het doel; het bedrag is wat nog openstond, niet wat al betaald is; en een lege regel bewijst geen tijdige betaling maar enkel dat er geen schuld boven de drempel is gemeld. Dit is dus nadrukkelijk geen ondergrens voor media-uitgaven. Crediteuren zijn op trefwoord ingedeeld; ',
      p_leg_map: 'Partijen gesorteerd op een <b>tweebronnen-subtotaal</b>: geregistreerde subsidie plus bruto gemelde giften, 2022–2024. Dit is <b>niet het totale partij-inkomen</b> — het omvat alleen deze twee bronnen, exclusief contributies, beleggingen en fractiebudgetten. Balklengte op gedeelde schaal; minibalkjes per jaar binnen elke partij.',
      p_note_ent: 'Unieke niet-lege <b>entiteit</b>-waarden uit de giftregels, exact zoals gepubliceerd en <b>niet samengevoegd</b>: spellingvarianten van één organisatie staan als aparte rijen. De partij komt uitsluitend uit het veld <b>partij</b> op dezelfde regel.',
      p_note_nfrp1: 'NFRP is het <b>Nederlands Fonds voor Regionale Partnerschappen</b> (voorheen MATRA). Het onderdeel "Politieke Partijen" staat in hoofdstuk V (Buitenlandse Zaken) onder artikel Veiligheid en stabiliteit. Het is de enige plek in het open register waar de staat een <i>eigen stichting van een partij</i> als ontvanger noemt: de Wfpp-partijsubsidie stopt bij de partij zelf. ',
      p_note_nfrp2: 'Bedragen in <b>€ duizend</b>. Omdat het register één ontvanger op meerdere manieren spelt, worden rijen gegroepeerd op <b>KvK-nummer</b> waar aanwezig (negen sleutels) en anders op genormaliseerde naam (twee sleutels: GroenLinks International, Forum for Democracy International). De groepering is <b>berekend, niet handmatig vastgesteld</b> — de tabel <code>adjudication</code> is leeg. Negentien spellingen vallen samen tot elf sleutels.',
      p_note_fn: 'Jaarverslagen noemen deze instellingen en bedragen maar zelden hun doel; deze omschrijvingen komen uit statuten, jaarplannen of websites van de instelling zelf. Waar de naam volstaat, staat dat erbij.',
      p_note_budget: '<b>Plafond</b> is het begrote bedrag; <b>gerealiseerd</b> is het jaarverslagcijfer. <b>Op naam</b> is wat het register aan een genoemde ontvanger toerekent en <b>anoniem</b> wat zonder naam is gepubliceerd. Het <b>restant</b> is geen gepubliceerd cijfer maar gerealiseerd minus op naam — een verschil tussen twee onafhankelijke publicaties, geen waarneming van ongemeld geld. Waar een component ontbreekt staat dat vermeld in plaats van € 0.',
      // State-side secondary prose
      st_lede_1: 'In 2024 bedroeg de uitgaven-as van het Rijk € 401 mld. Zonder leningen en overdrachten tussen hoofdstukken blijft € 331 mld aan programma-uitgaven over, waarvan € 17,5 mld als personeelsinstrument is geboekt. Dat is 5,28% van de programma-uitgaven en een ondergrens (geen loonsom): zes hoofdstukken publiceren helemaal geen personeelsregel.',
      st_note_1a: 'Cijfers zijn geschaald naar k, m, bn of tn en afgerond op drie significante cijfers; het exacte eurobedrag staat in de tooltip en in de databestanden onder bronnen. Een hoofdstuktotaal is geen uitgave: het bevat ook ontvangsten, leningen en overdrachten naar andere hoofdstukken. De tabel hieronder trekt die af en houdt programma-uitgaven over.',
      st_note_1b: 'Gerangschikt op programma-uitgaven, niet op het hoofdstuktotaal: op totaalbedrag staat Financiën bovenaan door leningen en schatkistbewegingen alleen.',
      st_note_1c: 'De begroting en het ontvangersregister gebruiken beide het woord <b>instrument</b>, maar bedoelen iets anders: de begroting gebruikt beleidsregels, het register tien betalingstypes. De eerste tabel splitst de uitgaven naar label. De tweede toont drie filters voor vergelijkbaarheid — van gedeeld woord tot exacte overlap op jaar, hoofdstuk en type. Alles daarbuiten heet <b>niet vergelijkbaar</b>, nooit <b>afwezig</b>.',
      st_note_1d: 'Deze betalingen aan ontvangers overschrijden de gelijknamige begrotingsregel met een factor die geen beleidskeuze verklaart. Ze zijn premie- en fondsgefinancierd: het geld bereikt een ontvanger, maar liep nooit via de begroting (trede 1). Geclassificeerd als <b>geregistreerd bij ontvanger, buiten de begroting gefinancierd</b>.',
      st_lede_2: 'De Algemene Rekenkamer heeft 2.677 documenten binnen het bereik; 1.003 daarvan hebben op basis van hun titel een hoofdstukkoppeling (1.202 koppelingen in totaal). Geen enkele koppeling noemt een begrotingsartikel, dus geen enkele euro krijgt trede 6.',
      st_note_2: 'De laatste trede van de keten is een Rekenkamer-bevinding op een begrotingsregel. Omdat er geen datafeed bestaat, is de hele publicatie-index via de sitemap verzameld. Een publicatie wordt alleen aan een hoofdstuk gekoppeld wanneer <b>de eigen titel</b> dat ministerie noemt; PDF-teksten zijn niet gelezen, dus broodtekst-treffers zijn <b>niet gemeten — niet nul</b>. De aantallen hieronder zijn <b>koppelingen</b> per publicatievorm, geen bevindingen.',
      st_note_2a: 'Een rapport dat een ministerie noemt, noemt nog geen specifiek artikel. Trede 6 is dus <b>voor geen enkele euro geverifieerd</b>: hier worden uitsluitend titelkoppelingen per hoofdstuk geteld, geen oordelen over een begrotingsregel.',
      st_limits_intro: 'Deze kant van het project volgt één grootboek vanaf de begroting naar buiten en stopt waar de documenten stoppen. Die grenzen staan hier expliciet benoemd.',
      st_limits_list: '<li><b>Een plafond is geen betaling.</b> Begroot plafond, gerealiseerd, op naam en anoniem staan in aparte kolommen en worden nooit opgeteld.</li><li><b>Trede 2 ontbreekt.</b> De keten via Voorjaarsnota, Najaarsnota en suppletoire wetten vereist de suppletoire begrotingen, maar de open-data-API levert die niet: <code>phase=O1</code> en <code>phase=O2</code> geven de combinatie van ontwerp en jaarverslag terug.</li><li><b>De helft van de uitgaven is niet koppelbaar.</b> 50,4% van de gerealiseerde uitgaven draagt beleidsinstrumentnamen die het ontvangersregister nooit gebruikt — een naamgevingsverschil, geen geheimhouding.</li><li><b>Trede 4 beslaat 2017 t/m 2024.</b> Het ontvangersregister loopt niet verder door; jaren erbuiten zijn "niet gepubliceerd", nooit nul.</li><li><b>Trede 6 is alleen op titels.</b> Geen enkele PDF is gelezen; een titelvermelding van een ministerie is geen bevinding op een begrotingsartikel.</li><li><b>Alleen de Rijksoverheid.</b> Gemeenten, provincies, waterschappen en EU-fondsen vallen buiten het bereik van deze pagina.</li><li><b>Niets hier meet invloed.</b> Geldstromen worden vastgelegd, nooit op motief beoordeeld.</li>'
    }
  };

  // Exact text translations for labels, headers, buttons, and table cells
  var NL_EXACT = {
    'Toggle (up to 4):': 'Kies (max. 4):',
    'Metric': 'Maatstaf',
    '2025 Election Gifts': 'Giften verkiezing 2025',
    'Private Gifts (2022–24)': 'Particuliere giften (2022–24)',
    'State Subsidy (2022–24)': 'Rijkssubsidie (2022–24)',
    'PRO (GL + PvdA) Combined': 'PRO (GL + PvdA) samen',
    'State Subsidy (22–24)': 'Rijkssubsidie (22–24)',
    'Private Gifts (22–24)': 'Particuliere giften (22–24)',
    'Gift Share (22–24)': 'Giftaandeel (22–24)',
    'Gift Share (gross)': 'Giftaandeel (bruto)',
    'Entity Share of Gifts': 'Aandeel rechtspersonen',
    '2022–24 Subtotal': 'Subtotaal 2022–24',
    'Year by year (2022–2024)': 'Per jaar (2022–2024)',
    'Who gave (2022–24 donor typology)': 'Wie gaf (donortypologie 2022–24)',
    'Largest disclosed donors (2022–24)': 'Grootste gemelde donateurs (2022–24)',
    'Gift-receiving neveninstellingen': 'Neveninstellingen met giften',
    '+ Compare': '+ Vergelijk',
    '✓ Comparing': '✓ In vergelijking',
    'Programme Spending': 'Programma-uitgaven',
    'Programme spending': 'Programma-uitgaven',
    'Personnel Instrument': 'Personeelsinstrument',
    'Register Join (Vocabulary)': 'Koppeling registers (vocabulaire)',
    'Financial & Transfers': 'Financieel & overdrachten',
    'Rekenkamer Titles': 'Rekenkamer-titels',
    'Rekenkamer Attachments': 'Rekenkamer-koppelingen',
    'Share of National': 'Aandeel nationaal',
    'Outside-Appropriation': 'Buiten begroting',
    'Policy articles': 'Beleidsartikelen',
    'Instruments': 'Instrumenten',
    '2024–2027 trajectory (JV realised vs OWB plan)': 'Verloop 2024–2027 (JV gerealiseerd vs. OWB plan)',
    'Less loans & inter-chapter transfers': 'Excl. leningen & overdrachten tussen hoofdstukken',
    'Excluded from programme': 'Uitgesloten van programma-uitgaven',
    'Title-vocabulary attachments': 'Koppelingen op titelwoordenschat',
    'No personnel row': 'Geen personeelsregel',
    'No personnel row in JV': 'Geen personeelsregel in JV',
    'not published': 'niet gepubliceerd',
    'not measured': 'niet gemeten',
    'none': 'geen',
    'absent': 'afwezig',
    'no seat': 'geen zetel',
    'partial': 'deels',
    'no filing': 'geen opgave',
    'of two-source subtotal': 'van tweebronnen-subtotaal',
    'no 2025 filing': 'geen opgave 2025',
    'Joint list': 'Gezamenlijke lijst',
    'Realised JV': 'Gerealiseerd JV',
    'Budget OWB': 'Begroting OWB',
    'Plan OWB': 'Plan OWB',
    '2024 → 2025 (Realised JV)': '2024 → 2025 (Gerealiseerd JV)',
    '2025 → 2026 (Budget OWB)': '2025 → 2026 (Begroting OWB)',
    '2026 → 2027 (Plan OWB)': '2026 → 2027 (Plan OWB)',
    '2025 → 2027 (2-yr Plan OWB)': '2025 → 2027 (2-jaarsplan OWB)',
    'No further sub-parts published on this article.': 'Geen nadere artikelonderdelen gepubliceerd.',
    'Gifts & Debts': 'Giften & schulden',
    'Per Seat': 'Per zetel',
    'Creditors': 'Schuldeisers',
    'Media & Advertising': 'Media & reclame',
    'Who Gives (Typology)': 'Wie geeft (typologie)',
    'Donors in More Than One Place': 'Donateurs bij meerdere partijen',
    'a · Entities receiving gifts': 'a · Instellingen die giften ontvingen',
    'b · NFRP state money (ch. V)': 'b · NFRP-rijksgeld (hfdst. V)',
    'c · What they actually do': 'c · Wat ze feitelijk doen',
    'How to read / What is missing': 'Leeswijzer / Wat ontbreekt',
    'Findings & Probes': 'Bevindingen & probes',
    'Data Artifacts': 'Databestanden',
    'What this page does not show': 'Wat deze pagina niet toont',
    'The latest year: 2025': 'Het meest recente jaar: 2025',
    'The money map, per party': 'De geldkaart, per partij',
    'Who gives': 'Wie geeft',
    'Donors in more than one place': 'Donateurs bij meerdere partijen',
    'The neveninstellingen layer': 'De laag van neveninstellingen',
    'Budget context, 2016–2026': 'Begrotingscontext, 2016–2026',
    'How to read this / what is missing': 'Leeswijzer / wat ontbreekt',
    'Where every number on this page comes from': 'Waar elk getal op deze pagina vandaan komt',
    'What a ministry spends, and what the register cannot see': 'Wat een ministerie uitgeeft en wat het register niet ziet',
    'Where the two registers can and cannot be joined': 'Waar de twee registers wel en niet aansluiten',
    'The money the appropriation never carried': 'Het geld dat nooit op de begroting stond',
    'Rung 6: the audit trail has a corpus, not a verdict': 'Trede 6: de controleketen heeft een corpus, geen oordeel',
    'a · Spending, not the chapter total': 'a · Uitgaven, niet het hoofdstuktotaal',
    'b · The largest chapters by programme spending': 'b · De grootste hoofdstukken naar programma-uitgaven',
    'a · Which chapters the title rule reaches': 'a · Welke hoofdstukken de titelregel bereikt',
    'a · What it comes to per seat': 'a · Wat het neerkomt per zetel',
    'b · What the debt is owed to': 'b · Aan wie de schuld openstaat',
    'c · What is owed to media and advertising suppliers': 'c · Wat openstaat bij media- en reclameleveranciers',
    'a · Entities that received gifts': 'a · Instellingen die giften ontvingen',
    'b · NFRP state money, chapter V': 'b · NFRP-rijksgeld, hoofdstuk V',
    'c · What the named entities actually do': 'c · Wat de genoemde instellingen doen',
    // Table headers & row labels
    'Party': 'Partij',
    'List': 'Lijst',
    'Creditor': 'Schuldeiser',
    'Owed': 'Openstaand',
    'Period covered': 'Periode',
    'Filed as': 'Ingediend als',
    'Gifts, 2025 to election': 'Giften 2025 t/m verkiezing',
    'Gifts per seat': 'Giften per zetel',
    'Largest single creditor': 'Grootste schuldeiser',
    'Share of its disclosed debt': 'Aandeel gemelde schuld',
    'Income, stacked': 'Inkomsten, gestapeld',
    'Donor (as published)': 'Donateur (zoals gepubliceerd)',
    'Year': 'Jaar',
    'Parties': 'Partijen',
    'Amount per party': 'Bedrag per partij',
    'Total': 'Totaal',
    'All parties': 'Alle partijen',
    'All entities': 'Alle instellingen',
    'Entity (as published)': 'Instelling (zoals gepubliceerd)',
    'Party on the edge': 'Partij op de regel',
    'Relative total': 'Relatief totaal',
    'Gifts received': 'Ontvangen giften',
    'Gift edges': 'Giftregels',
    'Entity': 'Instelling',
    'Filed by': 'Gemeld door',
    'What it does': 'Wat het doet',
    'Type': 'Type',
    'Basis': 'Bron',
    'r4 status': 'r4-status',
    'Line': 'Post',
    'Chapter': 'Hoofdstuk',
    'Instrument label': 'Instrumentlabel',
    'Expenditure': 'Uitgaven',
    'Share': 'Aandeel',
    'How much of expenditure can be compared': 'Welk deel van de uitgaven vergelijkbaar is',
    'Overshoot class': 'Overschrijdingsklasse',
    'Groups': 'Groepen',
    'Excess': 'Overschrijding',
    'Chapter and instrument': 'Hoofdstuk en instrument',
    'Factor': 'Factor',
    'Publication form': 'Publicatievorm',
    'Publications': 'Publicaties',
    'Chapter attachments': 'Hoofdstukkoppelingen',
    'Title-vocabulary attachments': 'Koppelingen op titelwoordenschat',
    'Finding': 'Bevinding',
    'Probe': 'Probe',
    'What it establishes': 'Wat het vaststelt',
    'Artifact': 'Bestand',
    'Size': 'Grootte',
    'Expenditure axis (vuo = U)': 'Uitgaven-as (vuo = U)',
    'less financial transactions': 'minus financiële transacties',
    'less inter-chapter transfers': 'minus overdrachten tussen hoofdstukken',
    'programme spending': 'programma-uitgaven',
    'of which personnel instrument': 'waarvan personeelsinstrument',
    'carries a type the recipient register also prints': 'heeft een type dat ook in het ontvangersregister staat',
    'policy instrument name the register never prints': 'beleidsinstrumentnaam die het register nooit gebruikt',
    'blank, or the literal "0"': 'leeg, of letterlijk "0"',
    'total realised expenditure': 'totale gerealiseerde uitgaven',
    'a label appears on both sides, any year, any chapter': 'een label komt aan beide kanten voor (elk jaar/hoofdstuk)',
    'the year, chapter and instrument type coincide': 'jaar, hoofdstuk en instrumenttype komen overeen',
    'the same, without the two outside-appropriation types': 'idem, zonder de twee buiten-begrotingstypes',
    'financed outside the appropriation': 'buiten de begroting gefinancierd',
    'chapter-transfer structure': 'overdrachtsstructuur tussen hoofdstukken',
    'unexplained': 'onverklaard',
    'total': 'totaal',
    'publications carrying at least one attachment': 'publicaties met minstens één koppeling',
    'body text read': 'broodtekst gelezen',
    'Realised expenditure (2016–2025) by instrument-label vocabulary': 'Gerealiseerde uitgaven (2016–2025) naar instrumentvocabulaire',
    'AERARIUM · parties and gifts': 'AERARIUM · partijen en giften',
    'AERARIUM · the State': 'AERARIUM · het Rijk',
    'Rung 6: the audit trail has a corpus, not a verdict': 'Trede 6: het controlespoor heeft een corpus, geen automatisch oordeel',
    'Algemene Rekenkamer · publications & 2025 verdicts': 'Algemene Rekenkamer · publicaties & oordelen 2025',
    'Chapter(s)': 'Hoofdstuk(ken)',
    'Ministry / Report (2025 VO)': 'Ministerie / Rapport (VO 2025)',
    'Source': 'Bron',
    'total': 'totaal',
    'programme spending': 'programma-uitgaven',
    'total realised expenditure': 'totaal gerealiseerde uitgaven',
    'realised JV': 'gerealiseerd JV',
    'Policy instrument names (50.4%)': 'Beleidsinstrumentnamen (50,4%)',
    'scope of the claim': 'reikwijdte van de claim',
    'Premium- and fund-financed flows. They reach a named recipient but were never appropriated, so they do not satisfy the chain.': 'Premie- en fondsgefinancierde stromen. Ze bereiken een bekende ontvanger maar stonden nooit op de rijksbegroting en vallen dus buiten de begrotingsketen.',
    'budget': 'begroting',
    'subsidy': 'subsidie',
    'gifts': 'giften',
    'All parties': 'Alle partijen',
    'All entities': 'Alle instellingen',
    'The neveninstellingen layer': 'De laag van neveninstellingen',
    'On the classes.': 'Over de klassen.',
    'Window:': 'Venster:',
    '2023 Election Window (90d lookback)': 'Verkiezingsvenster 2023 (90 dagen)',
    'Monthly dated private gifts (Jan 2022 – Dec 2024)': 'Maandelijkse gedateerde particuliere giften (jan 2022 – dec 2024)',
    'In 91-day window (2023)': 'In 91-daags venster (2023)',
    'Window share of 2023': 'Vensteraandeel van 2023',
    '13 parties with dated 2023 gifts': '13 partijen met gedateerde giften in 2023',
    '15 lists with seats': '15 lijsten met zetels',
    '20 parties': '20 partijen',
    '9 parties with media debt · rows pool two periods': '9 partijen met mediaschuld · rijen voegen twee perioden samen',
    '27 display groups · 22 with a positive 2025 amount': '27 weergavegroepen · 22 met een positief bedrag in 2025',
    'source': 'bron',
    'A class describes what a donor is, never why it gave. The register has no field for reason, purpose or interest; inferring motive from a donor name is not something this page does.': 'Een klasse beschrijft wat een donateur is, nooit waarom die gaf. Het register bevat geen veld voor reden, doel of belang; motieven afleiden uit een naam doet deze pagina niet.',
    'One bar per party, sorted by total gifts. Bar length is the party total on a shared scale; each segment is that class’s share. Click a party bar to inspect its donors.': 'Eén balk per partij, gesorteerd op totale giften. De balklengte is het partijtotaal op een gedeelde schaal; elk segment is het aandeel van die klasse. Klik op een partijbalk om de donateurs te bekijken.',
    'A gift dated inside a campaign window is not proof it was campaign money: the register records a payment date, not a purpose.': 'Een gift met een datum in het campagnevenster is geen bewijs dat het campagnegeld was: het register legt een betaaldatum vast, geen bestedingsdoel.',
    // Unit-bearing table header labels
    'Gifts to 8 Oct': 'Giften t/m 8 okt',
    'Final 3 weeks': 'Laatste 3 weken',
    '2025 to the election': '2025 t/m verkiezing',
    'Gifts, split': 'Giften, verdeling',
    'Debts': 'Schulden',
    'Donor rows': 'Donateurregels',
    'State subsidy': 'Rijkssubsidie',
    'Private gifts': 'Particuliere giften',
    'Gift share, gross': 'Giftaandeel, bruto',
    'Ceiling': 'Plafond',
    'Realised': 'Gerealiseerd',
    'Named': 'Op naam',
    'Anonymous': 'Anoniem',
    'Appropriation': 'Begroting',
    'In the register': 'In het register',
    'Seats': 'Zetels',
    'Media creditors': 'Mediacrediteuren',
    'Creditor records': 'Crediteurregels',
    'Individual': 'Individu',
    'Bequest': 'Nalatenschap',
    'Vehicle': 'Partijvehikel',
    'Entity share': 'Aandeel rechtspersonen'
  };

  // Pattern replacements for dynamic HTML/text strings (phase banners, subtitles, shift notes, dossier headers, ledes)
  var NL_REGEX = [
    [/^Expenditure Axis \((\d{4}) (JV|OWB)\)$/g, 'Uitgaven-as ($1 $2)'],
    [/^What it spends on \((\d{4}) (JV|OWB)\)$/g, 'Waar het geld heen gaat ($1 $2)'],
    [/^Outside-appropriation overshoots \(2017–24, (\d+) groups\)$/g, 'Buiten-begroting overschrijdingen (2017–24, $1 groepen)'],
    [/^(\d{4}) (JV|OWB) Programme$/g, 'Programma-uitgaven $1 $2'],
    [/^vuo = U \((realised|proposed budget)\), (\d+) chapters$/g, function(_, m, n){ return 'vuo = U (' + (m === 'realised' ? 'gerealiseerd' : 'begrotingsvoorstel') + '), ' + n + ' hoofdstukken'; }],
    [/^([\d.,]+%|n\/a) of programme \(where reported\)$/g, '$1 van programma-uitgaven (waar gemeld)'],
    [/^2016–2025 JV · 50\.4% policy labels$/g, '2016–2025 JV · 50,4% beleidslabels'],
    [/^1 Jan – 29 Oct 2025 \(incl\. (.+) in final 3 wks\)$/g, '1 jan – 29 okt 2025 (incl. $1 laatste 3 wkn)'],
    [/^([\d,]+) donor labels · 18 positive filers$/g, '$1 donateurlabels · 18 partijen met giften'],
    [/^Wfpp payouts across (\d+) parties$/g, 'Wfpp-uitkeringen aan $1 partijen'],
    [/^Merged 1 Jul 2026 · largest in 2022–24 window$/g, 'Gefuseerd 1 jul 2026 · grootste in 2022–24'],
    [/^Budget Chapter ([^·]+) · (\d{4}) (JV|OWB) \((realised|proposed)\) · ([^ ]+) of national programme$/g, function(_, ch, y, f, st, sh){ return 'Begrotingshoofdstuk ' + ch.trim() + ' · ' + y + ' ' + f + ' (' + (st === 'realised' ? 'gerealiseerd' : 'voorgesteld') + ') · ' + sh + ' van programma-uitgaven'; }],
    [/^2022–24 two-source subtotal(.*)$/g, function(_, rest){ return 'Tweebronnen-subtotaal 2022–24' + rest.replace(/seats \(2025\)/g, 'zetels (2025)'); }],
    [/^(\d+(?: \([^)]+\))?) seats \(2025\)$/g, '$1 zetels (2025)'],
    [/^([\d.,]+%) of chapter programme$/g, '$1 van programma-uitgaven hoofdstuk'],
    [/^New or no (\d{4}) (JV|OWB) baseline:$/g, 'Nieuw of geen $1 $2-basis:'],
    [/^No outside-appropriation overshoot groups recorded for (.+) \(chapter ([^)]+)\) in the 2017–2024 register\.$/g, 'Geen buiten-begroting overschrijdingen geregistreerd voor $1 (hoofdstuk $2) in het ontvangersregister 2017–2024.'],
    [/<b>2025 Realised \(JV\):<\/b> actual annual-account expenditure from Rijksfinanciën \(CC-0\)\. Includes new 2025 ministries AenM \(XX\), VRO \(XXII\), and KGG \(XXIII\)\./g, '<b>2025 Gerealiseerd (JV):</b> werkelijke jaarverslaguitgaven van Rijksfinanciën (CC-0). Inclusief de nieuwe 2025-ministeries AenM (XX), VRO (XXII) en KGG (XXIII).'],
    [/<b>2026 Proposed Budget \(OWB\):<\/b> budgeted ceiling, <b>not<\/b> realised spending\. From 2025 OWB onward, VWS \(XVI\) includes ~€ 100 bn of premium-financed healthcare \(Zvw\/Wlz\)\./g, '<b>2026 Begroting (OWB):</b> begroot plafond, <b>geen</b> gerealiseerde uitgaven. Vanaf 2025 OWB bevat VWS (XVI) ~€ 100 mld premiegefinancierde zorg (Zvw/Wlz).'],
    [/<b>2027 Proposed Plan \(OWB\):<\/b> draft budget plan only — subject to parliamentary amendment and supplementary budgets, <b>not<\/b> realised spending\./g, '<b>2027 Plan (OWB):</b> uitsluitend ontwerpbegroting — onder voorbehoud van amendementen en suppletoire wetten, <b>geen</b> gerealiseerde uitgaven.'],
    [/<b>2024 Realised \(JV\):<\/b> latest year with full recipient-register \(Rung 4\) overlap \(2017–2024\) and pre-split ministry structure\./g, '<b>2024 Gerealiseerd (JV):</b> laatste jaar met volledige overlap met het ontvangersregister (Trede 4, 2017–2024) en de oude ministerie-indeling.'],
    [/Comparing <b>(\d{4}) (JV|OWB)<\/b> → <b>(\d{4}) (JV|OWB)<\/b> \(same phase; (proposed budget plans, not realised expenditure|realised annual accounts)\)\. Chapters absent in (\d{4}) are listed separately below rather than treated as € 0\. Click any row to open its dossier\./g, function(_, y1, f1, y2, f2, kind, y1b){ return 'Vergelijking <b>' + y1 + ' ' + f1 + '</b> → <b>' + y2 + ' ' + f2 + '</b> (zelfde fase; ' + (kind.indexOf('proposed') >= 0 ? 'begrotingsplannen, geen gerealiseerde uitgaven' : 'gerealiseerde jaarverslagen') + '). Hoofdstukken zonder ' + y1b + '-basis staan hieronder apart in plaats van als € 0. Klik op een rij voor het dossier.'; }],
    [/<b>Accounting scope:<\/b> From 2025 OWB onward, VWS includes ~€ 100 bn of premium-financed healthcare \(Zvw\/Wlz\) inside OWB, whereas JV reports only the ~€ 16 bn appropriated budget\./g, '<b>Boekingsverschil:</b> Vanaf 2025 OWB neemt VWS ~€ 100 mld premiegefinancierde zorg (Zvw/Wlz) op in de OWB, terwijl het JV alleen de ~€ 16 mld begrote uitgaven toont.'],
    [/<b>Merger note:<\/b> GroenLinks and PvdA campaigned on one list from 2023 and merged into <b>PRO \(Progressief Nederland\)<\/b> on 1 July 2026\. Add both to Compare to see them together\./g, '<b>Fusienoot:</b> GroenLinks en PvdA voerden sinds 2023 gezamenlijk campagne en fuseerden op 1 juli 2026 tot <b>PRO (Progressief Nederland)</b>. Voeg beide toe aan Vergelijk om ze naast elkaar te zien.'],
    [/<b>Disclosure note:<\/b> PVV has no row in the state subsidy table \(its reports state €0 subsidies received\)\. Gift share of a two-source subtotal is suppressed because one component is absent\./g, '<b>Meldingsnoot:</b> PVV staat niet in de subsidietabel (haar jaarverslagen melden € 0 ontvangen subsidie). Het giftaandeel is weggelaten omdat één component ontbreekt.'],
    [/Click any (party|ministry) chip above, pick a preset, or click <b>\+ Compare<\/b> in a dossier to compare up to 4 (items|chapters) side by side\./g, 'Klik hierboven op een chip, kies een voorbeeld of klik op <b>+ Vergelijk</b> in een dossier om tot 4 naast elkaar te vergelijken.'],
    // Dynamic ledes & provenance footers
    [/The dashboard stops at 2024\. <b>2025 is published somewhere else:<\/b> BZK released ODS overviews for the Tweede Kamer election of 29 October 2025, covering gifts from 1 January 2024 to 8 October 2025, plus a supplementary set for the final three weeks\. <b>([^<]+)<\/b> in qualifying gift records was disclosed for 2025 up to election day, against ([^ ]+ [^ ]+) in all of 2024\. The register covers parties <i>and<\/i> the entities filed beside them, and it includes items flagged for return, so this is what was disclosed, not what any party kept\./g, 'Het dashboard stopt bij 2024. <b>2025 staat elders:</b> BZK publiceerde ODS-overzichten voor de Tweede Kamerverkiezing van 29 oktober 2025 (1 jan 2024 t/m 8 okt 2025 plus een aanvulling voor de laatste drie weken). In totaal is <b>$1</b> aan giften gemeld voor 2025 t/m verkiezingsdag, tegen $2 in heel 2024. Dit betreft partijen <i>én</i> neveninstellingen, inclusief giften gemarkeerd voor terugbetaling.'],
    [/Income over 2022–2024 for every party that appears in either source\. Gift share is <b>private gifts ÷ \(private gifts \+ state subsidy\)<\/b>, computed from the embedded JSON; missing years are excluded, never replaced by zero\. <b>GroenLinks and PvdA are one party now:<\/b> they filed separately every year here, but campaigned on one list from 2023 and became PRO on 1 July 2026, so read those two rows together\. Combined they are € 20\.529\.188 over the window, more than VVD\./g, 'Inkomsten over 2022–2024 voor elke partij in een van beide bronnen. Het giftaandeel is <b>particuliere giften ÷ (giften + rijkssubsidie)</b>; ontbrekende jaren worden weggelaten, nooit op nul gezet. <b>GroenLinks en PvdA zijn nu één partij (PRO):</b> samen bedragen ze € 20.529.188 in deze periode, meer dan de VVD.'],
    [/<b>(\d+) donor-year cases<\/b> in which the same donor gave to more than one <b>filing party<\/b> in the same year; GroenLinks and PvdA filed separately throughout this period and are counted as two filers here, not as PRO\. Together these cases account for <b>(.+?)<\/b>\. Each case appears once, with the amount per party\./g, '<b>$1 donateur-jaargevallen</b> waarin dezelfde donateur in één jaar aan meer dan één <b>indienende partij</b> gaf (GL en PvdA dienden apart in). Samen goed voor <b>$2</b>.'],
    [/<b>([\d,]+) donors<\/b> gave <b>(.+?)<\/b> in 2022–2024, split into four classes by name and by the register’s own entity tags: (.+)\./g, '<b>$1 donateurlabels</b> gaven <b>$2</b> in 2022–2024, ingedeeld in vier klassen op naam en registertags: $3.'],
    [/Repository: (<a[^>]+><b>[^<]+<\/b><\/a>) · the code, the findings and every artifact below\. This page is generated from the same commit; what you are reading and what you can check are the same build\./g, 'Repository: $1 · de code, bevindingen en alle databestanden hieronder. Deze pagina komt uit dezelfde commit; wat u leest en wat u kunt controleren zijn dezelfde build.'],
    [/Basis: realised \(JV\) expenditure, expenditure axis only \(vuo='U'\), 2016-2025; the recipient register covers 2017-2024, so the same-key screen can only draw on the overlap\./g, 'Grondslag: gerealiseerde (JV) uitgaven, alleen uitgaven-as (vuo = U), 2016–2025; het ontvangersregister beslaat 2017–2024, dus de sleutelkoppeling geldt alleen op de overlap.'],
    [/Join at chapter × instrument type\. ([\d,]+) of ([\d,]+) expenditure rows carry an empty rbv_model, so no field in either register bridges the two vocabularies\./g, 'Koppeling op hoofdstuk × instrumenttype. $1 van de $2 uitgavenregels hebben een leeg rbv_model-veld, dus geen enkel veld slaat een brug tussen beide vocabulaires.'],
    [/Rijksfinancien open data \(CC-0\) · jaarverslag (\d{4}) · the personnel instrument measures which ministries use the label, not the state wage bill\./g, 'Rijksfinanciën open data (CC-0) · jaarverslag $1 · het personeelsinstrument meet welke ministeries het label gebruiken, niet de totale loonsom.'],
    [/(\d+) reports · (\d+) chapters · (\d+) serious · (\d+) imperfections · (\d+) resolved/g, '$1 rapporten · $2 hoofdstukken · $3 ernstig · $4 onvolkomenheden · $5 opgelost'],
    [/\b(\d+) serious\b/g, '$1 ernstig'],
    [/\b(\d+) resolved\b/g, '$1 opgelost'],
    [/Parsed directly from the official structured HTML summary pages of the/g, 'Direct uitgelezen van de officiële gestructureerde samenvattingspagina’s van de'],
    [/\(serious imperfection\),/g, '(ernstige onvolkomenheid),'],
    [/\(resolved in 2025\)\. This covers only the 20 official 2025 ministry audit summaries; the broader 2,677-document corpus below shows full historical coverage\./g, '(opgelost in 2025). Dit beslaat alleen de 20 officiële verantwoordingsonderzoeken 2025; het bredere corpus van 2.677 documenten hieronder toont de volledige historische dekking.'],
    [/state side · (\d+) sources · ([^·]+) · realised fase only · no network requests/g, 'rijkszijde · $1 bronnen · $2 · alleen gerealiseerde fase · geen netwerkverzoeken'],
    [/party side · (\d+) sources · ([^·]+) · no network requests/g, 'partijzijde · $1 bronnen · $2 · geen netwerkverzoeken'],
    [/(\d+) findings · (\d+) probes/g, '$1 bevindingen · $2 probes'],
    [/The 2025 column counts gifts received between 1 January and 8 October 2025\./g, 'De kolom 2025 telt giften ontvangen tussen 1 januari en 8 oktober 2025.'],
    [/Of all 2022–2024 private gifts,/g, 'Van alle particuliere giften in 2022–2024 heeft'],
    [/carry a payment date\. Comparing the 2023 Tweede Kamer election window \(22 Nov 2023\) against the/g, 'een betaaldatum. Vergelijking van het Tweede Kamer-verkiezingsvenster 2023 (22 nov 2023) met het'],
    [/separates election spikes from year-end seasonal giving\./g, 'scheidt verkiezingspieken van seizoensgebonden eindejaarsgiften.'],
    [/([\d,]+) of ([\d,]+) in-scope publications enumerated from the Rekenkamer sitemap index · no PDF read, so the body-match count is unmeasured, not zero\./g, '$1 van de $2 publicaties verzameld via de Rekenkamer-sitemap · geen PDF gelezen, dus broodtekst-treffers zijn niet gemeten (niet nul).']
  ];

  // Key long prose blocks translated by element ID
  var NL_BY_ID = {
    'st-join-src': null
  };

  function getSavedLang(){
    var q = (window.location && window.location.search) || '';
    var m = q.match(/[?&]lang=(nl|en)\b/i);
    if (m) return m[1].toLowerCase();
    try {
      var s = window.localStorage && window.localStorage.getItem('aerarium_lang');
      if (s === 'nl' || s === 'en') return s;
    } catch (e) {}
    return 'en';
  }

  var curLang = 'en';
  var isApplying = false;

  function translateText(s){
    if (!s) return s;
    var trimmed = s.trim();
    if (NL_EXACT[trimmed]) return NL_EXACT[trimmed];
    var out = trimmed;
    for (var i = 0; i < NL_REGEX.length; i++) {
      out = out.replace(NL_REGEX[i][0], NL_REGEX[i][1]);
    }
    return out;
  }

  function translateElement(el, toLang, useHtml){
    if (!el || !el.dataset) return;
    if (toLang === 'nl') {
      if (useHtml) {
        var curH = el.innerHTML;
        var origH = el.dataset.enHtml || curH;
        var nextH = translateText(origH);
        if (nextH !== origH) {
          el.dataset.enHtml = origH;
          if (curH !== nextH) el.innerHTML = nextH;
        }
      } else {
        var curT = el.textContent;
        var origT = el.dataset.enText || curT;
        var nextT = translateText(origT);
        if (nextT !== origT) {
          el.dataset.enText = origT;
          if (curT !== nextT) el.textContent = nextT;
        }
      }
    } else {
      if (useHtml && el.dataset.enHtml) {
        el.innerHTML = el.dataset.enHtml;
        delete el.dataset.enHtml;
      } else if (!useHtml && el.dataset.enText) {
        el.textContent = el.dataset.enText;
        delete el.dataset.enText;
      }
    }
  }

  function translateSubtree(root, toLang){
    if (!root || !root.querySelectorAll) return;
    var textSels = [
      '.kpi-label', '.kpi-sub', '.dl', '.ds', '.dv', '.d-block h4', '.dossier-sub',
      '.cmp-btn', '.compare-picker-lbl', '.cmp-metric-col', '.cmp-m', '.cmp-col-sub',
      '.cmp-cell-val span', '.stbtn', '.sec-head h2', '.subhead h3', '.phase-tag',
      '#state-shift-pills .mpill', '#state-shift-new > span:first-child',
      '.art-tab', '.art-parts .muted', '.d-tcol .dt-v',
      'th', 'tbody th', 'td .na', 'td .muted', 'footer span:first-child',
      '#st-join-visual > div:first-child'
    ].join(', ');
    Array.prototype.slice.call(root.querySelectorAll(textSels)).forEach(function(el){
      if (el.tagName === 'TH' && el.children && el.children.length > 0) {
        // Translate the leading text node inside <th> while keeping <span class="unit"> intact
        var first = el.firstChild;
        if (first && first.nodeType === 3) {
          if (toLang === 'nl') {
            var orig = el.dataset.enTh || first.textContent;
            var tr = translateText(orig);
            if (tr !== orig.trim()) { el.dataset.enTh = orig; first.textContent = tr; }
          } else if (el.dataset.enTh) {
            first.textContent = el.dataset.enTh; delete el.dataset.enTh;
          }
        }
        return;
      }
      translateElement(el, toLang, false);
    });

    var htmlSels = '#state-phase-banner, #state-shift-note, .d-note, #party-compare-grid > .panelnote, #state-compare-grid > .panelnote, #latest-lede, #map-lede, #cross-lede, #typ-lede, #typ-note, #prov-repo, #rk-selected, #st-join-basis, #st-spend-src, #st-join-src, #rk-src';
    Array.prototype.slice.call(root.querySelectorAll(htmlSels)).forEach(function(el){
      translateElement(el, toLang, true);
    });
  }

  function applyLang(lang){
    isApplying = true;
    try {
      curLang = (lang === 'nl') ? 'nl' : 'en';
      var dict = I18N[curLang];
      if (document.documentElement) document.documentElement.lang = curLang;
      try { if (window.localStorage) window.localStorage.setItem('aerarium_lang', curLang); } catch (e) {}

      Array.prototype.slice.call(document.querySelectorAll('[data-i18n]') || []).forEach(function(el){
        var k = el.getAttribute('data-i18n');
        if (curLang === 'nl') {
          if (!el.dataset.enOrig) el.dataset.enOrig = el.textContent;
          if (dict[k]) el.textContent = dict[k];
        } else {
          if (el.dataset.enOrig) el.textContent = el.dataset.enOrig;
          else if (dict[k]) el.textContent = dict[k];
        }
      });
      Array.prototype.slice.call(document.querySelectorAll('[data-i18n-html]') || []).forEach(function(el){
        var k = el.getAttribute('data-i18n-html');
        if (curLang === 'nl') {
          if (!el.dataset.enOrigHtml) el.dataset.enOrigHtml = el.innerHTML;
          if (dict[k]) el.innerHTML = dict[k];
        } else {
          if (el.dataset.enOrigHtml) el.innerHTML = el.dataset.enOrigHtml;
          else if (dict[k]) el.innerHTML = dict[k];
        }
      });

      var srcBtn = document.getElementById('src-toggle');
      var srcDrawer = document.getElementById('src-drawer');
      if (srcBtn && srcDrawer) {
        var isOpen = srcDrawer.classList && srcDrawer.classList.contains('open');
        srcBtn.textContent = isOpen ? dict.src_open : dict.src_closed;
      }
      var allBtn = document.getElementById('show-all-btn');
      if (allBtn && document.body && document.body.classList) {
        var isAll = document.body.classList.contains('show-all');
        allBtn.textContent = isAll ? dict.back_tabs : dict.show_all;
      }

      Array.prototype.slice.call(document.querySelectorAll('.lang-btn[data-lang]') || []).forEach(function(b){
        var on = b.getAttribute('data-lang') === curLang;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });

      translateSubtree(document, curLang);
      if (typeof window !== 'undefined' && typeof window.__aerariumRefreshRevenue === 'function') {
        window.__aerariumRefreshRevenue();
      }
      if (typeof window !== 'undefined' && typeof window.__aerariumRefreshOverhead === 'function') {
        window.__aerariumRefreshOverhead();
      }
    } finally {
      isApplying = false;
    }
  }

  // Re-apply NL translations whenever any interactive explorer panel updates
  if (typeof MutationObserver === 'function') {
    var mainEl = document.querySelector('main');
    if (mainEl) {
      var obs = new MutationObserver(function(){
        if (curLang === 'nl' && !isApplying) {
          isApplying = true;
          try { translateSubtree(mainEl, 'nl'); } finally { isApplying = false; }
        }
      });
      obs.observe(mainEl, { childList: true, subtree: true });
    }
  }

  Array.prototype.slice.call(document.querySelectorAll('.lang-btn[data-lang]') || []).forEach(function(b){
    b.addEventListener('click', function(){
      applyLang(b.getAttribute('data-lang'));
    });
  });

  var initial = getSavedLang();
  if (initial === 'nl') applyLang('nl');
})();


/* ------------------------------------------------------------------------------------------
   Shareable link button (#share-btn) + Inline Bilingual Glossary Popover (.gloss-btn / #gloss-pop)
   ------------------------------------------------------------------------------------------ */
(function(){
  'use strict';

  var GLOSSARY = {
    jv_owb: {
      en: { term: 'JV vs. OWB (Budget Phases)', body: 'JV (Jaarverslag) is realised expenditure from audited annual accounts. OWB (Ontwerpbegroting) is the proposed budget plan submitted on Prinsjesdag — a ceiling, not spent money. Never sum JV and OWB.' },
      nl: { term: 'JV vs. OWB (Begrotingsfasen)', body: 'JV (Jaarverslag) zijn de gerealiseerde uitgaven uit de jaarrekening. OWB (Ontwerpbegroting) is het voorgestelde begrotingsplan van Prinsjesdag — een plafond, geen uitgegeven geld. Tel JV en OWB nooit bij elkaar op.' }
    },
    outside: {
      en: { term: 'Outside-Appropriation Overshoot', body: 'Recipient-register payments (especially healthcare Zvw/Wlz and social funds) that vastly exceed the appropriated budget line because they are funded via premiums and off-budget funds rather than the annual appropriation.' },
      nl: { term: 'Buiten de begroting gefinancierd', body: 'Betalingen in het ontvangersregister (vooral zorg Zvw/Wlz en sociale fondsen) die de begrotingsregel ver overstijgen omdat ze via premies en fondsen buiten de reguliere begroting worden gefinancierd.' }
    },
    rung6: {
      en: { term: 'Rung 6 — Algemene Rekenkamer', body: 'The 6th rung of public-money accountability: independent audit by the Netherlands Court of Audit (Algemene Rekenkamer). Here we show the 20 official 2025 Verantwoordingsonderzoek verdicts (published 20 May 2026) alongside the 2,677-document title index.' },
      nl: { term: 'Trede 6 — Algemene Rekenkamer', body: 'De 6e trede van verantwoording: onafhankelijke controle door de Algemene Rekenkamer. Hier tonen we de 20 officiële oordelen uit het Verantwoordingsonderzoek 2025 (20 mei 2026) naast de volledige titel-index van 2.677 publicaties.' }
    },
    neven: {
      en: { term: 'Neveninstellingen (Ancillary Entities)', body: 'Foundations and associations legally linked to a political party — such as scientific bureaus (think tanks), youth wings, international foundations, and campaign-support foundations. Under the Wfpp they must be disclosed alongside the party.' },
      nl: { term: 'Neveninstellingen', body: 'Stichtingen en verenigingen die aan een politieke partij zijn gelieerd — zoals wetenschappelijke bureaus, jongerenorganisaties, internationale stichtingen en campagnestichtingen. Onder de Wfpp moeten hun giften worden gemeld.' }
    },
    nfrp: {
      en: { term: 'NFRP (Chapter V, Foreign Affairs)', body: 'Nederlands Fonds voor Regionale Partnerschappen (formerly MATRA). Its "Politieke Partijen" window is the one place in the national recipient register where the state names party-linked international foundations directly.' },
      nl: { term: 'NFRP (Hoofdstuk V, Buitenlandse Zaken)', body: 'Nederlands Fonds voor Regionale Partnerschappen (voorheen MATRA). Het loket "Politieke Partijen" is de enige plek in het rijksregister waar de staat internationale partijstichtingen met naam als ontvanger vermeldt.' }
    },
    stat_premiums: {
      en: { term: 'Statutory Social Premiums (Wettelijke premies)', body: 'Mandatory public social insurance contributions levied on wages and income to fund AOW (state pension), Zvw (healthcare), Wlz (long-term care), WIA/Aof (disability), and WW (unemployment). They are legally distinct from general taxes and flow into dedicated social security funds.' },
      nl: { term: 'Wettelijke sociale premies', body: 'Verplichte publieke premies op loon en inkomen voor AOW, Zvw (zorg), Wlz (langdurige zorg), WIA/Aof (arbeidsongeschiktheid) en WW. Ze vloeien naar afzonderlijke sociale fondsen en niet naar de algemene rijksbegroting.' }
    },
    direct_vs_indirect: {
      en: { term: 'Direct vs. Indirect Taxes & In-Kind Services', body: 'CBS 84493NED measures direct income taxes, statutory social/health premiums, and cash transfers (benefits & toeslagen) per household. It excludes indirect taxes (BTW, excise, energy tax) and in-kind public services (hospitals, schools, roads, defence).' },
      nl: { term: 'Directe vs. indirecte belastingen & voorzieningen in natura', body: 'CBS 84493NED meet directe inkomstenbelasting, wettelijke premies en geldoverdrachten (uitkeringen & toeslagen) per huishouden. Indirecte belastingen (btw, accijnzen, energiebelasting) en diensten in natura (zorg, onderwijs, wegen, defensie) zitten hier niet in.' }
    }
  };

  // Share button: copy current deep-linked URL to clipboard
  var shareBtn = document.getElementById('share-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function(){
      var url = (typeof window !== 'undefined' && window.location) ? window.location.href : '';
      var isNl = document.documentElement && document.documentElement.lang === 'nl';
      var doneLabel = isNl ? '✓ Link gekopieerd' : '✓ Link copied';
      var prevLabel = shareBtn.textContent;
      function markCopied(){
        shareBtn.textContent = doneLabel;
        shareBtn.classList.add('copied');
        setTimeout(function(){
          shareBtn.classList.remove('copied');
          shareBtn.textContent = prevLabel;
        }, 1800);
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(markCopied, markCopied);
      } else {
        markCopied();
      }
    });
  }

  // Inline glossary popover
  var pop = document.getElementById('gloss-pop');
  if (pop) {
    function closePop(){
      pop.classList.remove('on');
      pop.setAttribute('aria-hidden', 'true');
    }
    function openPop(key, anchor){
      var entry = GLOSSARY[key];
      if (!entry) return;
      var lang = (document.documentElement && document.documentElement.lang === 'nl') ? 'nl' : 'en';
      var data = entry[lang] || entry.en;
      pop.innerHTML =
        '<div class="gp-head">' +
          '<span class="gp-term">' + data.term + '</span>' +
          '<button type="button" class="gp-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<p class="gp-body">' + data.body + '</p>';
      pop.classList.add('on');
      pop.setAttribute('aria-hidden', 'false');
      if (anchor && typeof anchor.getBoundingClientRect === 'function') {
        var r = anchor.getBoundingClientRect();
        var top = Math.min((window.innerHeight || 700) - 180, r.bottom + 8);
        var left = Math.max(12, Math.min((window.innerWidth || 1000) - 356, r.left - 20));
        pop.style.top = Math.max(12, top) + 'px';
        pop.style.left = left + 'px';
      }
      var closeBtn = pop.querySelector('.gp-close');
      if (closeBtn) closeBtn.addEventListener('click', closePop);
    }

    document.addEventListener('click', function(e){
      var t = e.target;
      var gbtn = (t && t.closest) ? t.closest('.gloss-btn[data-gloss]') : null;
      if (gbtn) {
        e.preventDefault();
        e.stopPropagation();
        openPop(gbtn.getAttribute('data-gloss'), gbtn);
        return;
      }
      if (pop.classList.contains('on') && !(t && t.closest && t.closest('#gloss-pop'))) {
        closePop();
      }
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape') closePop();
    });
  }
})();

