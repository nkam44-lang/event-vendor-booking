(function () {
  var box = document.getElementById('msg');
  if (!box) return;
  try { box.value = localStorage.getItem('vendorMsg') || ''; } catch (e) {}
  box.addEventListener('input', function () { try { localStorage.setItem('vendorMsg', box.value); } catch (e) {} });
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a.act');
    if (!a) return;
    var kind = a.getAttribute('data-kind'), to = a.getAttribute('data-to');
    var row = a.closest('tr'), name = row ? row.cells[1].childNodes[0].textContent.trim() : '';
    var text = (box.value || '').split('{name}').join(name.split(' ')[0] || name);
    if (!text || kind === 'tel') return; // calls and empty messages use the plain link
    if (kind === 'sms') a.href = 'sms:' + to + '?body=' + encodeURIComponent(text);
    if (kind === 'wa') a.href = 'https://wa.me/' + to + '?text=' + encodeURIComponent(text);
    if (kind === 'mail') a.href = 'mailto:' + to + '?subject=' + encodeURIComponent('Event vendor app') + '&body=' + encodeURIComponent(text);
  });
})();
(function () {
  var f = document.getElementById('evfilter'), sf = document.getElementById('statefilter');
  if (!f && !sf) return;
  function apply() {
    var want = f ? f.value : '', st = sf ? sf.value : '';
    document.querySelectorAll('tbody tr[data-events]').forEach(function (tr) {
      var list = (tr.getAttribute('data-events') || '').split('|');
      var okEv = !want || list.indexOf(want) >= 0, okSt = !st || tr.getAttribute('data-state') === st;
      tr.style.display = okEv && okSt ? '' : 'none';
    });
  }
  if (f) f.addEventListener('change', apply);
  if (sf) sf.addEventListener('change', apply);
})();
