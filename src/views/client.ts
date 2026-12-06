export const clientScript = `
(function () {
  var form = document.querySelector('form[data-channel-form]');
  if (form) {
    var select = form.querySelector('select[name="type"]');
    var sync = function () { form.setAttribute('data-type', select.value); };
    select.addEventListener('change', sync);
    sync();
  }
  document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var el = document.getElementById(btn.getAttribute('data-copy-target'));
      if (!el) return;
      var text = 'value' in el ? el.value : el.textContent;
      var done = function () {
        var old = btn.textContent;
        btn.textContent = '已复制';
        setTimeout(function () { btn.textContent = old; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {
          if (el.select) el.select();
          document.execCommand('copy');
          done();
        });
      } else {
        if (el.select) el.select();
        document.execCommand('copy');
        done();
      }
    });
  });
  document.querySelectorAll('form[data-confirm]').forEach(function (node) {
    node.addEventListener('submit', function (event) {
      if (!window.confirm(node.getAttribute('data-confirm'))) event.preventDefault();
    });
  });
})();
`;
