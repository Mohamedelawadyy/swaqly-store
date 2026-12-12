/* Design toolbar for the Souqly screens: switches language (ar ⇄ en, rtl ⇄ ltr) and theme (auto, light, dark).
   Choices are remembered in this browser only; everything works without them. */
(function () {
  var root = document.documentElement;
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } }

  function setLang(lang) {
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    write('souqly.design.lang', lang);
    var b = document.getElementById('dz-lang');
    if (b) b.textContent = lang === 'ar' ? 'English' : 'العربية';
  }
  /* Attributes CSS cannot switch (placeholder, aria-label, title, value):
     <input data-l10n="placeholder" data-l10n-ar="…" data-l10n-en="…"> — follows the page language. */
  function localiseAttributes() {
    var l = root.lang === 'en' ? 'en' : 'ar';
    var nodes = document.querySelectorAll('[data-l10n]');
    for (var i = 0; i < nodes.length; i++) {
      var names = nodes[i].getAttribute('data-l10n').split(/\s+/);
      for (var j = 0; j < names.length; j++) {
        var v = nodes[i].getAttribute('data-l10n-' + (names.length > 1 ? names[j] + '-' : '') + l);
        if (v !== null) nodes[i].setAttribute(names[j], v);
      }
    }
  }
  new MutationObserver(function () { localiseAttributes(); }).observe(root, { attributes: true, attributeFilter: ['lang'] });
  document.addEventListener('DOMContentLoaded', localiseAttributes);

  function setTheme(theme) {
    if (theme === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', theme);
    write('souqly.design.theme', theme);
    var b = document.getElementById('dz-theme');
    if (b) b.textContent = theme === 'dark' ? '☾' : theme === 'light' ? '☀' : '◐';
  }

  var lang = read('souqly.design.lang') || root.lang || 'ar';
  var theme = read('souqly.design.theme') || 'auto';
  setLang(lang); setTheme(theme);

  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.createElement('div');
    bar.className = 'dz-bar';
    var depth = (document.body.getAttribute('data-depth') || '1') | 0;
    var home = depth === 0 ? 'index.html' : Array(depth + 1).join('../') + 'index.html';
    bar.innerHTML = '<a href="' + home + '" title="Index">☰</a>' +
      '<button id="dz-lang" type="button"></button>' +
      '<button id="dz-theme" type="button" title="Theme"></button>';
    document.body.appendChild(bar);
    setLang(root.lang); setTheme(read('souqly.design.theme') || 'auto');
    document.getElementById('dz-lang').onclick = function () { setLang(root.lang === 'ar' ? 'en' : 'ar'); };
    document.getElementById('dz-theme').onclick = function () {
      var cur = root.getAttribute('data-theme') || 'auto';
      setTheme(cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto');
    };
  });
})();
