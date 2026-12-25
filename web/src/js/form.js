// Three-step enquiry form. Sales, vendor and partnership enquiries post to the CRM web-to-lead
// endpoint (a normal form POST: it saves the lead and redirects back with ?sent=1).
// Careers never goes to the CRM: the visitor's own mail app opens, addressed to HR.
const DESIGNATION = ["Website - Sales / RFQ", "", "Website - Vendor / Supplier", "Website - Partnership"];
const FILE_MAX = 10 * 1024 * 1024;
const FILE_TYPES = /\.(pdf|docx?|xlsx?|dwg|jpe?g|png|zip)$/i;

export function initForm({ scrollToEl, track }) {
  const form = document.getElementById("enq");
  if (!form) return;
  const $ = (s) => form.querySelector(s);
  const $$ = (s) => [...form.querySelectorAll(s)];
  const steps = $$(".enq-step");
  const dots = $$(".enq-dot");
  const types = $$(".etype");
  const pos = $("#fPosition"), file = $("#fFile"), fileErr = $("#fileErr");
  let step = 0, type = 0;

  const show = (n, dir = 1) => {
    step = n;
    form.style.setProperty("--dir", dir);
    steps.forEach((s, i) => s.classList.toggle("on", i === n));
    dots.forEach((dt, i) => {
      dt.classList.toggle("on", i === n);
      dt.classList.toggle("done", i < n);
    });
    form.dataset.step = n;
  };
  const setType = (i) => {
    type = i;
    types.forEach((t, k) => {
      t.classList.toggle("sel", k === i);
      t.setAttribute("aria-pressed", String(k === i));
    });
    const careers = i === 1;
    form.classList.toggle("is-careers", careers);
    pos.disabled = !careers;
    file.disabled = careers;
  };
  const firstInvalid = (n) => [...steps[n].querySelectorAll("input,select,textarea")].find((f) => !f.disabled && !f.checkValidity());
  const fileOk = () => {
    const x = !file.disabled && file.files?.[0];
    const ok = !x || (x.size <= FILE_MAX && FILE_TYPES.test(x.name || ""));
    fileErr.hidden = ok;
    return ok;
  };

  types.forEach((t, i) => t.addEventListener("click", () => (setType(i), show(1))));
  $$(".enq-next").forEach((b) =>
    b.addEventListener("click", () => {
      const bad = firstInvalid(step);
      if (bad) return bad.reportValidity();
      show(step + 1);
    }),
  );
  $$(".enq-back").forEach((b) => b.addEventListener("click", () => show(step - 1, -1)));
  file.addEventListener("change", fileOk);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    for (let n = 0; n < steps.length; n++) {
      const bad = firstInvalid(n);
      if (bad) {
        show(n);
        return setTimeout(() => bad.reportValidity(), 80);
      }
    }
    if (!fileOk()) return show(2);
    const val = (id) => (form.querySelector("#" + id)?.value || "").trim();
    const params = { enquiry_type: types[type]?.dataset.en || "General" };
    if (type === 1) {
      track("contact_form_submit", { ...params, position: val("fPosition") });
      const body = `Name: ${val("fName")}\nPhone: ${val("fPhone")}\nEmail: ${val("fEmail")}\nPosition: ${val("fPosition")}\n\nMessage:\n${val("fMessage")}\n\nPlease attach your CV to this email before sending.`;
      location.href = `mailto:hr@fast-arabia.com?subject=${encodeURIComponent(`Job Application - ${val("fPosition")} - ${val("fName")}`)}&body=${encodeURIComponent(body)}`;
      return;
    }
    $("#hDesignation").value = DESIGNATION[type] || DESIGNATION[0];
    const btn = $("#enqSubmit");
    btn.disabled = true;
    btn.classList.add("busy");
    let posted = false;
    const post = () => {
      if (posted) return;
      posted = true;
      HTMLFormElement.prototype.submit.call(form);
    };
    track("contact_form_submit", { ...params, event_callback: post, event_timeout: 1500 });
    setTimeout(post, 1800);
  });

  // deep links: /contact?type=careers&role=Electrical%20Engineer, and the CRM's ?sent=1 return
  const qp = new URLSearchParams(location.search);
  const map = { sales: 0, rfq: 0, careers: 1, vendor: 2, supplier: 2, partnership: 3 };
  const qt = (qp.get("type") || "").toLowerCase();
  setType(0);
  if (qt in map) {
    setType(map[qt]);
    const role = qp.get("role");
    if (role && map[qt] === 1) {
      const opt = [...pos.options].find((o) => o.value === role);
      pos.value = opt ? role : "Other";
    }
    show(1);
  } else show(0);
  if (qp.get("sent") === "1") {
    form.classList.add("sent");
    setTimeout(() => scrollToEl(form), 300);
    qp.delete("sent");
    history.replaceState(null, "", location.pathname + (qp.toString() ? "?" + qp : ""));
  }
}
