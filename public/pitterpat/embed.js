const params = new URLSearchParams(window.location.search);
if (params.get("embed") === "1") {
  document.documentElement.classList.add("is-embed");
}

let currentStatus = "idle";
let currentAnimal = "";
let currentCoatIndex = 0;
let activeLoop = null;
let moodLoop = null;

function clickMood(pattern) {
  const buttons = Array.from(document.querySelectorAll("#moods button"));
  if (!buttons.length) return false;
  const target = buttons.find((b) => pattern.test(b.textContent || ""));
  if (target) {
    target.click();
    return true;
  }
  return false;
}

function triggerActiveMood() {
  const buttons = Array.from(document.querySelectorAll("#moods button"));
  const awakeBtns = buttons.filter(
    (b) => !/nap|sleep|loaf|rest|hide|den|burrow|curl|doze/i.test(b.textContent || "")
  );
  if (!awakeBtns.length) return;
  const pick = awakeBtns[Math.floor(Math.random() * awakeBtns.length)];
  pick.click();
}

function readCatalog() {
  const animals = Array.from(document.querySelectorAll("#animals button")).map((b) => ({
    id: b.getAttribute("data-id") || "",
    label: (b.textContent || "").trim(),
  })).filter((a) => a.id);

  const coats = Array.from(document.querySelectorAll("#coats button")).map((b, idx) => {
    const sw = b.querySelector(".swatch");
    return {
      index: idx,
      label: (b.textContent || "").trim(),
      swatch: sw ? sw.style.background : "",
    };
  });

  const activeAnimalBtn = document.querySelector('#animals button[aria-pressed="true"]');
  const activeAnimal = activeAnimalBtn?.getAttribute("data-id") || animals[0]?.id || "cat";

  return { animals, coats, activeAnimal };
}

function sendCatalog() {
  const { animals, coats, activeAnimal } = readCatalog();
  if (!animals.length) return;
  window.parent?.postMessage(
    {
      type: "pitterpat:catalog",
      animals,
      coats,
      activeAnimal,
    },
    window.location.origin
  );
}

function applyAnimal(animalId) {
  if (!animalId) return false;
  const btn = document.querySelector(`#animals button[data-id="${animalId}"]`);
  if (btn && btn.getAttribute("aria-pressed") !== "true") {
    btn.click();
    return true;
  }
  return false;
}

function applyCoat(coatIndex) {
  const buttons = Array.from(document.querySelectorAll("#coats button"));
  if (!buttons.length) return;
  const safeIdx = Math.max(0, Math.min(Number(coatIndex) || 0, buttons.length - 1));
  const btn = buttons[safeIdx];
  if (btn && btn.getAttribute("aria-pressed") !== "true") {
    btn.click();
  }
}

function stopLoops() {
  if (activeLoop) {
    clearInterval(activeLoop);
    activeLoop = null;
  }
  if (moodLoop) {
    clearInterval(moodLoop);
    moodLoop = null;
  }
}

function applyStatus(status) {
  stopLoops();

  if (status === "paused" || status === "break") {
    if (!clickMood(/sleep|nap|doze/i)) {
      clickMood(/loaf|rest|curl/i);
    }
    return;
  }

  if (status === "running") {
    triggerActiveMood();

    let angle = 0;
    activeLoop = setInterval(() => {
      angle += 0.45;
      const cx = window.innerWidth / 2 + Math.cos(angle) * 95;
      const cy = window.innerHeight / 2 + Math.sin(angle * 0.7) * 45;
      window.dispatchEvent(
        new PointerEvent("pointermove", { clientX: cx, clientY: cy })
      );
    }, 350);

    moodLoop = setInterval(triggerActiveMood, 9000);
  }
}

window.addEventListener("message", (event) => {
  if (event.origin !== window.location.origin) return;
  const data = event.data;
  if (!data || data.type !== "pitterpat:state") return;

  let animalChanged = false;
  if (data.animal && data.animal !== currentAnimal) {
    currentAnimal = data.animal;
    animalChanged = applyAnimal(currentAnimal);
  }

  if (typeof data.coatIndex === "number") {
    currentCoatIndex = data.coatIndex;
    if (animalChanged) {
      setTimeout(() => {
        applyCoat(currentCoatIndex);
        sendCatalog();
      }, 60);
    } else {
      applyCoat(currentCoatIndex);
    }
  } else if (animalChanged) {
    setTimeout(sendCatalog, 60);
  }

  if (data.status && data.status !== currentStatus) {
    currentStatus = data.status;
    applyStatus(currentStatus);
  }
});

function notifyReady() {
  sendCatalog();
  window.parent?.postMessage({ type: "pitterpat:ready" }, window.location.origin);
}

const coatsEl = document.getElementById("coats");
if (coatsEl) {
  const coatObs = new MutationObserver(() => {
    if (coatsEl.children.length > 0) {
      sendCatalog();
    }
  });
  coatObs.observe(coatsEl, { childList: true });
}

const moodsEl = document.getElementById("moods");
if (moodsEl) {
  if (moodsEl.children.length > 0) {
    notifyReady();
  } else {
    const obs = new MutationObserver(() => {
      if (moodsEl.children.length > 0) {
        obs.disconnect();
        notifyReady();
      }
    });
    obs.observe(moodsEl, { childList: true });
  }
}