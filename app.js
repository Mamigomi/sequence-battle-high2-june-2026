const DATA_URL = "./sequence_questions.json";
const TOTAL_SECONDS = 120;
const REQUIRED_COUNT = 19;
const FIXED_CHOICES = [
  "① (A) - (C) - (B)",
  "② (B) - (A) - (C)",
  "③ (B) - (C) - (A)",
  "④ (C) - (A) - (B)",
  "⑤ (C) - (B) - (A)",
];

const state = {
  allQuestions: [],
  queue: [],
  wrongQuestions: [],
  currentIndex: 0,
  currentQuestion: null,
  score: 0,
  correct: 0,
  wrong: 0,
  hpMax: 1900,
  hp: 1900,
  seconds: TOTAL_SECONDS,
  timerId: null,
  answered: false,
  reviewMode: false,
};

const els = {
  modeLabel: document.getElementById("modeLabel"),
  timer: document.getElementById("timer"),
  score: document.getElementById("score"),
  progress: document.getElementById("progress"),
  screenShake: document.getElementById("screenShake"),
  damagePop: document.getElementById("damagePop"),
  boss: document.getElementById("boss"),
  hpText: document.getElementById("hpText"),
  hpFill: document.getElementById("hpFill"),
  loadingScreen: document.getElementById("loadingScreen"),
  errorScreen: document.getElementById("errorScreen"),
  quizScreen: document.getElementById("quizScreen"),
  resultScreen: document.getElementById("resultScreen"),
  errorMessage: document.getElementById("errorMessage"),
  retryButton: document.getElementById("retryButton"),
  questionNumber: document.getElementById("questionNumber"),
  roundBadge: document.getElementById("roundBadge"),
  leadText: document.getElementById("leadText"),
  sectionsGrid: document.getElementById("sectionsGrid"),
  choices: document.getElementById("choices"),
  feedbackPanel: document.getElementById("feedbackPanel"),
  feedbackTitle: document.getElementById("feedbackTitle"),
  feedbackAnswer: document.getElementById("feedbackAnswer"),
  explanationText: document.getElementById("explanationText"),
  nextButton: document.getElementById("nextButton"),
  resultMode: document.getElementById("resultMode"),
  resultTitle: document.getElementById("resultTitle"),
  correctCount: document.getElementById("correctCount"),
  wrongCount: document.getElementById("wrongCount"),
  finalScore: document.getElementById("finalScore"),
  resultSummary: document.getElementById("resultSummary"),
  restartButton: document.getElementById("restartButton"),
  reviewButton: document.getElementById("reviewButton"),
};

function showScreen(name) {
  [els.loadingScreen, els.errorScreen, els.quizScreen, els.resultScreen].forEach((screen) => {
    screen.classList.remove("active");
  });
  els[name].classList.add("active");
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function validateQuestions(questions) {
  const expectedIds = ["18", "19", "20", "21", "22", "23", "24", "26", "29", "30", "31", "32", "33", "34", "35", "38", "39", "40", "41~42"];
  if (!Array.isArray(questions)) {
    throw new Error("JSON 최상위 구조가 배열이 아닙니다.");
  }
  if (questions.length !== REQUIRED_COUNT) {
    throw new Error(`문제 수가 ${REQUIRED_COUNT}개가 아닙니다. 현재 ${questions.length}개입니다.`);
  }
  const ids = questions.map((question) => String(question.id));
  if (ids.join(",") !== expectedIds.join(",")) {
    throw new Error("문제 id 목록이 대상 목록과 일치하지 않습니다.");
  }
  questions.forEach((question) => {
    const choicesOk = Array.isArray(question.choices) &&
      question.choices.length === FIXED_CHOICES.length &&
      question.choices.every((choice, index) => choice === FIXED_CHOICES[index]);
    if (!choicesOk) {
      throw new Error(`${question.id}번 보기 형식이 고정 형식과 다릅니다.`);
    }
    if (![2, 3, 4, 5].includes(Number(question.answer))) {
      throw new Error(`${question.id}번 정답 값이 올바르지 않습니다.`);
    }
    if (!question.sections || !question.sections.A || !question.sections.B || !question.sections.C) {
      throw new Error(`${question.id}번 A/B/C 조각이 누락되었습니다.`);
    }
    if (!question.explanation) {
      throw new Error(`${question.id}번 해설이 비어 있습니다.`);
    }
  });
}

async function loadQuestions() {
  showScreen("loadingScreen");
  els.modeLabel.textContent = "Loading";
  stopTimer();

  try {
    const response = await fetch(DATA_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const questions = await response.json();
    validateQuestions(questions);
    state.allQuestions = questions;
    startGame(false);
  } catch (error) {
    els.errorMessage.textContent = `sequence_questions.json을 불러오지 못했습니다. ${error.message}`;
    els.modeLabel.textContent = "Error";
    showScreen("errorScreen");
  }
}

function startGame(reviewMode) {
  const source = reviewMode ? state.wrongQuestions : state.allQuestions;
  state.queue = shuffle(source);
  state.currentIndex = 0;
  state.currentQuestion = null;
  state.wrongQuestions = reviewMode ? [] : [];
  state.score = 0;
  state.correct = 0;
  state.wrong = 0;
  state.hpMax = Math.max(500, state.queue.length * 100);
  state.hp = state.hpMax;
  state.seconds = TOTAL_SECONDS;
  state.answered = false;
  state.reviewMode = reviewMode;

  els.modeLabel.textContent = reviewMode ? "Review" : "Battle";
  els.reviewButton.classList.add("hidden");
  updateHud();
  showScreen("quizScreen");
  startTimer();
  renderQuestion();
}

function startTimer() {
  stopTimer();
  els.timer.textContent = state.seconds;
  state.timerId = window.setInterval(() => {
    state.seconds -= 1;
    els.timer.textContent = state.seconds;
    if (state.seconds <= 0) {
      finishGame("time");
    }
  }, 1000);
}

function stopTimer() {
  if (state.timerId) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function updateHud() {
  els.score.textContent = state.score;
  els.progress.textContent = `${Math.min(state.currentIndex + 1, state.queue.length)} / ${state.queue.length}`;
  const hpPercent = state.hpMax === 0 ? 0 : Math.max(0, Math.round((state.hp / state.hpMax) * 100));
  els.hpText.textContent = `${hpPercent}%`;
  els.hpFill.style.width = `${hpPercent}%`;
}

function renderQuestion() {
  if (state.currentIndex >= state.queue.length) {
    finishGame("clear");
    return;
  }

  state.answered = false;
  state.currentQuestion = state.queue[state.currentIndex];
  els.feedbackPanel.classList.remove("visible");
  els.feedbackTitle.className = "feedback-title";
  els.questionNumber.textContent = `${state.currentQuestion.number}번`;
  els.roundBadge.textContent = `${state.currentIndex + 1} / ${state.queue.length}`;
  els.leadText.textContent = state.currentQuestion.lead;
  els.progress.textContent = `${state.currentIndex + 1} / ${state.queue.length}`;

  els.sectionsGrid.innerHTML = "";
  ["A", "B", "C"].forEach((key) => {
    const card = document.createElement("article");
    card.className = "section-card";
    const title = document.createElement("h3");
    title.textContent = `(${key})`;
    const body = document.createElement("p");
    body.textContent = state.currentQuestion.sections[key];
    card.append(title, body);
    els.sectionsGrid.append(card);
  });

  els.choices.innerHTML = "";
  state.currentQuestion.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.className = "choice-button";
    button.type = "button";
    button.textContent = choice;
    button.dataset.answer = String(index + 1);
    button.addEventListener("click", () => chooseAnswer(index + 1, button));
    els.choices.append(button);
  });
}

function chooseAnswer(answer, selectedButton) {
  if (state.answered) {
    return;
  }
  state.answered = true;
  const correctAnswer = Number(state.currentQuestion.answer);
  const isCorrect = answer === correctAnswer;
  const answerText = state.currentQuestion.choices[correctAnswer - 1];

  Array.from(els.choices.children).forEach((button) => {
    button.disabled = true;
    const buttonAnswer = Number(button.dataset.answer);
    if (buttonAnswer === correctAnswer) {
      button.classList.add("correct");
    }
  });

  if (isCorrect) {
    const critical = Math.random() < 0.22;
    const damage = critical ? 170 : 100;
    selectedButton.classList.add("correct");
    state.correct += 1;
    state.score += critical ? 150 : 100;
    state.hp = Math.max(0, state.hp - damage);
    showHitEffect(damage, critical);
    els.feedbackTitle.textContent = critical ? "CRITICAL HIT!" : "DAMAGE!";
    els.feedbackTitle.classList.add("correct");
  } else {
    selectedButton.classList.add("wrong");
    state.wrong += 1;
    if (!state.reviewMode) {
      state.wrongQuestions.push(state.currentQuestion);
    }
    els.feedbackTitle.textContent = "오답입니다";
    els.feedbackTitle.classList.add("wrong");
  }

  els.feedbackAnswer.textContent = `정답: ${answerText}`;
  els.explanationText.textContent = state.currentQuestion.explanation;
  els.feedbackPanel.classList.add("visible");
  els.nextButton.textContent = state.currentIndex === state.queue.length - 1 ? "결과 보기" : "다음 문제";
  updateHud();
}

function showHitEffect(damage, critical) {
  els.damagePop.textContent = critical ? `CRITICAL HIT -${damage}` : `DAMAGE -${damage}`;
  els.damagePop.classList.remove("show");
  els.boss.classList.remove("hit", "critical");
  els.screenShake.classList.remove("screen-shake");
  void els.damagePop.offsetWidth;
  els.damagePop.classList.add("show");
  els.boss.classList.add(critical ? "critical" : "hit");
  els.screenShake.classList.add("screen-shake");
}

function nextQuestion() {
  if (!state.answered) {
    return;
  }
  state.currentIndex += 1;
  renderQuestion();
}

function finishGame(reason) {
  stopTimer();
  showScreen("resultScreen");
  els.modeLabel.textContent = "Result";
  els.resultMode.textContent = state.reviewMode ? "Review Result" : "Battle Result";
  els.correctCount.textContent = state.correct;
  els.wrongCount.textContent = state.wrong;
  els.finalScore.textContent = state.score;
  els.progress.textContent = `${state.queue.length} / ${state.queue.length}`;
  els.hpText.textContent = `${Math.max(0, Math.round((state.hp / state.hpMax) * 100))}%`;

  if (reason === "time") {
    els.resultTitle.textContent = "시간 종료";
    els.resultSummary.textContent = "120초가 끝났습니다. 틀린 문제를 복습하며 다시 공격해 보세요.";
  } else if (state.hp <= 0) {
    els.resultTitle.textContent = "Boss Defeated";
    els.resultSummary.textContent = "보스를 쓰러뜨렸습니다. 순서 단서가 제대로 들어왔습니다.";
  } else {
    els.resultTitle.textContent = "Battle Complete";
    els.resultSummary.textContent = "모든 문제를 풀었습니다. 남은 HP는 다시 도전해서 깎을 수 있습니다.";
  }

  if (!state.reviewMode && state.wrongQuestions.length > 0) {
    els.reviewButton.classList.remove("hidden");
    els.reviewButton.textContent = `오답 복습 (${state.wrongQuestions.length})`;
  } else {
    els.reviewButton.classList.add("hidden");
  }
}

els.retryButton.addEventListener("click", loadQuestions);
els.nextButton.addEventListener("click", nextQuestion);
els.restartButton.addEventListener("click", () => startGame(false));
els.reviewButton.addEventListener("click", () => {
  if (state.wrongQuestions.length > 0) {
    startGame(true);
  }
});

loadQuestions();
