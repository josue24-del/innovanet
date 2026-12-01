/* InnovaNet — comportements client.
   Fichier externe volontairement : la CSP de helmet interdit les scripts et
   gestionnaires (onclick, onsubmit...) inline. Tout passe par des attributs
   data-* declares dans les vues. Sans JS, les formulaires restent
   fonctionnels (amelioration progressive). */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- Service worker (PWA) ---------- */
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js").catch(function () {});
  }

  /* ---------- Tiroir de navigation mobile ---------- */
  function setNav(open) {
    document.body.classList.toggle("nav-open", open);
    $$("[data-nav-toggle]").forEach(function (b) { b.setAttribute("aria-expanded", open ? "true" : "false"); });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-nav-toggle]");
    if (t) { setNav(!document.body.classList.contains("nav-open")); return; }
    if (e.target.closest(".backdrop") || e.target.closest(".sidebar .nav-link")) setNav(false);
  });

  /* ---------- Fermeture des menus <details> au clic exterieur ---------- */
  document.addEventListener("click", function (e) {
    $$("details.menu[open]").forEach(function (d) { if (!d.contains(e.target)) d.removeAttribute("open"); });
  });

  /* ---------- Dialogues ---------- */
  document.addEventListener("click", function (e) {
    var open = e.target.closest("[data-dialog-open]");
    if (open) {
      var dlg = document.getElementById(open.getAttribute("data-dialog-open"));
      if (dlg && dlg.showModal) { dlg.showModal(); var f = $("input, select", dlg); if (f) f.focus(); }
      return;
    }
    var close = e.target.closest("[data-dialog-close]");
    if (close) { var d = close.closest("dialog"); if (d) d.close(); return; }
    if (e.target.tagName === "DIALOG") e.target.close(); /* clic sur le fond */
  });
  $$("dialog[data-autoopen]").forEach(function (d) { if (d.showModal) d.showModal(); });

  /* ---------- Confirmation d'actions (data-confirm sur un <form>) ---------- */
  var confirmDlg = document.getElementById("confirm-dialog");
  var pendingForm = null;

  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (form.hasAttribute("data-confirmed")) return;
    var msg = form.getAttribute("data-confirm");
    if (!msg) return;
    if (!confirmDlg || !confirmDlg.showModal) {
      if (!window.confirm(msg)) e.preventDefault();
      return;
    }
    e.preventDefault();
    pendingForm = form;
    $("[data-cd-title]", confirmDlg).textContent = form.getAttribute("data-confirm-title") || "Confirmer l'action";
    $("[data-cd-text]", confirmDlg).textContent = msg;
    var ok = $("[data-cd-ok]", confirmDlg);
    ok.textContent = form.getAttribute("data-confirm-label") || "Confirmer";
    var tone = form.getAttribute("data-confirm-tone") || "brand";
    ok.className = "btn " + (tone === "danger" ? "btn-danger-solid" : "");
    $("[data-cd-icon]", confirmDlg).className = "dialog-icon " + (tone === "danger" ? "danger" : tone === "warning" ? "warning" : "");
    confirmDlg.showModal();
    ok.focus();
  }, true);

  if (confirmDlg) {
    $("[data-cd-ok]", confirmDlg).addEventListener("click", function () {
      var f = pendingForm; pendingForm = null; confirmDlg.close();
      if (f) { f.setAttribute("data-confirmed", "1"); if (f.requestSubmit) f.requestSubmit(); else f.submit(); }
    });
    confirmDlg.addEventListener("close", function () { pendingForm = null; });
  }

  /* ---------- Anti double-clic : etat de chargement sur envoi ---------- */
  document.addEventListener("submit", function (e) {
    if (e.defaultPrevented) return;
    var btn = e.submitter || $("button[type=submit]", e.target);
    if (btn && !btn.hasAttribute("data-no-loading")) {
      setTimeout(function () { btn.classList.add("is-loading"); btn.setAttribute("aria-busy", "true"); }, 0);
    }
  });
  window.addEventListener("pageshow", function () {
    $$(".is-loading").forEach(function (b) { b.classList.remove("is-loading"); b.removeAttribute("aria-busy"); });
    $$("form[data-confirmed]").forEach(function (f) { f.removeAttribute("data-confirmed"); });
  });

  /* ---------- Recherche + filtre de statut sur un tableau ---------- */
  $$("[data-filter-table]").forEach(function (box) {
    var input = $("[data-filter-input]", box);
    var rows = $$("tbody tr[data-search]", box);
    var buttons = $$("[data-filter-status]", box);
    var count = $("[data-filter-count]", box);
    var empty = $("[data-filter-empty]", box);
    var initial = buttons.filter(function (b) { return b.getAttribute("aria-pressed") === "true"; })[0];
    var status = initial ? initial.getAttribute("data-filter-status") : "all";

    function apply() {
      var q = input ? input.value.trim().toLowerCase() : "";
      var shown = 0;
      rows.forEach(function (r) {
        var okQ = !q || r.getAttribute("data-search").indexOf(q) !== -1;
        var okS = status === "all" || r.getAttribute("data-status") === status;
        var vis = okQ && okS;
        r.classList.toggle("is-hidden", !vis);
        if (vis) shown++;
      });
      if (count) count.textContent = shown + " / " + rows.length;
      if (empty) empty.hidden = shown !== 0 || rows.length === 0;
    }
    if (input) input.addEventListener("input", apply);
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        status = b.getAttribute("data-filter-status");
        buttons.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        apply();
      });
    });
    apply();
  });

  /* Raccourci "/" : focus sur la recherche de la page */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (document.activeElement && document.activeElement.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    var s = $("[data-filter-input]");
    if (s) { e.preventDefault(); s.focus(); s.select(); }
  });

  /* ---------- Copier dans le presse-papiers ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-copy]");
    if (!b) return;
    var text = b.getAttribute("data-copy");
    var label = $("[data-copy-label]", b) || b;
    var original = label.textContent;
    function done(ok) {
      label.textContent = ok ? "Copié !" : "Copie impossible";
      setTimeout(function () { label.textContent = original; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else {
      var ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { done(document.execCommand("copy")); } catch (_) { done(false); }
      document.body.removeChild(ta);
    }
  });

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-print]")) window.print();
  });

  /* ---------- Afficher / masquer un mot de passe ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-reveal]");
    if (!b) return;
    var input = $("input", b.parentNode);
    if (!input) return;
    var show = input.type === "password";
    input.type = show ? "text" : "password";
    b.setAttribute("aria-label", show ? "Masquer le mot de passe" : "Afficher le mot de passe");
  });

  /* ---------- Alertes : fermeture + disparition auto des succes ---------- */
  function dismiss(el) {
    el.classList.add("is-leaving");
    setTimeout(function () { el.remove(); }, 320);
  }
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-alert-close]");
    if (c) dismiss(c.closest(".alert"));
  });
  $$(".alert[data-autohide]").forEach(function (a) { setTimeout(function () { dismiss(a); }, 6000); });

  /* ---------- Page issue d'un POST (ex: ticket vendu) : evite qu'un
     rechargement ne renvoie le formulaire et ne vende un 2e ticket ---------- */
  var replaceTarget = $("[data-replace-url]");
  if (replaceTarget && window.history && history.replaceState) {
    history.replaceState(null, "", replaceTarget.getAttribute("data-replace-url"));
  }

  /* ---------- Page "Demander des tickets" : total en direct ---------- */
  var planForm = $("[data-plan-form]");
  if (planForm) {
    var qty = $("input[name=quantity]", planForm);
    var submit = $("[data-plan-submit]", planForm);
    var money = function (n) { return Math.round(n).toLocaleString("fr-FR") + " FC"; };

    var refresh = function () {
      var chosen = $("input[name=packageId]:checked", planForm);
      var q = Math.max(0, parseInt(qty.value, 10) || 0);
      var price = chosen ? parseInt(chosen.getAttribute("data-price"), 10) : 0;
      $("[data-sum-plan]", planForm).textContent = chosen ? chosen.getAttribute("data-label") : "—";
      $("[data-sum-unit]", planForm).textContent = chosen ? money(price) : "—";
      $("[data-sum-qty]", planForm).textContent = q || "—";
      $("[data-sum-total]", planForm).textContent = chosen && q ? money(price * q) : "0 FC";
      if (submit) submit.disabled = !(chosen && q > 0);
      var warn = $("[data-sum-warn]", planForm);
      var rights = parseInt(planForm.getAttribute("data-rights"), 10) || 0;
      if (warn) warn.hidden = !(q > rights);
    };
    planForm.addEventListener("input", refresh);
    planForm.addEventListener("change", refresh);
    $$("[data-step]", planForm).forEach(function (b) {
      b.addEventListener("click", function () {
        var v = (parseInt(qty.value, 10) || 0) + parseInt(b.getAttribute("data-step"), 10);
        qty.value = Math.max(1, v); refresh();
      });
    });
    $$("[data-qty-preset]", planForm).forEach(function (b) {
      b.addEventListener("click", function () { qty.value = b.getAttribute("data-qty-preset"); refresh(); });
    });
    refresh();
  }
})();
