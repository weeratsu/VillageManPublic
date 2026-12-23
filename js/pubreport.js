/* VillageManPublic - standalone resident-facing Common-area Utility Report.
   Reads window.VILLAGEMAN_DATA (exported from the VillageMan app, pushed to this public repo).
   No localStorage, no private data, no photo/receipt links. */
(function(){
"use strict";

// ---- minimal util (mirrors the app's CM_UTIL for the fields this report uses) ----
function fmtMoney(n){ var v=Number(n)||0; return '\u0e3f'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
function fmtDate(iso){ if(!iso) return ''; var p=String(iso).split('-'); if(p.length!==3) return iso; return p[2]+'/'+p[1]+'/'+p[0]; }
function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
function fmtRate(n){ var v=Number(n)||0; return v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:4}); }
var U={ fmtMoney:fmtMoney, fmtDate:fmtDate, esc:esc, fmtRate:fmtRate };

function _data(){ return (window.VILLAGEMAN_DATA && typeof window.VILLAGEMAN_DATA==='object') ? window.VILLAGEMAN_DATA : {meters:[],utility_bills:[]}; }

var _pubYear=new Date().getFullYear();
var _pubSort='period', _pubAsc=false;
function setPubYear(y){ _pubYear=parseInt(y,10)||new Date().getFullYear(); renderPubReport(); }
function _pubSortVal(b,col){
  var isSplit=!!b.split_meter;
  if(col==='period') return b.period||'';
  if(col==='meter') return String(b.central_meter_no||b.meter_no||b.installation||'').toLowerCase();
  if(col==='prev') return isSplit?(Number(b.central_prev)||0):(Number(b.prev_reading)||0);
  if(col==='pres') return isSplit?(Number(b.central_present)||0):(Number(b.present_reading)||0);
  if(col==='units') return isSplit?(Number(b.central_units)||0):(Number(b.units_used)||0);
  if(col==='energy') return isSplit?(Number(b.central_energy)||0):(Number(b.energy_charge)||0);
  if(col==='vat') return isSplit?(Number(b.central_vat)||0):(Number(b.vat)||0);
  if(col==='total') return isSplit?(Number(b.central_amount)||0):(Number(b.total_amount)||0);
  if(col==='status') return b.paid?1:0;
  return b.period||'';
}
function setPubSort(col){ if(_pubSort===col){ _pubAsc=!_pubAsc; } else { _pubSort=col; _pubAsc=true; } renderPubReport(); }
function _pubArrow(col){ if(_pubSort!==col) return ''; return _pubAsc?' \u25b2':' \u25bc'; }

function _pubSmooth(p){
  var d='M'+p[0][0].toFixed(1)+','+p[0][1].toFixed(1);
  for(var i=0;i<p.length-1;i++){ var a=p[i-1]||p[i], b=p[i], c=p[i+1], e=p[i+2]||c;
    d+=' C'+(b[0]+(c[0]-a[0])/6).toFixed(1)+','+(b[1]+(c[1]-a[1])/6).toFixed(1)+' '+(c[0]-(e[0]-b[0])/6).toFixed(1)+','+(c[1]-(e[1]-b[1])/6).toFixed(1)+' '+c[0].toFixed(1)+','+c[1].toFixed(1); }
  return d;
}
var _pubU=false; try{ _pubU=localStorage.getItem('vm_pub_metric')==='units'; }catch(e){}
function _pubF(v){ return _pubU?(Math.round(v).toLocaleString('en-US')+' \u0e2b\u0e19\u0e48\u0e27\u0e22'):U.fmtMoney(v); }
function setPubMetric(m){ _pubU=m==='units'; try{ localStorage.setItem('vm_pub_metric',m); }catch(e){} renderPubReport(); }
window.setPubMetric=setPubMetric;
function _pubMonthlyCostChart(bills){
  var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var vals=[]; for(var i=0;i<12;i++) vals.push(0);
  (bills||[]).forEach(function(b){ var pp=(b.period||'').split('-'); if(pp.length<2) return; var mi=parseInt(pp[1],10)-1; if(mi<0||mi>11) return; vals[mi]+=_pubU?(b.split_meter?(Number(b.central_units)||0):(Number(b.units_used)||0)):(b.split_meter?(Number(b.central_amount)||0):(Number(b.total_amount)||0)); });
  var _m=(window.innerWidth||1000)<640, W=_m?360:640,H=_m?250:210,padT=26,padB=28,padL=8,padR=8,n=12,bw=(W-padL-padR)/n,h=H-padT-padB;
  var max=Math.max.apply(null, vals.concat([1]))*1.12;
  var X=function(k){ return padL+k*bw+bw/2; }, Y=function(v){ return H-padB-(v/max)*h; };
  var pts=[]; for(var k=0;k<n;k++){ if(vals[k]>0) pts.push([X(k),Y(vals[k]),vals[k],k]); }
  var out='<defs><linearGradient id="pubArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--primary)" stop-opacity=".16"/><stop offset="100%" stop-color="var(--primary)" stop-opacity="0"/></linearGradient></defs>';
  for(var g=0;g<=3;g++){ var gy=padT+h*g/3; out+='<line x1="'+padL+'" x2="'+(W-padR)+'" y1="'+gy.toFixed(1)+'" y2="'+gy.toFixed(1)+'" stroke="var(--border)" stroke-width=".6"/>'; }
  for(var m=0;m<n;m++) out+='<text x="'+X(m).toFixed(1)+'" y="'+(H-padB+18)+'" text-anchor="middle" font-size="'+(_m?10:11)+'" fill="var(--text3)">'+(_m?MON[m].charAt(0):MON[m])+'</text>';
  if(pts.length){
    var avg=(window._pubAvg30>0&&!_pubU)?window._pubAvg30:(_pubU&&window._pubAvgU30>0)?window._pubAvgU30:pts.reduce(function(s,p){return s+p[2];},0)/pts.length, ay=Y(avg);
    if(pts.length>1){
      var line=_pubSmooth(pts);
      out+='<path d="'+line+' L'+pts[pts.length-1][0].toFixed(1)+','+(H-padB)+' L'+pts[0][0].toFixed(1)+','+(H-padB)+' Z" fill="url(#pubArea)"/>';
      out+='<path d="'+line+'" fill="none" stroke="var(--primary)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    out+='<line x1="'+padL+'" x2="'+(W-padR)+'" y1="'+ay.toFixed(1)+'" y2="'+ay.toFixed(1)+'" stroke="var(--error)" stroke-width=".8" stroke-dasharray="4 4" opacity=".7"/>';
    var _bw=_m?112:128, _bx=W-padR-_bw, _note=window._pubAvgDays>0, _bh=_note?30:16, _xl=Math.min(_bx,W-padR-175)-12;
    var _ov=function(y0,y1){ var o=0; pts.forEach(function(p){ if(p[0]<_xl) return; var a=p[1]-22, b=p[1]+5; o+=Math.max(0,Math.min(y1,b)-Math.max(y0,a)); }); return o; };
    var _upT=ay-2-_bh, _dnT=ay+3, _top=(_ov(_upT,_upT+_bh)<=_ov(_dnT,_dnT+_bh))?_upT:_dnT; if(_top<2) _top=_dnT; if(_top+_bh>H-padB) _top=_upT;
    out+='<rect x="'+_bx+'" y="'+_top.toFixed(1)+'" width="'+_bw+'" height="16" rx="6" fill="var(--error)" opacity=".12"/>';
    out+='<text x="'+(W-padR-6)+'" y="'+(_top+12).toFixed(1)+'" text-anchor="end" font-size="'+(_m?10:11)+'" font-weight="700" fill="var(--error)">\u0e40\u0e09\u0e25\u0e35\u0e48\u0e22 '+_pubF(avg)+'</text>';
    if(_note) out+='<text x="'+(W-padR-6)+'" y="'+(_top+27).toFixed(1)+'" text-anchor="end" font-size="'+(_m?8.5:9)+'" fill="var(--text3)">\u0e04\u0e34\u0e14\u0e15\u0e32\u0e21\u0e27\u0e31\u0e19: \u0e22\u0e2d\u0e14\u0e23\u0e27\u0e21 \u00f7 '+window._pubAvgDays+' \u0e27\u0e31\u0e19 \u00d7 30</text>';
    var mx=pts.reduce(function(a,p){return p[2]>a[2]?p:a;},pts[0]);
    pts.forEach(function(p){
      var top=p===mx;
      out+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(top?3:2.2)+'" fill="var(--bg2,#fff)" stroke="'+(top?'var(--error)':'var(--primary)')+'" stroke-width="1.2"><title>'+MON[p[3]]+': '+_pubF(p[2])+'</title></circle>';
      out+='<text x="'+p[0].toFixed(1)+'" y="'+(p[1]-9).toFixed(1)+'" text-anchor="middle" font-size="'+(_m?11:12)+'" font-weight="600" fill="'+(top?'var(--error)':'var(--text2)')+'">'+Math.round(p[2]).toLocaleString('en-US')+'</text>';
    });
  } else {
    out+='<text x="'+(W/2)+'" y="'+(H/2)+'" text-anchor="middle" font-size="10" fill="var(--text3)">-</text>';
  }
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block" preserveAspectRatio="xMidYMid meet">'+out+'</svg>';
}
function _calcSteps(b){
  var mainUnits=Number(b.units_used)||0, cu=Number(b.central_units)||0;
  var ce=(b.central_energy!=null)?Number(b.central_energy):null, cf=(b.central_ft!=null)?Number(b.central_ft):null, cv=(b.central_vat!=null)?Number(b.central_vat):null;
  var ca=Number(b.central_amount)||0, energyTot=(b.energy_charge!=null)?Number(b.energy_charge):null;
  var ratePerUnit=(energyTot!=null && mainUnits>0)?(energyTot/mainUnits):null;
  var S=function(n,label,val){ return '<div style="display:flex;justify-content:space-between;gap:10px;padding:2px 0"><span><b>'+n+'.</b> '+label+'</span><span style="white-space:nowrap">'+val+'</span></div>'; };
  var dash='<span class="text-muted">-</span>', h='';
  h+=S(1,'\u0e04\u0e48\u0e32\u0e1e\u0e25\u0e31\u0e07\u0e07\u0e32\u0e19\u0e23\u0e27\u0e21 (energy) \u00f7 \u0e2b\u0e19\u0e48\u0e27\u0e22\u0e23\u0e27\u0e21', (energyTot!=null?U.fmtMoney(energyTot):dash)+' \u00f7 '+(mainUnits?Math.round(mainUnits):dash));
  h+=S(2,'= \u0e23\u0e32\u0e04\u0e32\u0e15\u0e48\u0e2d\u0e2b\u0e19\u0e48\u0e27\u0e22', (ratePerUnit!=null?U.fmtMoney(ratePerUnit):dash));
  var ftRate=(cf!=null && cu>0)?(cf/cu):null;
  var preVat=((ce!=null?ce:0)+(cf!=null?cf:0));
  h+=S(3,'\u00d7 \u0e2b\u0e19\u0e48\u0e27\u0e22\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07 ('+Math.round(cu)+')'+((b._days>0&&cu>0)?' <span style="font-size:10px;color:var(--text3)">&middot; '+b._days+' \u0e27\u0e31\u0e19 &middot; \u0e40\u0e09\u0e25\u0e35\u0e48\u0e22 '+(cu/b._days).toFixed(1)+' \u0e2b\u0e19\u0e48\u0e27\u0e22/\u0e27\u0e31\u0e19</span>':''), (ce!=null?('<span class="text-muted" style="font-size:10px">('+(ratePerUnit!=null?U.fmtMoney(ratePerUnit):dash)+' \u00d7 '+Math.round(cu)+') = </span>'+U.fmtMoney(ce)):dash));
  h+=S(4,'+ Ft (\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07)', (cf!=null?('<span class="text-muted" style="font-size:10px">('+(ftRate!=null?U.fmtRate(ftRate):dash)+' \u00d7 '+Math.round(cu)+') = </span>'+U.fmtMoney(cf)):dash));
  h+=S(5,'+ VAT 7%', (cv!=null?('<span class="text-muted" style="font-size:10px">('+U.fmtMoney(preVat)+' \u00d7 7%) = </span>'+U.fmtMoney(cv)):dash));
  h+=S(6,'<b>= \u0e22\u0e2d\u0e14\u0e04\u0e48\u0e32\u0e44\u0e1f\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07\u0e17\u0e35\u0e48\u0e15\u0e49\u0e2d\u0e07\u0e40\u0e01\u0e47\u0e1a</b>', '<b>'+U.fmtMoney(ca)+'</b>');
  h+='<div style="font-size:9px;color:var(--text3);margin-top:4px">* \u0e04\u0e48\u0e32\u0e1a\u0e23\u0e34\u0e01\u0e32\u0e23\u0e44\u0e21\u0e48\u0e23\u0e27\u0e21\u0e43\u0e19\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07 (\u0e40\u0e1b\u0e47\u0e19\u0e04\u0e48\u0e32\u0e21\u0e34\u0e40\u0e15\u0e2d\u0e23\u0e4c\u0e02\u0e2d\u0e07\u0e1a\u0e49\u0e32\u0e19)</div>';
  return h;
}

/* Meter photo for a bill: look it up in meter-photos/photo_index.js (written by the organizer,
   copied here by copy_photos_to_public.py), keyed <cat>/<year>/<meterNo>_<period>; fall back to
   the snapshot's meter_photo_rel. Works for new periods without any "Export for web". */
function _photoFor(b, meterById){
  var idx=window.VM_PHOTO_INDEX, period=b.period||'';
  if(idx && period){
    var m=(meterById||{})[b.meter_id]||{};
    var no=String(b.central_meter_no||m.installation||m.meter_no||m.ca_no||'');
    var t=String(b.utility_type||m.utility_type||'').toLowerCase();
    var cat=(t.indexOf('w')===0||t.indexOf('water')>=0)?'water':'electricity';
    var key=cat+'/'+period.split('-')[0]+'/'+no+'_'+period;
    if(no && idx[key] && idx[key].file) return 'meter-photos/'+idx[key].file;
  }
  return b.meter_photo_rel||'';
}

function renderPubReport(){
  var el=document.getElementById('pub-root'); if(!el) return;
  var D=_data();
  var meters=D.meters||[];
  var _meterById={}; meters.forEach(function(m){ _meterById[m.id]=m; });
  function _meterNo(b){ if(b&&b.central_meter_no) return b.central_meter_no; var m=_meterById[b.meter_id]; if(!m) return '-'; return m.installation||m.meter_no||m.ca_no||'-'; }
  function _prevPeriod(p){ var a=String(p||'').split('-'); var y=+a[0], m=+a[1]-1; if(m<1){m=12;y--;} return y+'-'+(m<10?'0':'')+m; }
  function _startDate(b){
    var pp=_prevPeriod(b.period), pb=(D.utility_bills||[]).filter(function(x){ return x.meter_id===b.meter_id && x.period===pp && x.central_date; })[0];
    if(pb) return U.fmtDate(pb.central_date);
    var idx=window.VM_PHOTO_INDEX||{}, no=String(_meterNo(b)), cat=(String(b.utility_type||'').indexOf('w')===0)?'water':'electricity';
    var e=idx[cat+'/'+pp.split('-')[0]+'/'+no+'_'+pp];
    return (e&&e.file)?_dateFromName(e.file):'';
  }
  function _days(b){ var s=_startDate(b), e=b.central_date?U.fmtDate(b.central_date):''; if(!s||!e) return 0; var pa=s.split('/'), pe=e.split('/'); return Math.round((new Date(+pe[2],+pe[1]-1,+pe[0])-new Date(+pa[2],+pa[1]-1,+pa[0]))/864e5); }
  var bills=(D.utility_bills||[]).filter(function(b){ if(b.home_only) return false; var y=(b.period||'').split('-')[0]; return parseInt(y,10)===_pubYear; });
  var ys={}; (D.utility_bills||[]).forEach(function(b){ var y=(b.period||'').split('-')[0]; if(y) ys[y]=1; }); ys[String(_pubYear)]=1; ys[String(new Date().getFullYear())]=1;
  var yearList=Object.keys(ys).sort(function(a,b){return b-a;});
  var yearOpts=yearList.map(function(y){ return '<option value="'+y+'"'+(parseInt(y,10)===_pubYear?' selected':'')+'>'+y+'</option>'; }).join('');
  var totCentral=0,nSplit=0,nFlat=0,cUnits=0;
  bills.forEach(function(b){ if(b.split_meter){ nSplit++; totCentral+=Number(b.central_amount)||0; cUnits+=Number(b.central_units)||0; } else { nFlat++; totCentral+=Number(b.total_amount)||0; cUnits+=Number(b.units_used)||0; } });
  var months=bills.length, avg=months?totCentral/months:0;
  var _dTot=0; bills.forEach(function(b){ var d=0; try{ d=_days(b); }catch(e){} _dTot+=(d>0?d:30); }); if(_dTot>0) avg=totCentral/_dTot*30; window._pubAvg30=avg; window._pubAvgDays=_dTot; window._pubAvgU30=_dTot>0?cUnits/_dTot*30:0;
  var kpi=function(label,val,cls,sub){ return '<div class="kpi"><div class="kpi-label">'+label+'</div><div class="kpi-val '+(cls||'')+'">'+val+'</div>'+(sub?'<div style="font-size:9px;color:var(--text3);margin-top:2px">'+sub+'</div>':'')+'</div>'; };
  var sorted=bills.slice().sort(function(a,b){ var va=_pubSortVal(a,_pubSort),vb=_pubSortVal(b,_pubSort),r; if(typeof va==='number'&&typeof vb==='number'){r=va-vb;}else{r=String(va).localeCompare(String(vb));} if(r===0){r=(a.period||'').localeCompare(b.period||'');} return _pubAsc?r:-r; });
  var _row=function(b){
    var isSplit=!!b.split_meter;
    var typ=(b.utility_type==='water')?'\u0e19\u0e49\u0e33':'\u0e44\u0e1f';
    var central=isSplit?(Number(b.central_amount)||0):(Number(b.total_amount)||0);
    var units=isSplit?(Number(b.central_units)||0):(Number(b.units_used)||0);
    var prev=isSplit?(Number(b.central_prev)||0):(Number(b.prev_reading)||0);
    var pres=isSplit?(Number(b.central_present)||0):(Number(b.present_reading)||0);
    var energy=isSplit?((b.central_energy!=null)?Number(b.central_energy):null):((b.energy_charge!=null)?Number(b.energy_charge):null);
    var vat=isSplit?((b.central_vat!=null)?Number(b.central_vat):null):((b.vat!=null)?Number(b.vat):null);
    var meterNo=U.esc(_meterNo(b)), dash='<span class="text-muted">-</span>';
    var expBtn=isSplit?('<button class="lnk" title="\u0e14\u0e39\u0e27\u0e34\u0e18\u0e35\u0e04\u0e34\u0e14" onclick="pubToggle(\''+b.id+'\')"><i class="fa-solid fa-caret-right" id="pc-'+b.id+'"></i></button> '):'';
    var r='<tr>'
      +'<td><span class="pub-per">'+expBtn+U.esc(b.period||'-')+'</span>'+(function(){ var d=_days(b); return d>0?' <span class="pub-days" style="font-size:10px;color:var(--text3)">('+d+' \u0e27\u0e31\u0e19)</span>':''; })()+'</td><td>'+typ+'</td><td>'+meterNo+'</td>'
      +'<td class="r">'+Math.round(prev)+'</td><td class="r">'+Math.round(pres)+'</td><td class="r">'+Math.round(units)+'</td>'
      +'<td class="r">'+(energy!=null?U.fmtMoney(energy):dash)+'</td><td class="r">'+(vat!=null?U.fmtMoney(vat):dash)+'</td>'
      +'<td class="r"><b>'+U.fmtMoney(central)+'</b></td>'
      +'<td class="r">'+(b.paid?'<span class="tag tag-active">\u0e08\u0e48\u0e32\u0e22\u0e41\u0e25\u0e49\u0e27</span>':'<span class="tag tag-planned">\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e08\u0e48\u0e32\u0e22</span>')+(b.paid&&b.paid_date?('<div style="font-size:8px;color:var(--text3);margin-top:2px">'+U.fmtDate(b.paid_date)+'</div>'):'')+(b.paid?(b.reimbursed?'<div style="margin-top:3px"><span class="tag rb-done">\u0e40\u0e1a\u0e34\u0e01\u0e41\u0e25\u0e49\u0e27</span>'+(b.reimb_proof?' <a href="#" class="rb-proof" title="\u0e14\u0e39\u0e2b\u0e25\u0e31\u0e01\u0e10\u0e32\u0e19\u0e01\u0e32\u0e23\u0e40\u0e1a\u0e34\u0e01" onclick="pubViewMedia(this.getAttribute(\'data-src\'),event);return false;" data-src="'+U.esc(b.reimb_proof)+'"><i class="fa-solid fa-receipt"></i></a>':'')+(b.reimbursed_date?'<div style="font-size:8px;color:var(--text3)">'+U.fmtDate(b.reimbursed_date)+'</div>':'')+'</div>':'<div style="margin-top:3px"><span class="tag rb-pend">\u0e04\u0e49\u0e32\u0e07\u0e40\u0e1a\u0e34\u0e01</span></div>'):'')+'</td>'
      +'<td class="r">'+(function(){
        var src=_photoFor(b, _meterById); if(!src) return dash;
        var sd=_dateFromName(src); return '<a href="#" class="pub-thumb" onclick="pubViewMedia(this.getAttribute(\'data-src\'),event);return false;" data-src="'+U.esc(src)+'"><img src="'+U.esc(src)+'" loading="lazy" alt="" onerror="this.parentNode.innerHTML=\'<i class=&quot;fa-solid fa-camera text-primary&quot;></i>\'"></a>'+(sd?'<div class="pub-shot"><i class="fa-solid fa-camera"></i> '+sd+'</div>':'');
      })()+'</td>'
      +'</tr>';
    if(isSplit){
      r+='<tr class="pub-detail" id="pd-'+b.id+'" style="display:none;background:var(--bg2)"><td colspan="11" style="padding:10px 14px;font-size:11px;line-height:1.6">'
        +'<div style="font-weight:700;margin-bottom:4px"><i class="fa-solid fa-calculator"></i> \u0e27\u0e34\u0e18\u0e35\u0e04\u0e34\u0e14\u0e22\u0e2d\u0e14\u0e04\u0e48\u0e32\u0e44\u0e1f\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07 ('+U.esc(b.period||'')+')</div>'
        +(b.central_date?'<div style="margin-bottom:4px;font-size:10px;color:var(--text2)"><i class="fa-solid fa-calendar-day"></i> \u0e23\u0e2d\u0e1a\u0e01\u0e32\u0e23\u0e43\u0e0a\u0e49\u0e44\u0e1f: <b>'+(function(){ var s=_startDate(b), e=U.fmtDate(b.central_date); if(!s) return e; var pa=s.split('/'), pe=e.split('/'); var d=Math.round((new Date(+pe[2],+pe[1]-1,+pe[0])-new Date(+pa[2],+pa[1]-1,+pa[0]))/864e5); return s+' - '+e+(d>0?' ('+d+' \u0e27\u0e31\u0e19)':''); })()+'</b></div>':'')+'<div style="max-width:460px">'+_calcSteps((b._days=_days(b),b))+'</div>'
        +'<div style="margin-top:6px;font-size:10px;color:var(--text3)">\u0e2b\u0e19\u0e48\u0e27\u0e22\u0e23\u0e27\u0e21\u0e17\u0e31\u0e49\u0e07\u0e1a\u0e34\u0e25 '+Math.round(Number(b.units_used)||0)+' \u2014 \u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07 '+Math.round(Number(b.central_units)||0)+' / \u0e1a\u0e49\u0e32\u0e19 '+Math.round(Number(b.home_units)||0)+'</div>'
        +'</td></tr>';
    }
    return r;
  };

  var _isDone=function(b){ return !!(b.paid&&b.reimbursed); };
  var _gP=sorted.filter(function(b){ return !_isDone(b); }), _gD=sorted.filter(_isDone);
  var _gs=function(a){ return a.reduce(function(x,b){ return x+(b.split_meter?(Number(b.central_amount)||0):(Number(b.total_amount)||0)); },0); };
  var _gh=function(id,icon,label,arr,open,cls){ return '<tbody><tr class="pub-grp '+cls+'" onclick="pubGrp(\''+id+'\')"><td colspan="11"><i class="fa-solid fa-caret-'+(open?'down':'right')+'" id="gi-'+id+'"></i> '+icon+' <b>'+label+'</b> <span class="pub-gsub">'+arr.length+' \u0e07\u0e27\u0e14 &middot; '+U.fmtMoney(_gs(arr))+'</span></td></tr></tbody>'
    +'<tbody id="g-'+id+'"'+(open?'':' style="display:none"')+'>'+arr.map(_row).join('')+'</tbody>'; };
  var rows=(_gP.length?_gh('pend','<i class="fa-solid fa-hourglass-half"></i>','\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e40\u0e1a\u0e34\u0e01',_gP,true,'g-pend'):'')+(_gD.length?_gh('done','<i class="fa-solid fa-circle-check"></i>','\u0e40\u0e1a\u0e34\u0e01\u0e41\u0e25\u0e49\u0e27',_gD,false,'g-done'):'');
  var head='<table class="tbl"><thead><tr>'
    +'<th style="cursor:pointer" onclick="setPubSort(\'period\')">\u0e07\u0e27\u0e14'+_pubArrow('period')+'</th><th>\u0e1b\u0e23\u0e30\u0e40\u0e20\u0e17</th><th style="cursor:pointer" onclick="setPubSort(\'meter\')">\u0e40\u0e25\u0e02\u0e21\u0e34\u0e40\u0e15\u0e2d\u0e23\u0e4c'+_pubArrow('meter')+'</th>'
    +'<th class="r" style="cursor:pointer" onclick="setPubSort(\'prev\')">\u0e40\u0e25\u0e02\u0e40\u0e01\u0e48\u0e32'+_pubArrow('prev')+'</th><th class="r" style="cursor:pointer" onclick="setPubSort(\'pres\')">\u0e40\u0e25\u0e02\u0e43\u0e2b\u0e21\u0e48'+_pubArrow('pres')+'</th><th class="r" style="cursor:pointer" onclick="setPubSort(\'units\')">\u0e2b\u0e19\u0e48\u0e27\u0e22'+_pubArrow('units')+'</th><th class="r" style="cursor:pointer" onclick="setPubSort(\'energy\')">\u0e04\u0e48\u0e32\u0e1e\u0e25\u0e31\u0e07\u0e07\u0e32\u0e19'+_pubArrow('energy')+'</th><th class="r" style="cursor:pointer" onclick="setPubSort(\'vat\')">VAT'+_pubArrow('vat')+'</th><th class="r" style="cursor:pointer" onclick="setPubSort(\'total\')">\u0e23\u0e27\u0e21(\u0e04\u0e48\u0e32\u0e44\u0e1f\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07)'+_pubArrow('total')+'</th><th class="r" style="cursor:pointer" onclick="setPubSort(\'status\')">\u0e2a\u0e16\u0e32\u0e19\u0e30'+_pubArrow('status')+'</th>'+'<th class="r">\u0e23\u0e39\u0e1b</th>'
    +'</tr></thead>'+rows+'</table>';
  var _mnos={}; sorted.forEach(function(b){ var n=_meterNo(b); if(n&&n!=='-') _mnos[n]=1; });
  var tbl=sorted.length?('<style>#pub-root .pub-mmeter{display:none}@media (max-width:640px){#pub-root h2{font-size:16px!important;line-height:1.35}#pub-root .kpi-grid{grid-template-columns:1fr 1fr!important;gap:8px!important}#pub-root .kpi-grid3{grid-template-columns:repeat(3,1fr)!important}#pub-root .kpi-grid3 .kpi-val{font-size:15px}#pub-root .kh-val{font-size:28px!important}#pub-root .kpi-grid>*{padding:10px 12px!important}#pub-root .pub-mmeter{display:block;font-size:12px;color:var(--text2);margin:4px 0 8px}.pub-tbl table.tbl{font-size:13px;width:100%}.pub-tbl table.tbl th:nth-child(2),.pub-tbl table.tbl th:nth-child(3),.pub-tbl table.tbl th:nth-child(4),.pub-tbl table.tbl th:nth-child(5),.pub-tbl table.tbl th:nth-child(7),.pub-tbl table.tbl th:nth-child(8),.pub-tbl table.tbl tr:not(.pub-detail)>td:nth-child(2),.pub-tbl table.tbl tr:not(.pub-detail)>td:nth-child(3),.pub-tbl table.tbl tr:not(.pub-detail)>td:nth-child(4),.pub-tbl table.tbl tr:not(.pub-detail)>td:nth-child(5),.pub-tbl table.tbl tr:not(.pub-detail)>td:nth-child(7),.pub-tbl table.tbl tr:not(.pub-detail)>td:nth-child(8){display:none}.pub-tbl table.tbl td,.pub-tbl table.tbl th{padding:8px 6px!important}.pub-tbl .pub-per{white-space:nowrap}.pub-tbl .pub-days{display:block}.pub-tbl .table-scroll{overflow-x:visible}}</style><div class="pub-mmeter"><i class="fa-solid fa-gauge"></i> \u0e40\u0e25\u0e02\u0e21\u0e34\u0e40\u0e15\u0e2d\u0e23\u0e4c\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07: <b>'+Object.keys(_mnos).join(', ')+'</b></div><div class="pub-tbl"><div class="table-scroll">'+head+'</div></div>'):'<p class="text-muted" style="padding:10px">\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e21\u0e35\u0e1a\u0e34\u0e25\u0e43\u0e19\u0e1b\u0e35\u0e19\u0e35\u0e49</p>';
  var genNote = D.generated_at ? ('<div style="font-size:10px;color:var(--text3);text-align:right">\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25 \u0e13 '+U.esc(String(D.generated_at).slice(0,10))+'</div>') : '';
  el.innerHTML='<div class="card">'
    +'<h2><i class="fa-solid fa-users"></i> \u0e2a\u0e23\u0e38\u0e1b\u0e04\u0e48\u0e32\u0e44\u0e1f\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07 (\u0e2a\u0e33\u0e2b\u0e23\u0e31\u0e1a\u0e25\u0e39\u0e01\u0e1a\u0e49\u0e32\u0e19)'+(D.estate_name?(' \u2014 '+U.esc(D.estate_name)):'')+'</h2>'+'<div id="pub-live" style="font-size:10px;color:var(--text3);margin:-6px 0 8px"></div>'
    +'<p class="text-muted" style="font-size:12px;margin:-4px 0 10px">\u0e2b\u0e19\u0e49\u0e32\u0e19\u0e35\u0e49\u0e41\u0e2a\u0e14\u0e07\u0e04\u0e48\u0e32\u0e44\u0e1f\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07\u0e02\u0e2d\u0e07\u0e2b\u0e21\u0e39\u0e48\u0e1a\u0e49\u0e32\u0e19 \u0e27\u0e48\u0e32\u0e41\u0e15\u0e48\u0e25\u0e30\u0e07\u0e27\u0e14\u0e04\u0e34\u0e14\u0e2d\u0e22\u0e48\u0e32\u0e07\u0e44\u0e23 \u0e23\u0e27\u0e21\u0e40\u0e17\u0e48\u0e32\u0e44\u0e23</p>'
    +genNote
    +'<div style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><label class="text-muted" style="font-size:12px">\u0e1b\u0e35:</label><select class="inp" style="max-width:120px" onchange="setPubYear(this.value)">'+yearOpts+'</select><span style="margin-left:auto"></span><button class="theme-btn" id="theme-btn" onclick="vmpTheme()"></button></div>'
        +(function(){ var pb=(D.utility_bills||[]).filter(function(b){return !b.home_only&&b.paid&&!b.reimbursed&&(b.split_meter?(Number(b.central_amount)||0):(Number(b.total_amount)||0))>0;}); var s=pb.reduce(function(x,b){return x+(b.split_meter?(Number(b.central_amount)||0):(Number(b.total_amount)||0));},0); var ps=pb.map(function(b){return b.period;}).sort(); if(!(s>0)) return '<div class="kpi-hero kpi-hero-ok"><div class="kh-label"><i class="fa-solid fa-circle-check"></i> \u0e22\u0e2d\u0e14\u0e04\u0e49\u0e32\u0e07\u0e40\u0e1a\u0e34\u0e01</div><div class="kh-val">\u0e44\u0e21\u0e48\u0e21\u0e35\u0e22\u0e2d\u0e14\u0e04\u0e49\u0e32\u0e07\u0e40\u0e1a\u0e34\u0e01</div><div class="kh-sub">\u0e40\u0e1a\u0e34\u0e01\u0e04\u0e37\u0e19\u0e04\u0e23\u0e1a\u0e17\u0e38\u0e01\u0e07\u0e27\u0e14\u0e41\u0e25\u0e49\u0e27</div></div>'; return '<div class="kpi-hero"><div class="kh-label"><i class="fa-solid fa-hand-holding-dollar"></i> \u0e22\u0e2d\u0e14\u0e04\u0e49\u0e32\u0e07\u0e40\u0e1a\u0e34\u0e01 (\u0e08\u0e48\u0e32\u0e22\u0e44\u0e1b\u0e01\u0e48\u0e2d\u0e19\u0e41\u0e25\u0e49\u0e27 \u0e23\u0e2d\u0e40\u0e1a\u0e34\u0e01\u0e04\u0e37\u0e19)</div><div class="kh-val">'+U.fmtMoney(s)+'</div><div class="kh-sub">'+pb.length+' \u0e07\u0e27\u0e14 &middot; '+ps.join(', ')+'</div></div>'; })()
    +'<div class="kpi-grid kpi-grid3">'
      +kpi('\u0e23\u0e27\u0e21\u0e04\u0e48\u0e32\u0e44\u0e1f\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07\u0e17\u0e31\u0e49\u0e07\u0e1b\u0e35', U.fmtMoney(totCentral), 'text-error', months+' \u0e07\u0e27\u0e14')
      +kpi('\u0e40\u0e09\u0e25\u0e35\u0e48\u0e22\u0e15\u0e48\u0e2d\u0e40\u0e14\u0e37\u0e2d\u0e19', U.fmtMoney(avg), '', '\u0e04\u0e34\u0e14\u0e15\u0e32\u0e21\u0e27\u0e31\u0e19: \u0e22\u0e2d\u0e14\u0e23\u0e27\u0e21 \u00f7 '+_dTot+' \u0e27\u0e31\u0e19 \u00d7 30')
      +kpi('\u0e2b\u0e19\u0e48\u0e27\u0e22\u0e04\u0e48\u0e32\u0e44\u0e1f\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07\u0e23\u0e27\u0e21', Math.round(cUnits), '', '')
    +'</div>'
+'<div class="card" style="background:var(--bg2);margin-bottom:12px"><h3 style="font-size:12px;margin:0 0 6px"><i class="fa-solid fa-chart-column"></i> \u0e04\u0e48\u0e32\u0e44\u0e1f\u0e2a\u0e48\u0e27\u0e19\u0e01\u0e25\u0e32\u0e07\u0e23\u0e32\u0e22\u0e40\u0e14\u0e37\u0e2d\u0e19 ('+_pubYear+')<span style="float:right">'+'<button onclick="setPubMetric(\'amount\')" style="border:1px solid '+(!_pubU?'var(--primary)':'var(--border2)')+';background:'+(!_pubU?'var(--primary)':'transparent')+';color:'+(!_pubU?'#fff':'var(--text3)')+';border-radius:999px;padding:3px 11px;font-size:11px;font-weight:600;cursor:pointer;margin-left:4px">\u0e3f \u0e08\u0e33\u0e19\u0e27\u0e19\u0e40\u0e07\u0e34\u0e19</button>'+'<button onclick="setPubMetric(\'units\')" style="border:1px solid '+(_pubU?'var(--primary)':'var(--border2)')+';background:'+(_pubU?'var(--primary)':'transparent')+';color:'+(_pubU?'#fff':'var(--text3)')+';border-radius:999px;padding:3px 11px;font-size:11px;font-weight:600;cursor:pointer;margin-left:4px">\u26a1 \u0e2b\u0e19\u0e48\u0e27\u0e22</button>'+'</span></h3>'+_pubMonthlyCostChart(bills)+'</div>'
    +'</div></div>'
    +'<div class="card"><h2><i class="fa-solid fa-file-invoice"></i> \u0e1a\u0e34\u0e25\u0e41\u0e15\u0e48\u0e25\u0e30\u0e07\u0e27\u0e14 <span class="text-muted" style="font-size:12px;font-weight:400">('+sorted.length+' \u0e07\u0e27\u0e14)</span></h2>'+tbl+'</div>';
}
function pubToggle(id){ var row=document.getElementById('pd-'+id), ic=document.getElementById('pc-'+id); if(!row) return; var open=row.style.display!=='none'; row.style.display=open?'none':''; if(ic) ic.className='fa-solid '+(open?'fa-caret-right':'fa-caret-down'); }

/* Floating lightbox for meter photos. Shows the image; reads EXIF capture date if present. */
function pubViewMedia(src, ev){
  if(ev && ev.preventDefault) ev.preventDefault();
  if(!src) return;
  var isPdf=/\.pdf(\?|$)/i.test(src);
  var ov=document.getElementById('pub-media-ov');
  if(!ov){
    ov=document.createElement('div'); ov.id='pub-media-ov';
    ov.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:24px';
    ov.addEventListener('click',function(e){ if(e.target===ov) pubCloseMedia(); });
    document.body.appendChild(ov);
  }
  var inner=isPdf
    ? '<iframe src="'+U.esc(src)+'" style="width:88vw;height:88vh;border:0;background:#fff;border-radius:8px"></iframe>'
    : '<img src="'+U.esc(src)+'" style="max-width:92vw;max-height:92vh;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,.5)" onerror="this.outerHTML=\'<div style=&quot;color:#fff;padding:20px;background:#333;border-radius:8px&quot;>\\u0e40\\u0e1b\\u0e34\\u0e14\\u0e23\\u0e39\\u0e1b\\u0e44\\u0e21\\u0e48\\u0e44\\u0e14\\u0e49</div>\'">';
  ov.innerHTML='<div style="position:relative">'
    + '<button onclick="pubCloseMedia()" style="position:absolute;top:-14px;right:-14px;width:32px;height:32px;border-radius:50%;border:0;background:#fff;color:#111;font-size:16px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.4)">&times;</button>'
    + inner
    + '<div id="pub-media-exif" style="margin-top:8px;text-align:center;color:#fff;font-size:11px;opacity:.9;min-height:14px"></div>'
    + '<div style="margin-top:4px;text-align:center"><a href="'+U.esc(src)+'" target="_blank" style="color:#fff;font-size:11px;opacity:.85">\u0e40\u0e1b\u0e34\u0e14\u0e43\u0e19\u0e41\u0e17\u0e47\u0e1a\u0e43\u0e2b\u0e21\u0e48</a></div>'
    + '</div>';
  ov.style.display='flex';
  if(!isPdf){
    var fnDate=_dateFromName(src);
    if(fnDate){ var el=document.getElementById('pub-media-exif'); if(el) el.innerHTML='<i class="fa-solid fa-camera"></i> \u0e16\u0e48\u0e32\u0e22\u0e40\u0e21\u0e37\u0e48\u0e2d '+U.esc(fnDate); }
    else { _showExifDate(src); }
  }
}
function pubCloseMedia(){ var ov=document.getElementById('pub-media-ov'); if(ov){ ov.style.display='none'; ov.innerHTML=''; } }
/* Parse shot date from filename <meterNo>_<YYYY-MM>_<YYYY-MM-DD>.<ext> -> dd/mm/yyyy (no fetch). */
function _dateFromName(src){
  try{ var fn=String(src).split('/').pop().split('?')[0]; var m=fn.match(/_(\d{4})-(\d{2})-(\d{2})(?:_\d+)?\.[a-z]+$/i); if(m) return m[3]+'/'+m[2]+'/'+m[1]; }catch(e){}
  return '';
}
/* Read EXIF DateTimeOriginal from a JPEG and show it; silent if blocked (file://) or absent. */
function _showExifDate(src){
  try{
    fetch(src).then(function(r){ return r.arrayBuffer(); }).then(function(buf){
      var dt=_parseExifDateTime(new DataView(buf)); if(!dt) return;
      var el=document.getElementById('pub-media-exif'); if(el) el.innerHTML='<i class="fa-solid fa-camera"></i> \u0e16\u0e48\u0e32\u0e22\u0e40\u0e21\u0e37\u0e48\u0e2d '+U.esc(dt);
    }).catch(function(){});
  }catch(e){}
}
function _parseExifDateTime(dv){
  try{
    if(dv.getUint16(0)!==0xFFD8) return '';
    var off=2, len=dv.byteLength;
    while(off+4<len){
      if(dv.getUint16(off)!==0xFFE1){ if(dv.getUint8(off)!==0xFF) return ''; off+=2+dv.getUint16(off+2); continue; }
      var base=off+4; if(dv.getUint32(base)!==0x45786966) return '';
      var tiff=base+6, little=(dv.getUint16(tiff)===0x4949);
      var g16=function(o){ return dv.getUint16(o,little); }, g32=function(o){ return dv.getUint32(o,little); };
      var ifd0=tiff+g32(tiff+4), n=g16(ifd0), exifIFD=0;
      for(var i=0;i<n;i++){ var e=ifd0+2+i*12; if(g16(e)===0x8769){ exifIFD=tiff+g32(e+8); break; } }
      if(!exifIFD) return '';
      var m=g16(exifIFD);
      for(var j=0;j<m;j++){
        var en=exifIFD+2+j*12;
        if(g16(en)===0x9003){ var cnt=g32(en+4), vo=(cnt>4)?(tiff+g32(en+8)):(en+8), s='';
          for(var k=0;k<cnt-1;k++){ var ch=dv.getUint8(vo+k); if(ch) s+=String.fromCharCode(ch); }
          var mo=s.match(/(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2})/); if(mo) return mo[3]+'/'+mo[2]+'/'+mo[1]+' '+mo[4]+':'+mo[5]; return '';
        }
      }
      return '';
    }
  }catch(e){ return ''; }
  return '';
}
window.renderPubReport=renderPubReport;
window.setPubYear=setPubYear;
window.setPubSort=setPubSort;
window.pubToggle=pubToggle;
function pubGrp(id){ var b=document.getElementById('g-'+id), i=document.getElementById('gi-'+id); if(!b) return; var open=b.style.display==='none'; b.style.display=open?'':'none'; if(i) i.className='fa-solid fa-caret-'+(open?'down':'right'); }
window.pubGrp=pubGrp;
var _pubRR=renderPubReport; renderPubReport=function(){ var r=_pubRR.apply(this,arguments); try{ if(window._vmpApply) window._vmpApply(); }catch(e){} return r; }; window.renderPubReport=renderPubReport;
var _pubWasM=(window.innerWidth||1000)<640; window.addEventListener('resize',function(){ var m=(window.innerWidth||1000)<640; if(m!==_pubWasM){ _pubWasM=m; try{ renderPubReport(); }catch(e){} } });
window.pubViewMedia=pubViewMedia;
window.pubCloseMedia=pubCloseMedia;
/* ---- Live data from the Google Sheet (public, token-free, whitelisted fields only) ----
   Page renders instantly from villageman_data.js, then swaps in the live Sheet data.
   meter_photo_rel is NOT in the Sheet (repo layout) -> carried over from the snapshot per bill id.
   Set PUBLIC_ENDPOINT to '' to disable and use the snapshot only. */
var PUBLIC_ENDPOINT='https://script.google.com/macros/s/AKfycbyvisOSzAf_9VZJFhdKgqo0rKuazq0T33XhDb0x3HJSEoB2uE8z07irgxsUB_DeRMYN/exec';
var ISO_RE=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
function _fixDate(v,key){ if(typeof v!=='string'||!ISO_RE.test(v)) return v; var s=new Date(new Date(v).getTime()+7*3600*1000).toISOString(); return /period/i.test(key)?s.slice(0,7):s.slice(0,10); }
function _fixAll(arr){ (arr||[]).forEach(function(o){ Object.keys(o).forEach(function(k){ o[k]=_fixDate(o[k],k); }); }); return arr; }
function _mergeLive(live){
  var snap=_data(), photo={};
  (snap.utility_bills||[]).forEach(function(b){ if(b.meter_photo_rel) photo[b.id]=b.meter_photo_rel; });
  _fixAll(live.meters); _fixAll(live.utility_bills);
  (live.utility_bills||[]).forEach(function(b){ if(photo[b.id]) b.meter_photo_rel=photo[b.id]; });
  live._source='sheet';
  return live;
}
function _liveStatus(txt){ var el=document.getElementById('pub-live'); if(el) el.textContent=txt; }
function _loadLive(){
  if(!PUBLIC_ENDPOINT || typeof fetch!=='function') return;
  _liveStatus('\u21bb \u0e01\u0e33\u0e25\u0e31\u0e07\u0e42\u0e2b\u0e25\u0e14\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25\u0e25\u0e48\u0e32\u0e2a\u0e38\u0e14\u2026');
  fetch(PUBLIC_ENDPOINT+'?action=public&t='+Date.now()).then(function(r){ return r.json(); }).then(function(res){
    if(!res||!res.ok||!res.data||!Array.isArray(res.data.utility_bills)) throw new Error((res&&res.error)||'bad response');
    window.VILLAGEMAN_DATA=_mergeLive(res.data);
    renderPubReport();
    _liveStatus('\u2713 \u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25\u0e25\u0e48\u0e32\u0e2a\u0e38\u0e14');
  }).catch(function(e){ console.warn('live data failed, showing snapshot:',e); _liveStatus(''); });
}
window._vmpMergeLive=_mergeLive;

document.addEventListener('DOMContentLoaded', function(){ try{ renderPubReport(); _loadLive(); }catch(e){ var el=document.getElementById('pub-root'); if(el) el.innerHTML='<div class="card"><p class="text-muted">\u0e42\u0e2b\u0e25\u0e14\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25\u0e44\u0e21\u0e48\u0e2a\u0e33\u0e40\u0e23\u0e47\u0e08: '+(e&&e.message?e.message:e)+'</p></div>'; } });
})();
