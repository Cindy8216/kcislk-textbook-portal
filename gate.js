// 發書相關四頁（teacher、handout、admin、sort）共用的密碼畫面。
// 密碼由後端 Apps Script 檢查（專案設定 → 指令碼屬性 HANDOUT_PASSWORD），這裡不存正確密碼。
// 只要在網頁 <head> 引入這個檔案，所有呼叫後端的要求都會自動帶上密碼。
(function () {
  const HOST = "https://script.google.com/macros/";
  const STORE = "kcis_handout_key";
  const HOURS = 12;                       // 輸入一次，同一台電腦 12 小時內不用再輸入
  const rawFetch = window.fetch.bind(window);
  const rawBeacon = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null;
  let key = load(), asking = null, base = "";

  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE) || "null"); return s && s.exp > Date.now() ? s.key : ""; }
    catch (e) { return ""; }
  }
  function save(k) { key = k; try { localStorage.setItem(STORE, JSON.stringify({ key: k, exp: Date.now() + HOURS * 3600e3 })); } catch (e) {} }
  function clear() { key = ""; try { localStorage.removeItem(STORE); } catch (e) {} }
  function withKey(url) { return url + (url.indexOf("?") < 0 ? "?" : "&") + "key=" + encodeURIComponent(key); }

  function ask() {
    if (asking) return asking;
    asking = new Promise(resolve => {
      const show = () => {
        const d = document.createElement("div");
        d.style.cssText = "position:fixed;inset:0;z-index:99999;background:#0f172a;display:flex;align-items:center;justify-content:center;padding:20px;font-family:'Microsoft JhengHei','PingFang TC',system-ui,sans-serif";
        d.innerHTML = '<form style="background:#fff;border-radius:16px;padding:28px;width:100%;max-width:340px;box-sizing:border-box;color:#0f172a">'
          + '<div style="font-size:19px;font-weight:700">請輸入發書密碼</div>'
          + '<div style="font-size:14px;color:#475569;margin:6px 0 16px">Please enter the distribution password.<br>密碼請洽國際處教學組 (IPD Academic Section).</div>'
          + '<input type="password" autocomplete="current-password" aria-label="發書密碼 Password" style="width:100%;box-sizing:border-box;font-size:17px;padding:11px 12px;border:1px solid #94a3b8;border-radius:10px;color:#0f172a;background:#fff">'
          + '<div role="alert" style="min-height:22px;font-size:14px;color:#b91c1c;margin:8px 0"></div>'
          + '<button style="width:100%;font-size:16px;font-weight:700;padding:12px;border:0;border-radius:10px;background:#1d4ed8;color:#fff;cursor:pointer">進入 Enter</button></form>';
        document.body.appendChild(d);
        const input = d.querySelector("input"), msg = d.querySelector("[role=alert]"), btn = d.querySelector("button");
        input.focus();
        d.querySelector("form").addEventListener("submit", async ev => {
          ev.preventDefault();
          const k = input.value.trim();
          if (!k) { msg.textContent = "請輸入密碼"; return; }
          btn.disabled = true; btn.textContent = "檢查中…"; msg.textContent = "";
          let r = null;
          for (let i = 0; i < 3 && !r; i++) {
            try { r = JSON.parse(await (await rawFetch(base + "?action=checkKey&key=" + encodeURIComponent(k))).text()); }
            catch (e) { await new Promise(s => setTimeout(s, 700 * (i + 1))); }
          }
          btn.disabled = false; btn.textContent = "進入 Enter";
          if (r && r.ok) { save(k); d.remove(); asking = null; resolve(); return; }
          msg.textContent = !r ? "連線失敗，請再試一次" : r.notSet ? "尚未設定密碼，請洽承辦人" : "密碼不正確 Incorrect password";
          input.select();
        });
      };
      document.body ? show() : document.addEventListener("DOMContentLoaded", show);
    });
    return asking;
  }

  window.fetch = async function (url, opts) {
    if (typeof url !== "string" || url.indexOf(HOST) !== 0) return rawFetch(url, opts);
    base = url.split("?")[0];
    for (;;) {
      if (!key) await ask();
      const used = key;
      const res = await rawFetch(withKey(url), opts);
      const text = await res.clone().text();
      if (text.length < 300 && text.indexOf('"needKey":true') >= 0) { if (key === used) clear(); continue; }  // 密碼換過了 → 重新輸入
      return res;
    }
  };
  if (rawBeacon) navigator.sendBeacon = function (url, data) {
    return rawBeacon(String(url).indexOf(HOST) === 0 && key ? withKey(String(url)) : url, data);
  };
})();
