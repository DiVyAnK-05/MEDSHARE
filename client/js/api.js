/* ==========================================================================
   MedShare API Client (Talks to Express + MongoDB Atlas backend)
   Uses httpOnly JWT cookies via credentials: "include"
   ========================================================================== */

(function (global) {
  const API_BASE = "";

  async function request(path, options = {}) {
    const res = await fetch(API_BASE + path, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    });

    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch (e) {
      data = {};
    }

    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.payload = data;
      throw err;
    }
    return data;
  }

  global.MedShareAPI = {
    health() {
      return request("/api/health");
    },
    bootstrap() {
      return request("/api/bootstrap");
    },
    auth: {
      register(payload) {
        return request("/api/auth/register", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      login(payload) {
        return request("/api/auth/login", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      demoLogin(payload) {
        return request("/api/auth/demo-login", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      logout() {
        return request("/api/auth/logout", { method: "POST" });
      },
      me() {
        return request("/api/auth/me");
      }
    },
    medicines: {
      list(status) {
        const qs = status ? `?status=${encodeURIComponent(status)}` : "";
        return request(`/api/medicines${qs}`);
      },
      getById(id) {
        return request(`/api/medicines/${encodeURIComponent(id)}`);
      },
      create(payload) {
        return request("/api/medicines", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      updateStatus(id, payload) {
        return request(`/api/medicines/${encodeURIComponent(id)}/status`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
      },
      logFailedAI(payload) {
        return request("/api/medicines/ai-log", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      }
    },
    requests: {
      list() {
        return request("/api/requests");
      },
      create(payload) {
        return request("/api/requests", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      updateStatus(id, payload) {
        return request(`/api/requests/${encodeURIComponent(id)}/status`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
      }
    },
    ngos: {
      list() {
        return request("/api/ngos");
      },
      applyPartner(payload) {
        return request("/api/ngos/apply", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      addStaffRunner(staffName) {
        return request("/api/ngos/staff", {
          method: "POST",
          body: JSON.stringify({ staffName })
        });
      },
      createVolunteerNeed(payload) {
        return request("/api/ngos/volunteers", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      joinVolunteerNeed(id, volunteerName) {
        return request(`/api/ngos/volunteers/${encodeURIComponent(id)}/join`, {
          method: "POST",
          body: JSON.stringify({ volunteerName })
        });
      },
      thankFundDonor(id, ngoThanks) {
        return request(`/api/ngos/funds/${encodeURIComponent(id)}/thank`, {
          method: "PATCH",
          body: JSON.stringify({ ngoThanks })
        });
      }
    },
    community: {
      addReview(payload) {
        return request("/api/reviews", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      addFundDonation(payload) {
        return request("/api/funds", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      addTicket(payload) {
        return request("/api/tickets", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      replyTicket(id, payload) {
        return request(`/api/tickets/${encodeURIComponent(id)}/reply`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
      }
    },
    notifications: {
      vapidKey() {
        return request("/api/notifications/vapid-public-key");
      },
      subscribe(subscription) {
        return request("/api/notifications/subscribe", {
          method: "POST",
          body: JSON.stringify(subscription)
        });
      },
      listMy() {
        return request("/api/notifications/my");
      },
      markAllRead() {
        return request("/api/notifications/read-all", { method: "PATCH" });
      }
    },
    admin: {
      summary() {
        return request("/api/admin/summary");
      },
      setNgoApproval(ngoId, approvalStatus) {
        return request(`/api/admin/ngos/${encodeURIComponent(ngoId)}/status`, {
          method: "PATCH",
          body: JSON.stringify({ approvalStatus })
        });
      },
      recallBatch(payload) {
        return request("/api/admin/recall", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      },
      resetSeed() {
        return request("/api/admin/reset-seed", { method: "POST" });
      }
    }
  };
})(window);
