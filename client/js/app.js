/* ==========================================================================
   MedShare Shared UI, Navigation, Kinetic Reveals, Map & AI Chatbox
   ========================================================================== */

(function (global) {
  function getCurrentPage() {
    const path = window.location.pathname.split("/").pop() || "index.html";
    return path === "" ? "index.html" : path;
  }

  function toast(message, type = "info") {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      document.body.appendChild(stack);
    }
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${type === "success" ? "✓" : type === "error" ? "!" : "✦"}</span><span>${message}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(20px)";
      el.style.transition = "all 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  function formatExpiryBadge(expiryStr) {
    if (!expiryStr || expiryStr === "N/A") {
      return { text: "Verified Condition • No Expiry", cls: "badge-green" };
    }
    const now = new Date();
    const exp = new Date(expiryStr + "T00:00:00");
    if (isNaN(exp)) {
      return { text: "Verified Supply", cls: "badge-green" };
    }
    const months = Math.max(0, Math.round((exp - now) / (1000 * 60 * 60 * 24 * 30)));
    if (months >= 12) return { text: `Exp ${expiryStr.slice(0, 7)} (${months}m left)`, cls: "badge-green" };
    if (months >= 2) return { text: `Exp ${expiryStr.slice(0, 7)} (${months}m left)`, cls: "badge-blue" };
    const days = Math.max(0, Math.round((exp - now) / (1000 * 60 * 60 * 24)));
    return { text: `Exp ${expiryStr} (${days}d left)`, cls: "badge-amber" };
  }

  function renderMedCard(med) {
    const exp = formatExpiryBadge(med.expiry);
    const priceTag =
      med.pricingMode === "free"
        ? `<span class="badge badge-free">Free Donation</span>`
        : `<span class="badge badge-cost">₹${med.priceAmount} Fair Recovery</span>`;

    return `
      <article class="med-card reveal in-view">
        <div class="med-card-media">
          <img src="${med.frontImg}" alt="${med.name}" loading="lazy">
          <div class="med-card-badges">
            <span class="badge badge-ai">✦ AI ${med.aiReport?.confidence || 95}%</span>
            ${priceTag}
          </div>
        </div>
        <div class="med-card-body">
          <div class="med-card-meta">
            <span>${med.category}</span>
            <span>${med.donorType}</span>
          </div>
          <h3 class="med-card-title">${med.name}</h3>
          <p class="med-card-sub">${med.salt} • ${med.quantity}</p>
          <div class="med-card-tags">
            <span class="badge ${exp.cls}">${exp.text}</span>
            <span class="tag">📍 ${med.area}</span>
          </div>
          <div class="med-card-footer">
            <span class="mono-label">${med.handoverMode === "donor_dropoff" ? "Hub Drop-off" : "NGO Pickup Ready"}</span>
            <a href="detail.html?id=${med.id}" class="btn btn-primary btn-sm">View &amp; Schedule →</a>
          </div>
        </div>
      </article>
    `;
  }

  function getRoleNavConfig(user) {
    if (!user) {
      return {
        homeHref: "index.html",
        pillText: "KIET PILOT",
        links: [
          { href: "index.html", label: "Home" },
          { href: "browse.html", label: "Browse Meds" },
          { href: "donate.html", label: "Donate" },
          { href: "about.html", label: "How It Works" },
          { href: "partners.html", label: "NGOs & Support" },
          { href: "help.html", label: "Help & Report" }
        ]
      };
    }
    if (user.role === "ngo") {
      return {
        homeHref: "dashboard.html",
        pillText: "NGO OPS",
        links: [
          { href: "dashboard.html#ngo-queue", label: "AI Queue" },
          { href: "dashboard.html#ngo-orders", label: "Deliveries & OTP" },
          { href: "dashboard.html#ngo-queries", label: "Queries" },
          { href: "dashboard.html#ngo-volunteers", label: "Volunteers" },
          { href: "dashboard.html#ngo-funds", label: "Funds" },
          { href: "dashboard.html#ngo-admin-line", label: "Admin Desk" }
        ]
      };
    }
    if (user.role === "admin") {
      return {
        homeHref: "dashboard.html",
        pillText: "ADMIN HQ",
        links: [
          { href: "dashboard.html#admin-overview", label: "Command Overview" },
          { href: "dashboard.html#admin-ngo-apps", label: "NGO Approvals" },
          { href: "dashboard.html#admin-sla", label: "NGO SLA" },
          { href: "dashboard.html#admin-tickets", label: "Escalations" },
          { href: "dashboard.html#admin-recall", label: "Batch Recall" },
          { href: "dashboard.html#admin-audit", label: "Audit Log" }
        ]
      };
    }
    if (user.role === "receiver") {
      return {
        homeHref: "dashboard.html",
        pillText: "RECEIVER HUB",
        links: [
          { href: "dashboard.html", label: "My Dashboard" },
          { href: "browse.html", label: "Find Medicines" },
          { href: "dashboard.html#receiver-orders", label: "Orders & OTP" },
          { href: "donate.html", label: "Donate Back" },
          { href: "help.html", label: "Report Issue" }
        ]
      };
    }
    return {
      homeHref: "dashboard.html",
      pillText: "DONOR HUB",
      links: [
        { href: "dashboard.html", label: "My Dashboard" },
        { href: "donate.html", label: "+ Donate Items" },
        { href: "dashboard.html#donor-queries", label: "Track & Queries" },
        { href: "help.html", label: "Help & Escalate" }
      ]
    };
  }

  function mountHeader() {
    const header = document.getElementById("site-header");
    if (!header) return;
    const page = getCurrentPage();
    const user = global.MedShareData.getCurrentUser();
    const state = global.MedShareData.loadState();
    const pendingCount = global.MedShareData.getAllMedicines().filter((m) => {
      if (m.status !== "pending_ngo") return false;
      if (user && user.role === "ngo" && user.ngoId) {
        return !m.ngoId || m.ngoId === user.ngoId;
      }
      return true;
    }).length;

    const notifications = state.notifications || [];
    const unreadCount = user ? notifications.filter((n) => !n.read).length : 0;

    const navConfig = getRoleNavConfig(user);
    const navLinksHtml = navConfig.links
      .map((l) => {
        const isCurrent = l.href === page || (l.href.includes("#") && page === l.href.split("#")[0] && window.location.hash === "#" + l.href.split("#")[1]);
        return `<li><a href="${l.href}" class="${isCurrent ? "active" : ""}">${l.label}</a></li>`;
      })
      .join("");

    const notifHtml = user
      ? `
        <div class="nav-notif-wrap">
          <button type="button" class="nav-notif-btn" id="nav-notif-btn" title="Notifications &amp; SMS/Push Alerts">
            🔔${unreadCount > 0 ? `<span class="nav-notif-count">${unreadCount}</span>` : ""}
          </button>
          <div class="nav-notif-popover" id="nav-notif-popover">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding-bottom:0.6rem;border-bottom:1px solid var(--border);">
              <strong style="font-size:0.86rem;">Alerts &amp; Updates</strong>
              <div style="display:flex;gap:0.35rem;">
                <button type="button" id="enable-push-btn" class="btn btn-secondary btn-sm" style="padding:0.25rem 0.55rem;font-size:0.7rem;">📲 Pop-ups</button>
                <button type="button" id="mark-notifs-read-btn" class="btn btn-ghost btn-sm" style="padding:0.25rem 0.5rem;font-size:0.7rem;">Mark Read</button>
              </div>
            </div>
            <div style="display:grid;gap:0.5rem;max-height:280px;overflow-y:auto;margin-top:0.6rem;">
              ${
                notifications.length
                  ? notifications.slice(0, 10).map((n) => `
                      <div style="padding:0.55rem 0.65rem;border-radius:10px;background:${n.read ? "var(--bg-page)" : "#ecfdf5"};border:1px solid var(--border);font-size:0.78rem;">
                        <div style="display:flex;justify-content:space-between;gap:0.4rem;">
                          <strong>${String(n.title || "").replace(/</g, "&lt;")}</strong>
                          <span class="mono-label" style="font-size:0.64rem;">${n.channel}</span>
                        </div>
                        <div style="color:var(--ink-muted);margin-top:0.2rem;">${String(n.message || "").replace(/</g, "&lt;")}</div>
                      </div>
                    `).join("")
                  : `<div style="font-size:0.8rem;color:var(--ink-muted);padding:0.6rem 0;">No alerts yet.</div>`
              }
            </div>
          </div>
        </div>
      `
      : "";

    const userHtml = user
      ? `
        ${notifHtml}
        <a href="dashboard.html" class="nav-user-chip" title="Open ${user.role.toUpperCase()} Portal">
          <span class="nav-avatar">${user.name.slice(0, 2).toUpperCase()}</span>
          <span class="nav-chip-label">${user.name.split(" ")[0]} (${user.role.toUpperCase()})</span>
          ${user.role === "ngo" && pendingCount > 0 ? `<span class="badge badge-amber" style="padding:0.1rem 0.45rem;">${pendingCount}</span>` : ""}
        </a>
        <button class="btn btn-ghost btn-sm" id="nav-logout-btn">Logout</button>
      `
      : `
        <a href="login.html" class="btn btn-secondary btn-sm">Login</a>
        <a href="donate.html" class="btn btn-primary btn-sm nav-hide-xs">Donate Now</a>
      `;

    header.innerHTML = `
      <div class="container nav-inner">
        <a href="${navConfig.homeHref}" class="brand">
          <span>MEDSHARE</span>
          <span class="brand-dot"></span>
          <span class="brand-pill">${navConfig.pillText}</span>
        </a>
        <ul class="nav-links" id="nav-links">${navLinksHtml}</ul>
        <div class="nav-actions">
          ${userHtml}
          <button class="mobile-toggle" id="mobile-toggle" aria-label="Toggle Menu">☰</button>
        </div>
      </div>
    `;

    const toggle = document.getElementById("mobile-toggle");
    const list = document.getElementById("nav-links");
    if (toggle && list) {
      toggle.addEventListener("click", (e) => {
        e.stopPropagation();
        list.classList.toggle("open");
      });
      list.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => list.classList.remove("open"));
      });
      document.addEventListener("click", (e) => {
        if (!header.contains(e.target)) list.classList.remove("open");
      });
    }

    const notifBtn = document.getElementById("nav-notif-btn");
    const notifPop = document.getElementById("nav-notif-popover");
    if (notifBtn && notifPop) {
      notifBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        notifPop.classList.toggle("open");
      });
      document.addEventListener("click", (e) => {
        if (!notifPop.contains(e.target) && e.target !== notifBtn) {
          notifPop.classList.remove("open");
        }
      });
      const pushBtn = document.getElementById("enable-push-btn");
      if (pushBtn) {
        pushBtn.addEventListener("click", async () => {
          const r = await global.MedShareData.enableBrowserPush();
          if (r.ok) toast("Phone/browser pop-up notifications enabled!", "success");
          else toast(r.error || "Could not enable push alerts.", "error");
        });
      }
      const readBtn = document.getElementById("mark-notifs-read-btn");
      if (readBtn) {
        readBtn.addEventListener("click", async () => {
          await global.MedShareData.markNotificationsRead();
          mountHeader();
        });
      }
    }

    const logoutBtn = document.getElementById("nav-logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        await global.MedShareData.logout();
        toast("Logged out cleanly.", "info");
        setTimeout(() => (window.location.href = "index.html"), 350);
      });
    }

    window.addEventListener("scroll", () => {
      header.classList.toggle("scrolled", window.scrollY > 12);
    });
  }

  function mountFooter() {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand" style="color:#fff;margin-bottom:0.8rem;">
              <span>MEDSHARE</span><span class="brand-dot"></span>
            </div>
            <p style="color:#9ca3af;font-size:0.9rem;max-width:320px;">
              Hyperlocal medicine redistribution platform piloting at KIET Ghaziabad, Meerut Road, Vasundhara &amp; Vaishali with AI safety verification and verified local NGOs.
            </p>
            <p class="mono-label" style="color:#6b7280;margin-top:1rem;">PILOT ZONE: KIET GHAZIABAD • NH-58 CORRIDOR</p>
          </div>
          <div>
            <h4>Platform</h4>
            <ul class="footer-links">
              <li><a href="browse.html">Browse Medicines</a></li>
              <li><a href="donate.html">Donate &amp; AI Verify</a></li>
              <li><a href="about.html">How It Works</a></li>
              <li><a href="partners.html">NGOs &amp; Reviews</a></li>
              <li><a href="help.html">Help &amp; Report Issue</a></li>
            </ul>
          </div>
          <div>
            <h4>Portals</h4>
            <ul class="footer-links">
              <li><a href="login.html">Portal Login</a></li>
              <li><a href="dashboard.html">NGO Approval Queue</a></li>
              <li><a href="dashboard.html">Donor &amp; Receiver Track</a></li>
              <li><a href="partners.html#support-fund">Support NGO Logistics</a></li>
            </ul>
          </div>
          <div>
            <h4>Verified NGOs</h4>
            <ul class="footer-links">
              <li>Pehchaan (Ghaziabad)</li>
              <li>Mantra Foundations</li>
              <li>EyeMantra Foundation</li>
              <li>HelpAge India (Ghaziabad)</li>
            </ul>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;padding-top:1.5rem;font-size:0.82rem;color:#9ca3af;">
          <span>© 2026 MedShare Community Pilot — Built for Zero Medicine Waste.</span>
          <span>Frontend Prototype • AI Pre-Verification + LocalStorage Persistence</span>
        </div>
      </div>
    `;
  }

  function mountChatbox() {
    const fab = document.createElement("button");
    fab.className = "ai-chat-fab";
    fab.id = "ai-chat-fab";
    fab.innerHTML = `<span class="fab-dot"></span><span>MediBot AI</span>`;

    const drawer = document.createElement("aside");
    drawer.className = "ai-chat-drawer";
    drawer.id = "ai-chat-drawer";
    drawer.innerHTML = `
      <div class="chat-header">
        <div>
          <div style="font-weight:700;font-size:0.95rem;">MediBot AI Assistant</div>
          <div style="font-size:0.7rem;color:#9ca3af;">Info Helper Only (Not Medical Advice)</div>
        </div>
        <div style="display:flex;align-items:center;gap:0.45rem;">
          <button id="ai-key-toggle" title="Optional Gemini API Key" style="background:rgba(255,255,255,0.12);border:none;color:#bef264;font-size:0.7rem;font-weight:700;padding:0.25rem 0.55rem;border-radius:999px;cursor:pointer;">⚙ AI Key</button>
          <button id="ai-chat-close" style="background:none;border:none;color:#fff;font-size:1.2rem;cursor:pointer;">✕</button>
        </div>
      </div>
      <div id="ai-key-bar" style="display:none;padding:0.6rem 0.85rem;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:0.76rem;">
        <div style="display:flex;gap:0.4rem;align-items:center;">
          <input type="password" id="ai-key-input" class="input" placeholder="Optional Gemini API key (leave empty for built-in AI)" style="padding:0.35rem 0.6rem;font-size:0.76rem;">
          <button type="button" id="ai-key-save" class="btn btn-primary btn-sm" style="padding:0.35rem 0.65rem;font-size:0.74rem;">Save</button>
        </div>
      </div>
      <div class="chat-messages" id="chat-messages">
        <div class="chat-msg bot">
          Namaste! I'm <strong>MediBot AI</strong>. Ask me anything about live medicines, donating money to NGOs, donating blankets/BP meters/contraceptives, AI OCR expiry rules, or KIET hubs. <br><span style="font-size:0.74rem;color:#64748b;">Note: MediBot provides platform info only, not medical or dosing advice.</span>
        </div>
      </div>
      <div class="chat-quick-prompts">
        <button class="quick-chip" data-q="Can I donate money to NGO?">Donate Money</button>
        <button class="quick-chip" data-q="Can I donate blankets, contraceptives or BP meter?">Blankets &amp; Gear</button>
        <button class="quick-chip" data-q="What is the AI expiry buffer rule?">Expiry Rules</button>
        <button class="quick-chip" data-q="Do you have Dolo or Paracetamol?">Find Meds</button>
      </div>
      <form class="chat-input-row" id="chat-form">
        <input type="text" class="input" id="chat-input" placeholder="Ask anything about MedShare..." style="padding:0.55rem 0.85rem;font-size:0.85rem;">
        <button type="submit" class="btn btn-primary btn-sm">Send</button>
      </form>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(drawer);

    const closeBtn = drawer.querySelector("#ai-chat-close");
    const keyToggle = drawer.querySelector("#ai-key-toggle");
    const keyBar = drawer.querySelector("#ai-key-bar");
    const keyInput = drawer.querySelector("#ai-key-input");
    const keySave = drawer.querySelector("#ai-key-save");
    const messages = drawer.querySelector("#chat-messages");
    const form = drawer.querySelector("#chat-form");
    const input = drawer.querySelector("#chat-input");

    if (global.MedShareAI?.getChatApiKey) {
      keyInput.value = global.MedShareAI.getChatApiKey();
    }

    keyToggle.addEventListener("click", () => {
      keyBar.style.display = keyBar.style.display === "none" ? "block" : "none";
    });
    keySave.addEventListener("click", () => {
      global.MedShareAI.setChatApiKey(keyInput.value);
      keyBar.style.display = "none";
      toast(keyInput.value.trim() ? "Gemini API key saved locally for MediBot." : "Using built-in MedShare AI.", "success");
    });

    fab.addEventListener("click", () => {
      drawer.classList.toggle("open");
      if (drawer.classList.contains("open")) input.focus();
    });
    closeBtn.addEventListener("click", () => drawer.classList.remove("open"));

    async function sendUserQuery(text) {
      if (!text.trim()) return;
      const uBubble = document.createElement("div");
      uBubble.className = "chat-msg user";
      uBubble.textContent = text;
      messages.appendChild(uBubble);

      const bBubble = document.createElement("div");
      bBubble.className = "chat-msg bot";
      bBubble.innerHTML = `<span style="color:#6b7280;">Thinking &amp; checking live data...</span>`;
      messages.appendChild(bBubble);
      messages.scrollTop = messages.scrollHeight;

      const reply = global.MedShareAI.askChatAssistant
        ? await global.MedShareAI.askChatAssistant(text)
        : global.MedShareAI.generateChatReply(text);
      bBubble.innerHTML = reply;
      messages.scrollTop = messages.scrollHeight;
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = input.value;
      input.value = "";
      sendUserQuery(val);
    });

    drawer.querySelectorAll(".quick-chip").forEach((chip) => {
      chip.addEventListener("click", () => sendUserQuery(chip.dataset.q));
    });
  }

  function initScrollReveals() {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function renderMap(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const hubs = global.MedShareData.HUBS;
    const liveMeds = global.MedShareData.getLiveMedicines();
    let activeFilter = "all";
    let selectedHubId = hubs[0].id;
    let userLocation = null;
    let leafletMap = null;

    function getPinColor(type) {
      if (type === "ngo") return "#059669";
      if (type === "dropoff") return "#0284c7";
      if (type === "pharmacy") return "#84cc16";
      return "#111827";
    }

    function distanceLabel(hub) {
      if (!userLocation || !hub.lat || !hub.lng) return hub.distance;
      const km = haversineKm(userLocation.lat, userLocation.lng, hub.lat, hub.lng);
      return `${km.toFixed(1)} km from you`;
    }

    function draw() {
      let visibleHubs = hubs.filter((h) => activeFilter === "all" || h.type === activeFilter);
      if (userLocation) {
        visibleHubs = [...visibleHubs].sort(
          (a, b) =>
            haversineKm(userLocation.lat, userLocation.lng, a.lat || 28.75, a.lng || 77.49) -
            haversineKm(userLocation.lat, userLocation.lng, b.lat || 28.75, b.lng || 77.49)
        );
      }
      const selectedHub = hubs.find((h) => h.id === selectedHubId) || visibleHubs[0] || hubs[0];
      const medsAtHub = liveMeds.filter((m) => m.hubId === selectedHub.id);
      const useLeaflet = typeof global.L !== "undefined";

      const hubListHtml = visibleHubs
        .map((h) => {
          const count = liveMeds.filter((m) => m.hubId === h.id).length;
          return `
            <div class="map-hub-item ${h.id === selectedHub.id ? "active" : ""}" data-hub="${h.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
                <strong style="font-size:0.88rem;">${h.name}</strong>
                <span class="badge badge-blue">${count} Live</span>
              </div>
              <div style="font-size:0.78rem;color:#4b5563;margin-top:0.2rem;">${h.area} • ${distanceLabel(h)}</div>
            </div>
          `;
        })
        .join("");

      const pinsSvg = visibleHubs
        .map((h) => {
          const isSel = h.id === selectedHub.id;
          const color = getPinColor(h.type);
          const count = liveMeds.filter((m) => m.hubId === h.id).length;
          return `
            <g class="map-pin ${isSel ? "active" : ""}" data-hub="${h.id}" transform="translate(${h.x * 6}, ${h.y * 4.2})">
              ${isSel ? `<circle r="22" fill="${color}" fill-opacity="0.18"/>` : ""}
              <circle r="13" fill="${color}" stroke="#ffffff" stroke-width="3"/>
              <text y="4" text-anchor="middle" font-family="monospace" font-size="10" font-weight="bold" fill="#ffffff">${count || "•"}</text>
              <rect x="-56" y="17" width="112" height="20" rx="10" fill="#ffffff" fill-opacity="0.92" stroke="#e5e7eb"/>
              <text y="30" text-anchor="middle" font-family="Arial, sans-serif" font-size="9.5" font-weight="bold" fill="#111827">${h.name.split(" ").slice(0, 2).join(" ")}</text>
            </g>
          `;
        })
        .join("");

      const mapBodyHtml = useLeaflet
        ? `<div id="leaflet-map-${containerId}" style="width:100%;height:100%;min-height:430px;"></div>`
        : `<svg viewBox="0 0 600 420" style="width:100%;height:100%;min-height:420px;display:block;">
            <defs><pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M 30 0 L 0 0 0 30" fill="none" stroke="#dbeafe" stroke-width="1"/></pattern></defs>
            <rect width="600" height="420" fill="#f0f7fc"/><rect width="600" height="420" fill="url(#grid)"/>
            <path d="M 300 0 C 315 140, 390 220, 420 420" fill="none" stroke="#bae6fd" stroke-width="22" stroke-linecap="round"/>
            <path d="M 140 15 L 265 210 L 380 405" fill="none" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
            <text x="20" y="395" font-family="monospace" font-size="10" fill="#475569">KIET GHAZIABAD HYPERLOCAL PILOT MAP</text>
            ${pinsSvg}
          </svg>`;

      if (leafletMap) {
        try { leafletMap.remove(); } catch (e) {}
        leafletMap = null;
      }

      const dirUrl = selectedHub.lat
        ? `https://www.google.com/maps/dir/?api=1&destination=${selectedHub.lat},${selectedHub.lng}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedHub.area)}`;

      container.innerHTML = `
        <div class="map-shell">
          <div class="map-canvas-wrap">
            <div class="map-controls">
              <button class="map-filter-btn ${activeFilter === "all" ? "active" : ""}" data-filter="all">All Hubs</button>
              <button class="map-filter-btn ${activeFilter === "dropoff" ? "active" : ""}" data-filter="dropoff">KIET Drop-off</button>
              <button class="map-filter-btn ${activeFilter === "ngo" ? "active" : ""}" data-filter="ngo">NGO Centers</button>
              <button class="map-filter-btn ${activeFilter === "pharmacy" ? "active" : ""}" data-filter="pharmacy">Pharmacies</button>
              <button class="map-filter-btn" id="map-locate-btn-${containerId}" style="border-color:#0284c7;color:#0284c7;">📍 Nearest to Me</button>
            </div>
            ${mapBodyHtml}
          </div>
          <div class="map-sidebar">
            <div>
              <span class="mono-label">Selected Hub Details</span>
              <h3 style="margin:0.35rem 0 0.25rem;font-size:1.12rem;">${selectedHub.name}</h3>
              <p style="margin:0;font-size:0.84rem;color:#4b5563;">${selectedHub.desc}</p>
              <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:0.6rem;">
                <span class="badge badge-green">⏰ ${selectedHub.hours}</span>
                <span class="badge badge-blue">🤝 ${selectedHub.partner}</span>
                <a href="${dirUrl}" target="_blank" rel="noopener" class="badge" style="background:#111827;color:#fff;">🗺️ Directions →</a>
              </div>
              ${
                medsAtHub.length > 0
                  ? `<div style="margin-top:0.7rem;font-size:0.8rem;"><strong>Available here:</strong> ${medsAtHub.map((m) => `<a href="detail.html?id=${m.id}" style="color:#0284c7;text-decoration:underline;">${m.name}</a>`).join(", ")}</div>`
                  : `<div style="margin-top:0.7rem;font-size:0.8rem;color:#6b7280;">Accepting drop-offs &amp; NGO pickups daily.</div>`
              }
            </div>
            <div class="mono-label" style="margin-top:0.25rem;">${userLocation ? "Sorted Closest to You" : "All Hyperlocal Points"}</div>
            <div class="map-hub-list">${hubListHtml}</div>
          </div>
        </div>
      `;

      if (useLeaflet) {
        const mapEl = document.getElementById(`leaflet-map-${containerId}`);
        if (mapEl) {
          const centerLat = selectedHub.lat || 28.705;
          const centerLng = selectedHub.lng || 77.425;
          leafletMap = global.L.map(mapEl, { zoomControl: true }).setView([centerLat, centerLng], 12);
          global.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 18
          }).addTo(leafletMap);

          visibleHubs.forEach((h) => {
            if (!h.lat || !h.lng) return;
            const color = getPinColor(h.type);
            const count = liveMeds.filter((m) => m.hubId === h.id).length;
            const isSel = h.id === selectedHub.id;
            const marker = global.L.circleMarker([h.lat, h.lng], {
              radius: isSel ? 12 : 9,
              fillColor: color,
              color: "#ffffff",
              weight: 3,
              opacity: 1,
              fillOpacity: 0.95
            }).addTo(leafletMap);
            marker.bindPopup(`<strong>${h.name}</strong><br>${h.area}<br><b>${count}</b> live item(s) • ${h.hours}`);
            marker.on("click", () => {
              selectedHubId = h.id;
              draw();
            });
            if (isSel) marker.openPopup();
          });

          if (userLocation) {
            global.L.circleMarker([userLocation.lat, userLocation.lng], {
              radius: 9,
              fillColor: "#2563eb",
              color: "#ffffff",
              weight: 3,
              fillOpacity: 1
            })
              .addTo(leafletMap)
              .bindPopup("📍 Your Current Location");
          }
        }
      }

      container.querySelectorAll(".map-filter-btn[data-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeFilter = btn.dataset.filter;
          draw();
        });
      });
      container.querySelectorAll("[data-hub]").forEach((el) => {
        el.addEventListener("click", () => {
          selectedHubId = el.dataset.hub;
          draw();
        });
      });
      const locBtn = document.getElementById(`map-locate-btn-${containerId}`);
      if (locBtn) {
        locBtn.addEventListener("click", () => {
          if (!navigator.geolocation) {
            toast("Geolocation is not supported in this browser.", "error");
            return;
          }
          toast("Finding nearest KIET / Ghaziabad hubs...", "info");
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              draw();
              toast("Map sorted closest to your location!", "success");
            },
            () => toast("Location permission declined — showing default KIET hubs.", "info")
          );
        });
      }
    }

    draw();
  }

  let uiBooted = false;
  async function bootUI() {
    if (uiBooted) return;
    uiBooted = true;
    if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    mountHeader();
    mountFooter();
    if (!document.getElementById("ai-chat-fab")) {
      mountChatbox();
    }
    initScrollReveals();
    if (global.MedShareData && global.MedShareData.ready) {
      await global.MedShareData.ready();
      mountHeader();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootUI);
  } else {
    bootUI();
  }

  global.MedShareUI = {
    toast,
    renderMedCard,
    renderMap,
    formatExpiryBadge,
    mountHeader
  };
})(window);
