/* Tank setup enquiry – nothing is stored; the details open as a WhatsApp message. */
(function () {
  'use strict';
  var WHATSAPP = '917338963335';
  var form = document.getElementById('setupForm');
  if (!form) return;
  var value = function (name) { return form.elements[name].value.trim(); };

  function check(field) {
    var err = document.getElementById(field.id + 'Err');
    var missing = !field.value.trim();
    err.textContent = missing ? field.dataset.missing : '';
    err.hidden = !missing;
    field.setAttribute('aria-invalid', missing ? 'true' : 'false');
    return !missing;
  }
  var required = Array.prototype.slice.call(form.querySelectorAll('[required]'));
  required.forEach(function (field) {
    field.addEventListener('input', function () { if (field.getAttribute('aria-invalid') === 'true') check(field); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = required.filter(function (field) { return !check(field); });
    if (bad.length) { bad[0].focus(); return; }
    var lines = [
      'Hi Merlin Marina! I would like to set up a tank.', '',
      'Name: ' + value('name'),
      'Place: ' + value('place'),
      'Area: ' + value('area'),
      'Tank size: ' + value('size')
    ];
    if (value('notes')) lines.push('Details: ' + value('notes'));
    var url = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(lines.join('\n'));
    document.getElementById('setupLink').href = url;
    document.getElementById('setupDone').hidden = false;
    window.open(url, '_blank', 'noopener');
  });
})();
