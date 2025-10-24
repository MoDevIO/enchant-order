const WORD_BANK = [
  { word: "abate", definition: "to become less intense or widespread" },
  { word: "banter", definition: "playful and friendly exchange of teasing remarks" },
  { word: "candor", definition: "the quality of being open and honest" },
  { word: "daunt", definition: "to discourage or intimidate" },
  { word: "elated", definition: "filled with joy or pride" },
  { word: "fervent", definition: "having or displaying a passionate intensity" },
  { word: "gallant", definition: "brave; heroic" },
  { word: "harbor", definition: "to keep a thought or feeling in one's mind" },
  { word: "impart", definition: "to make information known" },
  { word: "jaunty", definition: "having a lively, cheerful, and self-confident manner" },
  { word: "keen", definition: "having or showing eagerness or enthusiasm" },
  { word: "lucid", definition: "expressed clearly; easy to understand" },
  { word: "muster", definition: "to gather or assemble" },
  { word: "nimble", definition: "quick and light in movement or action" },
  { word: "ornate", definition: "made in an intricate shape or decorated with complex patterns" },
  { word: "plummet", definition: "to fall suddenly and steeply" },
  { word: "quell", definition: "to put an end to; to suppress" },
  { word: "resolute", definition: "purposeful, determined, and unwavering" },
  { word: "serene", definition: "calm, peaceful, and untroubled" },
  { word: "tact", definition: "skill and sensitivity in dealing with others" },
  { word: "upheaval", definition: "a sudden violent disruption or change" },
  { word: "vigor", definition: "physical strength and good health" },
  { word: "wary", definition: "feeling or showing caution" },
  { word: "yield", definition: "to produce or provide" },
  { word: "zeal", definition: "great energy or enthusiasm" }
];

const FALL_CONFIG = {
  startDuration: 9000,
  minimumDuration: 4500,
  durationStep: 280,
  baseAltitude: 180,
};

const state = {
  xp: 0,
  streak: 0,
  roundsCompleted: 0,
  roundsCleared: 0,
  currentQuestion: null,
  fallStart: 0,
  fallDuration: FALL_CONFIG.startDuration,
  animationId: null,
  skyMetrics: null,
  answered: false,
  bannerTimer: null,
};

const elements = {
  startButton: document.getElementById("start-run"),
  intro: document.getElementById("round-intro"),
  questionCard: document.getElementById("question-card"),
  questionTitle: document.getElementById("question-title"),
  questionPrompt: document.getElementById("question-prompt"),
  answerForm: document.getElementById("text-answer"),
  answerInput: document.getElementById("answer-input"),
  choices: document.getElementById("choices"),
  timeBoost: document.getElementById("time-boost"),
  resultBanner: document.getElementById("result-banner"),
  resultTitle: document.getElementById("result-title"),
  resultDetail: document.getElementById("result-detail"),
  nextButton: document.getElementById("next-round"),
  xp: document.getElementById("xp"),
  streak: document.getElementById("streak"),
  accuracy: document.getElementById("accuracy"),
  player: document.querySelector(".player"),
  sky: document.querySelector(".sky-well"),
  altitude: document.getElementById("altitude"),
  log: document.getElementById("log-entries"),
};

elements.startButton.addEventListener("click", startGame);
elements.nextButton.addEventListener("click", () => {
  hideBanner();
  nextRound();
});
elements.answerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state.currentQuestion || state.answered) {
    return;
  }
  const rawGuess = elements.answerInput.value.trim();
  const guess = rawGuess.toLowerCase();
  if (!guess) {
    announce("Keep diving!", "Type the matching word before you land.");
    return;
  }
  const isCorrect = guess === state.currentQuestion.answer;
  registerAttempt(isCorrect, rawGuess);
  if (isCorrect) {
    endRound(true, state.currentQuestion.entry.word);
  } else {
    elements.answerInput.value = "";
  }
});

function startGame() {
  resetState();
  elements.intro.hidden = true;
  nextRound();
}

function resetState() {
  state.xp = 0;
  state.streak = 0;
  state.roundsCompleted = 0;
  state.roundsCleared = 0;
  state.fallDuration = FALL_CONFIG.startDuration;
  state.skyMetrics = null;
  updateHud();
  clearLog();
  hideBanner();
}

function nextRound() {
  state.currentQuestion = buildQuestion();
  state.answered = false;
  state.roundsCompleted += 1;
  state.fallDuration = Math.max(
    FALL_CONFIG.minimumDuration,
    FALL_CONFIG.startDuration - (state.roundsCompleted - 1) * FALL_CONFIG.durationStep
  );

  renderQuestion();
  prepareInteraction();
  startFall();
}

function buildQuestion() {
  const entry = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
  const typingChallenge = Math.random() < 0.5;
  if (typingChallenge) {
    return {
      type: "typing",
      entry,
      prompt: entry.definition,
      answer: entry.word.toLowerCase(),
      title: "Identify the Word",
    };
  }
  const wrongDefinitions = pickUniqueDefinitions(entry.word, 3);
  const options = shuffle([entry.definition, ...wrongDefinitions]);
  return {
    type: "choice",
    entry,
    prompt: `What does "${entry.word}" mean?`,
    options,
    answer: entry.definition,
    title: "Match the Meaning",
  };
}

function pickUniqueDefinitions(excludeWord, count) {
  const pool = WORD_BANK.filter((item) => item.word !== excludeWord);
  const definitions = [];
  while (definitions.length < count && pool.length) {
    const index = Math.floor(Math.random() * pool.length);
    const [selected] = pool.splice(index, 1);
    definitions.push(selected.definition);
  }
  return definitions;
}

function renderQuestion() {
  const question = state.currentQuestion;
  if (!question) return;
  elements.questionCard.hidden = false;
  elements.questionCard.classList.remove("typing-mode", "choice-mode");
  const modeClass = question.type === "typing" ? "typing-mode" : "choice-mode";
  elements.questionCard.classList.add(modeClass);
  elements.questionTitle.textContent = question.title;
  elements.questionPrompt.textContent = question.prompt;

  if (question.type === "typing") {
    elements.answerForm.hidden = false;
    elements.choices.hidden = true;
    elements.answerInput.value = "";
    elements.answerInput.placeholder = "Type the matching word";
    setTimeout(() => elements.answerInput.focus(), 80);
  } else {
    elements.answerForm.hidden = true;
    renderChoices(question.options, question.answer);
  }
}

function renderChoices(options, answer) {
  elements.choices.innerHTML = "";
  elements.choices.hidden = false;
  options.forEach((option) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary";
    button.textContent = option;
    button.addEventListener("click", () => {
      if (state.answered) return;
      const isCorrect = option === answer;
      registerAttempt(isCorrect, option);
      if (isCorrect) {
        endRound(true, state.currentQuestion.entry.word);
      } else {
        button.disabled = true;
      }
    });
    elements.choices.appendChild(button);
  });
}

function prepareInteraction() {
  enableInputs();
  hideBanner();
}

function startFall() {
  if (!state.skyMetrics) {
    const rect = elements.sky.getBoundingClientRect();
    const playerRect = elements.player.getBoundingClientRect();
    const groundHeight = 90; // matches CSS
    state.skyMetrics = {
      height: rect.height,
      playerHeight: playerRect.height,
      travel: rect.height - playerRect.height - groundHeight + 16,
    };
  }
  state.fallStart = performance.now();
  cancelAnimationFrame(state.animationId);
  elements.player.style.transform = "translate(-50%, 0px)";
  state.animationId = requestAnimationFrame(stepFall);
}

function stepFall(now) {
  const elapsed = now - state.fallStart;
  const progress = Math.min(elapsed / state.fallDuration, 1);
  const distance = state.skyMetrics.travel * progress;
  elements.player.style.transform = `translate(-50%, ${distance}px)`;

  const altitude = Math.max(
    0,
    Math.round((1 - progress) * FALL_CONFIG.baseAltitude)
  );
  elements.altitude.textContent = `${altitude}m`;

  const speedBonus = 1 + Math.max(0, (state.fallDuration - elapsed) / state.fallDuration) * 0.9;
  elements.timeBoost.textContent = `Speed Bonus: x${speedBonus.toFixed(2)}`;

  if (progress >= 1) {
    if (!state.answered) {
      endRound(false, state.currentQuestion.entry.word, true);
    }
    return;
  }

  state.animationId = requestAnimationFrame(stepFall);
}

function registerAttempt(isCorrect, guess) {
  if (!isCorrect) {
    addLogEntry(false, `Miss: "${guess}" was not the match for ${state.currentQuestion.entry.word.toUpperCase()}.`);
    state.streak = 0;
    announce("Glancing Blow", "The mace scraped by. Try another strike!", false);
  }
}

function endRound(success, word, timedOut = false) {
  if (state.answered) return;
  state.answered = true;
  cancelAnimationFrame(state.animationId);
  disableInputs();

  const elapsed = performance.now() - state.fallStart;
  const timeLeft = Math.max(state.fallDuration - elapsed, 0);
  const speedFactor = state.fallDuration ? timeLeft / state.fallDuration : 0;
  let detail;

  if (success) {
    const baseDamage = 24;
    const damage = Math.round(baseDamage + speedFactor * 48 + state.streak * 6);
    state.xp += damage;
    state.streak += 1;
    state.roundsCleared += 1;
    detail = `Critical impact! +${damage} XP earned.`;
    addLogEntry(
      true,
      `Success: ${word.toUpperCase()} shattered for +${damage} XP. Meaning: ${state.currentQuestion.entry.definition}.`
    );
    announce("Target Shattered", detail, true);
  } else {
    state.streak = 0;
    const missReason = timedOut ? "You hit the ground." : "Answer was off target.";
    detail = `${missReason} The word was "${word}".`;
    const logMessage = timedOut
      ? `Impact absorbed! ${word.toUpperCase()} survived the fall.`
      : `Strike failed. ${word.toUpperCase()} endures.`;
    addLogEntry(false, logMessage);
    announce("Impact Absorbed", detail, true);
  }

  updateHud();
}

function announce(title, detail, allowContinue = false) {
  elements.resultTitle.textContent = title;
  elements.resultDetail.textContent = detail;
  elements.resultBanner.hidden = false;
  elements.nextButton.hidden = !allowContinue;
  if (!allowContinue) {
    if (state.bannerTimer) clearTimeout(state.bannerTimer);
    state.bannerTimer = setTimeout(hideBanner, 1800);
  }
}

function hideBanner() {
  elements.resultBanner.hidden = true;
  elements.nextButton.hidden = true;
  if (state.bannerTimer) {
    clearTimeout(state.bannerTimer);
    state.bannerTimer = null;
  }
}

function enableInputs() {
  elements.answerInput.disabled = false;
  Array.from(elements.choices.querySelectorAll("button")).forEach((button) => {
    button.disabled = false;
  });
}

function disableInputs() {
  elements.answerInput.disabled = true;
  Array.from(elements.choices.querySelectorAll("button")).forEach((button) => {
    button.disabled = true;
  });
}

function updateHud() {
  elements.xp.textContent = state.xp;
  elements.streak.textContent = state.streak;
  const accuracy = state.roundsCompleted
    ? Math.round((state.roundsCleared / state.roundsCompleted) * 100)
    : 0;
  elements.accuracy.textContent = `${accuracy}%`;
}

function addLogEntry(success, message) {
  const li = document.createElement("li");
  li.className = success ? "success-entry" : "fail-entry";
  li.textContent = message;
  elements.log.prepend(li);
  while (elements.log.children.length > 12) {
    elements.log.removeChild(elements.log.lastElementChild);
  }
}

function clearLog() {
  elements.log.innerHTML = "";
}

function shuffle(items) {
  const array = items.slice();
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(state.animationId);
});

window.addEventListener("resize", () => {
  state.skyMetrics = null;
});
