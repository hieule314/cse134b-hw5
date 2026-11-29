"use strict";

(() => {
  const explorer = document.querySelector("details.explorer-panel");
  const narrowScreen = window.matchMedia("(max-width: 63.999rem)");
  function fitExplorer() {
    if (explorer) explorer.open = !narrowScreen.matches;
  }
  fitExplorer();
  narrowScreen.addEventListener("change", fitExplorer);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function setupHeroTyping() {
    const text = document.querySelector(".hero-typing-text");
    const button = document.querySelector(".hero-typing-toggle");
    if (!text || !button) return;

    const phrases = [
      "Building with AI",
      "Automating workflows",
      "Developing web experiences",
      "Solving real world problems",
    ];
    const readingTime = 1550;
    let phraseIndex = 0;
    let visibleCharacters = phrases[0].length;
    let deleting = true;
    let paused = false;
    let timer;

    function typeNextCharacter() {
      const phrase = phrases[phraseIndex];
      visibleCharacters += deleting ? -1 : 1;
      text.textContent = phrase.slice(0, visibleCharacters);

      let delay = deleting ? 38 : 72;
      if (deleting && visibleCharacters === 0) {
        phraseIndex = (phraseIndex + 1) % phrases.length;
        deleting = false;
        delay = 250;
      } else if (!deleting && visibleCharacters === phrase.length) {
        deleting = true;
        delay = readingTime;
      }
      timer = window.setTimeout(typeNextCharacter, delay);
    }

    function updateTypingMotion() {
      window.clearTimeout(timer);
      button.hidden = reducedMotion.matches;
      if (paused || reducedMotion.matches) {
        text.textContent = phrases[phraseIndex];
        visibleCharacters = phrases[phraseIndex].length;
        deleting = true;
        return;
      }
      timer = window.setTimeout(typeNextCharacter, readingTime);
    }

    button.addEventListener("click", () => {
      paused = !paused;
      button.textContent = paused ? "▶" : "Ⅱ";
      button.setAttribute("aria-label", paused ? "Resume typing animation" : "Pause typing animation");
      updateTypingMotion();
    });
    reducedMotion.addEventListener("change", updateTypingMotion);
    updateTypingMotion();
  }

  setupHeroTyping();

  const toolkit = document.querySelector(".toolkit");
  if (!toolkit) return;

  let paused = false;

  // Duplicate only the visual strip. Assistive technology gets one complete list.
  for (const track of toolkit.querySelectorAll(".skill-track")) {
    const copy = track.querySelector(".skill-list").cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    track.append(copy);
  }

  const skillWindows = [...toolkit.querySelectorAll(".skill-window")];
  const help = document.createElement("p");
  help.id = "skill-motion-help";
  help.className = "sr-only";
  help.textContent = "Select a skill row or press Enter or Space while focused to pause or resume rotation.";
  toolkit.append(help);

  function updateMotion() {
    if (reducedMotion.matches) delete toolkit.dataset.skillsMotion;
    else toolkit.dataset.skillsMotion = paused ? "paused" : "running";

    for (const window of skillWindows) {
      const label = window.closest(".skill-row").querySelector("h3").textContent;
      if (reducedMotion.matches) {
        window.removeAttribute("tabindex");
        window.removeAttribute("aria-describedby");
        window.removeAttribute("title");
        window.setAttribute("aria-label", label);
      } else {
        window.tabIndex = 0;
        window.setAttribute("aria-describedby", help.id);
        window.title = paused ? "Select to resume rotation" : "Select to pause rotation";
        window.setAttribute("aria-label", `${label}. Rotation ${paused ? "paused" : "running"}.`);
      }
    }
  }

  function toggleMotion() {
    if (reducedMotion.matches) return;
    paused = !paused;
    updateMotion();
  }

  for (const window of skillWindows) {
    window.setAttribute("role", "group");
    window.addEventListener("click", toggleMotion);
    window.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleMotion();
      }
    });
  }
  reducedMotion.addEventListener("change", updateMotion);
  updateMotion();
})();
