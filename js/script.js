(() => {
  "use strict";
  document.documentElement.classList.add("js");

  // Seletor de caso: mostra o painel escolhido (os links do WhatsApp já estão no HTML)
  const tabs = [...document.querySelectorAll(".cases button")];
  const panels = [...document.querySelectorAll(".panel")];
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const playEnter = (el) => {
    if (reduceMotion) return;
    el.classList.remove("panel-enter");
    void el.offsetWidth; // força reflow para poder repetir a animação
    el.classList.add("panel-enter");
  };
  const pick = (i) => {
    tabs.forEach((t, j) => t.setAttribute("aria-pressed", String(j === i)));
    panels.forEach((p, j) => {
      p.hidden = j !== i;
    });
    playEnter(panels[i]);
  };
  tabs.forEach((t, i) => t.addEventListener("click", () => pick(i)));
  if (tabs.length) pick(0);

  // Índice lateral: marca a seção visível
  const links = [...document.querySelectorAll(".rail a")];
  const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          links.forEach((l) => l.removeAttribute("aria-current"));
          const a = byId.get(e.target.id);
          if (a) a.setAttribute("aria-current", "true");
        });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document
      .querySelectorAll("main section[id]")
      .forEach((s) => byId.has(s.id) && spy.observe(s));

    // Feixe da linha do tempo desenha ao entrar na tela
    const tl = document.querySelector(".tl");
    if (tl) {
      const once = new IntersectionObserver(
        (es, o) =>
          es.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add("on");
              o.unobserve(e.target);
            }
          }),
        { threshold: 0.4 },
      );
      once.observe(tl);
    }
  } else {
    document.querySelector(".tl")?.classList.add("on");
  }

  // Formulário em etapas: tudo roda no navegador, nada é enviado a
  // nenhum servidor. No fim, as respostas só montam o texto da
  // mensagem do WhatsApp.
  const stepForm = document.querySelector("[data-step-form]");
  if (stepForm) {
    const phone = stepForm.dataset.phone || "";
    const panels2 = [...stepForm.querySelectorAll(".step-panel")];
    const dots = [...stepForm.querySelectorAll(".step-progress li")];
    const fill = stepForm.querySelector("[data-fill]");
    const progress = stepForm.querySelector(".step-progress");
    const hint = stepForm.querySelector("[data-hint]");
    const backBtn = stepForm.querySelector('[data-action="back"]');
    const nextBtn = stepForm.querySelector('[data-action="next"]');
    const sendBtn = stepForm.querySelector('[data-action="send"]');
    const totalSteps = panels2.length;

    const state = { caso: "", local: "", nome: "", periodo: "", obs: "" };
    let current = 1;

    // Grupos de botões (caso / local / período): seleção única por grupo
    stepForm.querySelectorAll(".opt-grid").forEach((group) => {
      const field = group.dataset.field;
      const optional = group.dataset.optional === "true";
      const opts = [...group.querySelectorAll("button")];
      opts.forEach((btn) => {
        btn.addEventListener("click", () => {
          const already = btn.getAttribute("aria-pressed") === "true";
          opts.forEach((b) => b.setAttribute("aria-pressed", "false"));
          if (already && optional) {
            state[field] = "";
          } else {
            btn.setAttribute("aria-pressed", "true");
            state[field] = btn.dataset.value || "";
          }
          refreshStep();
        });
      });
    });

    const nomeInput = stepForm.querySelector("#f-nome");
    const obsInput = stepForm.querySelector("#f-obs");
    if (nomeInput)
      nomeInput.addEventListener("input", () => {
        state.nome = nomeInput.value;
        refreshStep();
      });
    if (obsInput)
      obsInput.addEventListener("input", () => {
        state.obs = obsInput.value;
      });

    const isStepValid = (n) => {
      if (n === 1) return !!state.caso;
      if (n === 2) return !!state.local;
      if (n === 3) return state.nome.trim().length > 0;
      return true;
    };

    const refreshStep = () => {
      const valid = isStepValid(current);
      if (current < totalSteps) {
        nextBtn.disabled = !valid;
        hint.textContent = valid ? "" : "Escolha uma opção para continuar.";
      } else {
        sendBtn.disabled = !valid;
        hint.textContent = valid
          ? ""
          : "Digite seu nome para enviar pelo WhatsApp.";
      }
    };

    const goToStep = (n, moveFocus = true) => {
      current = Math.min(Math.max(n, 1), totalSteps);
      panels2.forEach((p, i) => {
        p.hidden = i !== current - 1;
      });
      playEnter(panels2[current - 1]);
      panels2[current - 1].setAttribute("tabindex", "-1");
      if (moveFocus) panels2[current - 1].focus({ preventScroll: true });

      if (fill) fill.style.width = `${(current / totalSteps) * 100}%`;
      if (progress) {
        progress.setAttribute("aria-valuenow", String(current));
        progress.setAttribute(
          "aria-label",
          `Progresso do formulário, etapa ${current} de ${totalSteps}`,
        );
      }
      dots.forEach((li, i) => {
        li.removeAttribute("data-current");
        li.removeAttribute("data-done");
        if (i + 1 === current) li.setAttribute("data-current", "");
        else if (i + 1 < current) li.setAttribute("data-done", "");
      });

      backBtn.hidden = current === 1;
      const last = current === totalSteps;
      nextBtn.hidden = last;
      sendBtn.hidden = !last;
      refreshStep();
    };

    backBtn.addEventListener("click", () => goToStep(current - 1));
    nextBtn.addEventListener("click", () => goToStep(current + 1));
    sendBtn.addEventListener("click", () => {
      if (sendBtn.disabled) return;
      const linhas = [
        "Olá, Érica! Vi seu site e gostaria de agendar uma avaliação de laserterapia.",
        state.caso ? `Caso: ${state.caso}` : "",
        state.local ? `Atendimento: ${state.local}` : "",
        state.nome ? `Nome: ${state.nome}` : "",
        state.periodo ? `Melhor período: ${state.periodo}` : "",
        state.obs ? `Observações: ${state.obs}` : "",
      ].filter(Boolean);
      const texto = encodeURIComponent(linhas.join("\n"));
      window.open(
        `https://wa.me/${phone}?text=${texto}`,
        "_blank",
        "noopener,noreferrer",
      );
      hint.textContent = "Prontinho! Finalize o envio no WhatsApp que abriu.";
    });

    goToStep(1, false);
  }

  const y = document.getElementById("ano");
  if (y) y.textContent = String(new Date().getFullYear());
})();
