
import { loadLocalAI, askLocalAI, isWebGPUSupported, getAvailableModels } from "./js/ai-engine.js";
import { saveConversation, loadConversation, clearConversation } from "./js/offline-storage.js";

/* =====================================
   STUDYGEN AI — MAIN APPLICATION
===================================== */

const $ = (id) => document.getElementById(id);

const STORAGE = {
  notes: "studygen_notes",
  planner: "studygen_planner",
  library: "studygen_library",
  quizzes: "studygen_quizzes",
  activity: "studygen_activity",
  chats: "studygen_chat_count"
};

let currentPage = "dashboard";
let aiReady = false;
let quizQuestions = [];
let quizIndex = 0;
let quizScore = 0;
let selectedAnswer = null;
let flashcardIndex = 0;
let flashcardFlipped = false;

const flashcards = [
  { question: "What does HTML stand for?", answer: "HyperText Markup Language. It structures content on web pages." },
  { question: "What is CSS used for?", answer: "CSS styles web pages, controlling layout, colors, typography and responsiveness." },
  { question: "What is JavaScript?", answer: "JavaScript is a programming language that adds interactivity and dynamic behavior to websites." },
  { question: "What is a variable?", answer: "A variable is a named storage location used to hold a value." },
  { question: "What is an algorithm?", answer: "An algorithm is a step-by-step procedure for solving a problem." }
];

const questionBank = {
  "General Knowledge": [
    { q: "Which planet is known as the Red Planet?", options: ["Venus", "Mars", "Jupiter", "Saturn"], answer: 1 },
    { q: "How many days are in a leap year?", options: ["364", "365", "366", "367"], answer: 2 },
    { q: "Which is the largest ocean?", options: ["Atlantic", "Indian", "Arctic", "Pacific"], answer: 3 },
    { q: "What is the capital of Nigeria?", options: ["Lagos", "Abuja", "Kano", "Ibadan"], answer: 1 },
    { q: "How many continents are there?", options: ["Five", "Six", "Seven", "Eight"], answer: 2 }
  ],
  "Mathematics": [
    { q: "What is 12 × 8?", options: ["86", "96", "108", "88"], answer: 1 },
    { q: "Solve: 25 + 37", options: ["52", "62", "72", "60"], answer: 1 },
    { q: "What is the square root of 81?", options: ["7", "8", "9", "10"], answer: 2 },
    { q: "What is 15% of 200?", options: ["20", "25", "30", "35"], answer: 2 },
    { q: "What is 7 squared?", options: ["14", "42", "49", "56"], answer: 2 }
  ],
  "Computer Science": [
    { q: "What does CPU stand for?", options: ["Central Processing Unit", "Computer Personal Unit", "Central Program Utility", "Control Processing User"], answer: 0 },
    { q: "Which language structures web pages?", options: ["Python", "HTML", "SQL", "C++"], answer: 1 },
    { q: "What does CSS stand for?", options: ["Creative Style System", "Cascading Style Sheets", "Computer Style Setup", "Colorful Sheet System"], answer: 1 },
    { q: "Which is an input device?", options: ["Monitor", "Printer", "Keyboard", "Speaker"], answer: 2 },
    { q: "What does RAM mean?", options: ["Read Access Memory", "Random Access Memory", "Run Application Memory", "Rapid Active Machine"], answer: 1 }
  ],
  "English": [
    { q: "Which is a noun?", options: ["Quickly", "Beautiful", "Teacher", "Run"], answer: 2 },
    { q: "What is the opposite of ancient?", options: ["Old", "Modern", "Historic", "Past"], answer: 1 },
    { q: "Which is a verb?", options: ["Jump", "Blue", "Chair", "Happy"], answer: 0 },
    { q: "What is the plural of child?", options: ["Childs", "Childes", "Children", "Childrens"], answer: 2 },
    { q: "Choose the correct spelling.", options: ["Recieve", "Receive", "Receeve", "Receve"], answer: 1 }
  ],
  "Science": [
    { q: "What gas do plants absorb?", options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], answer: 2 },
    { q: "What is H2O commonly called?", options: ["Salt", "Water", "Oxygen", "Hydrogen"], answer: 1 },
    { q: "Which organ pumps blood?", options: ["Lungs", "Brain", "Heart", "Kidney"], answer: 2 },
    { q: "What force pulls objects toward Earth?", options: ["Friction", "Gravity", "Magnetism", "Pressure"], answer: 1 },
    { q: "What is the center of an atom called?", options: ["Electron", "Proton", "Nucleus", "Neutron"], answer: 2 }
  ]
};

/* =====================================
   SAFE LOCAL STORAGE
===================================== */

function readData(key, fallback = []) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch (error) {
    console.error("Storage read error:", error);
    return fallback;
  }
}

function writeData(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    alert("Storage is full or unavailable. Please remove some saved files.");
    console.error(error);
  }
}

function addActivity(message) {
  const activities = readData(STORAGE.activity);
  activities.unshift({
    message,
    date: new Date().toLocaleString()
  });

  writeData(STORAGE.activity, activities.slice(0, 10));
  renderActivity();
}

/* =====================================
   NAVIGATION
===================================== */

function navigate(page) {
  const target = $(`page-${page}`);
  if (!target) return;

  currentPage = page;

  document.querySelectorAll(".page").forEach(section => {
    section.classList.remove("active");
  });

  target.classList.add("active");

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const names = {
    dashboard: "Dashboard",
    chat: "AI Tutor",
    notes: "My Notes",
    quiz: "Quiz Center",
    flashcards: "Flashcards",
    math: "Math Solver",
    library: "Study Library",
    planner: "Study Planner",
    progress: "My Progress",
    settings: "Settings"
  };

  $("pageHeading").textContent = names[page] || page;
  $("breadcrumbPage").textContent = (names[page] || page).toUpperCase();

  $("sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (page === "progress") renderProgress();
  if (page === "notes") renderNotes();
  if (page === "planner") renderPlanner();
  if (page === "library") renderLibrary();
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => navigate(button.dataset.page));
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => navigate(button.dataset.go));
});

$("menuToggle").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
});

/* =====================================
   CONNECTION STATUS
===================================== */

function updateConnection() {
  const online = navigator.onLine;

  $("connectionText").textContent = online ? "You're online" : "You're offline";
  $("connectionSubtext").textContent = online
    ? "Internet connection available"
    : "Using saved resources";

  $("topConnectionText").textContent = online ? "Online" : "Offline";
  $("mobileStatus").style.color = online ? "#45d6a0" : "#ffb86b";
}

window.addEventListener("online", updateConnection);
window.addEventListener("offline", updateConnection);

/* =====================================
   DASHBOARD STATISTICS
===================================== */

function updateDashboard() {
  const notes = readData(STORAGE.notes);
  const chats = Number(localStorage.getItem(STORAGE.chats) || 0);
  const quizzes = readData(STORAGE.quizzes);

  $("notesCount").textContent = notes.length;
  $("chatCount").textContent = chats;
  $("quizCount").textContent = quizzes.length;
  $("streakCount").textContent = calculateStreak();

  $("progressNotes").textContent = notes.length;
  $("progressChats").textContent = chats;
  $("progressQuizzes").textContent = quizzes.length;
}

function calculateStreak() {
  const activity = readData(STORAGE.activity);
  const dates = new Set(activity.map(item => {
    const date = new Date(item.date);
    return date.toDateString();
  }));

  let streak = 0;
  const current = new Date();

  while (dates.has(current.toDateString())) {
    streak++;
    current.setDate(current.getDate() - 1);
  }

  return streak;
}

function renderActivity() {
  const activities = readData(STORAGE.activity);

  if (!activities.length) {
    $("recentActivity").innerHTML = `
      <div class="empty-state">
        <span>✧</span>
        <p>Your learning activity will appear here.</p>
      </div>`;
    return;
  }

  $("recentActivity").innerHTML = activities.slice(0, 5).map(item => `
    <div class="activity-item">
      <strong>${escapeHTML(item.message)}</strong>
      <small>${escapeHTML(item.date)}</small>
    </div>
  `).join("");
}

function renderProgress() {
  updateDashboard();

  const notes = readData(STORAGE.notes).length;
  const chats = Number(localStorage.getItem(STORAGE.chats) || 0);
  const quizzes = readData(STORAGE.quizzes).length;

  $("progressSummary").textContent =
    `You've created ${notes} notes, had ${chats} AI learning sessions and completed ${quizzes} quizzes. Keep going!`;
}

/* =====================================
   HTML ESCAPING
===================================== */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* =====================================
   NOTES
===================================== */

function renderNotes() {
  const notes = readData(STORAGE.notes);

  if (!notes.length) {
    $("notesGrid").innerHTML = `
      <div class="empty-state">
        <span>▤</span>
        <p>You haven't created any notes yet.</p>
      </div>`;
    return;
  }

  $("notesGrid").innerHTML = notes.map(note => `
    <article class="note-card">
      <h3>${escapeHTML(note.title)}</h3>
      <p>${escapeHTML(note.content)}</p>
      <small>${escapeHTML(note.date)}</small>
      <button class="delete-btn" data-delete-note="${escapeHTML(note.id)}">Delete note</button>
    </article>
  `).join("");
}

$("newNoteBtn").addEventListener("click", () => {
  $("noteEditor").hidden = false;
  $("noteTitle").focus();
});

$("cancelNoteBtn").addEventListener("click", () => {
  $("noteEditor").hidden = true;
  $("noteTitle").value = "";
  $("noteContent").value = "";
});

$("saveNoteBtn").addEventListener("click", () => {
  const title = $("noteTitle").value.trim();
  const content = $("noteContent").value.trim();

  if (!title || !content) {
    alert("Please enter both a title and note content.");
    return;
  }

  const notes = readData(STORAGE.notes);

  notes.unshift({
    id: crypto.randomUUID(),
    title,
    content,
    date: new Date().toLocaleDateString()
  });

  writeData(STORAGE.notes, notes);
  $("cancelNoteBtn").click();

  renderNotes();
  updateDashboard();
  addActivity(`Created note: ${title}`);
});

$("notesGrid").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-note]");
  if (!button) return;

  const notes = readData(STORAGE.notes);
  const updated = notes.filter(note => note.id !== button.dataset.deleteNote);

  writeData(STORAGE.notes, updated);
  renderNotes();
  updateDashboard();
});

/* =====================================
   QUIZ SYSTEM
===================================== */

$("startQuizBtn").addEventListener("click", () => {
  const subject = $("quizSubject").value;

  quizQuestions = questionBank[subject];
  quizIndex = 0;
  quizScore = 0;
  selectedAnswer = null;

  $("quizResult").hidden = true;
  $("quizArea").hidden = false;
  $("startQuizBtn").hidden = true;

  showQuestion();
});

function showQuestion() {
  const question = quizQuestions[quizIndex];

  $("quizProgress").textContent =
    `Question ${quizIndex + 1} of ${quizQuestions.length}`;

  $("quizQuestion").textContent = question.q;

  $("quizOptions").innerHTML = question.options.map((option, index) => `
    <button class="quiz-option" data-option="${index}">
      ${escapeHTML(option)}
    </button>
  `).join("");

  $("nextQuestionBtn").disabled = true;
  $("nextQuestionBtn").textContent =
    quizIndex === quizQuestions.length - 1 ? "Finish quiz" : "Next question →";

  selectedAnswer = null;
}

$("quizOptions").addEventListener("click", event => {
  const button = event.target.closest("[data-option]");
  if (!button || selectedAnswer !== null) return;

  selectedAnswer = Number(button.dataset.option);

  const correct = quizQuestions[quizIndex].answer;

  document.querySelectorAll(".quiz-option").forEach(option => {
    const index = Number(option.dataset.option);

    if (index === correct) option.classList.add("correct");
    if (index === selectedAnswer && index !== correct) {
      option.classList.add("wrong");
    }
  });

  if (selectedAnswer === correct) quizScore++;

  $("nextQuestionBtn").disabled = false;
});

$("nextQuestionBtn").addEventListener("click", () => {
  if (selectedAnswer === null) return;

  quizIndex++;

  if (quizIndex < quizQuestions.length) {
    showQuestion();
  } else {
    finishQuiz();
  }
});

function finishQuiz() {
  const total = quizQuestions.length;
  const percentage = Math.round((quizScore / total) * 100);

  $("quizArea").hidden = true;
  $("quizResult").hidden = false;

  $("quizResult").innerHTML = `
    <h2>Quiz completed!</h2>
    <p>You scored ${quizScore} out of ${total}.</p>
    <p>Your result: ${percentage}%</p>
    <button class="primary-btn" id="restartQuizBtn">Try another quiz</button>
  `;

  const history = readData(STORAGE.quizzes);

  history.unshift({
    score: quizScore,
    total,
    percentage,
    date: new Date().toLocaleString()
  });

  writeData(STORAGE.quizzes, history);
  updateDashboard();
  addActivity(`Completed a quiz with ${percentage}%`);

  $("restartQuizBtn").addEventListener("click", () => {
    $("quizResult").hidden = true;
    $("startQuizBtn").hidden = false;
  });
}

/* =====================================
   FLASHCARDS
===================================== */

function renderFlashcard() {
  const card = flashcards[flashcardIndex];

  $("flashcardLabel").textContent =
    flashcardFlipped ? "ANSWER" : "QUESTION";

  $("flashcardText").textContent =
    flashcardFlipped ? card.answer : card.question;

  $("flashcardCounter").textContent =
    `Card ${flashcardIndex + 1} of ${flashcards.length}`;

  $("flipCardBtn").textContent =
    flashcardFlipped ? "Show question" : "Reveal answer";
}

function flipFlashcard() {
  flashcardFlipped = !flashcardFlipped;
  renderFlashcard();
}

$("flashcard").addEventListener("click", flipFlashcard);
$("flipCardBtn").addEventListener("click", flipFlashcard);

$("nextCardBtn").addEventListener("click", () => {
  flashcardIndex = (flashcardIndex + 1) % flashcards.length;
  flashcardFlipped = false;
  renderFlashcard();
});

$("previousCardBtn").addEventListener("click", () => {
  flashcardIndex =
    (flashcardIndex - 1 + flashcards.length) % flashcards.length;

  flashcardFlipped = false;
  renderFlashcard();
});

/* =====================================
   STUDY PLANNER
===================================== */

function renderPlanner() {
  const tasks = readData(STORAGE.planner);

  if (!tasks.length) {
    $("plannerList").innerHTML =
      '<div class="empty-state">Your study tasks will appear here.</div>';
    return;
  }

  $("plannerList").innerHTML = tasks.map(task => `
    <label class="planner-item ${task.completed ? "completed" : ""}">
      <input type="checkbox"
        data-task-id="${escapeHTML(task.id)}"
        ${task.completed ? "checked" : ""}>
      <span>${escapeHTML(task.title)}</span>
      <small>${escapeHTML(task.date || "")}</small>
      <button type="button" class="delete-btn"
        data-delete-task="${escapeHTML(task.id)}">Delete</button>
    </label>
  `).join("");
}

$("plannerForm").addEventListener("submit", event => {
  event.preventDefault();

  const title = $("plannerTask").value.trim();
  if (!title) return;

  const tasks = readData(STORAGE.planner);

  tasks.unshift({
    id: crypto.randomUUID(),
    title,
    date: $("plannerDate").value,
    completed: false
  });

  writeData(STORAGE.planner, tasks);
  $("plannerForm").reset();

  renderPlanner();
  addActivity(`Added study task: ${title}`);
});

$("plannerList").addEventListener("change", event => {
  const id = event.target.dataset.taskId;
  if (!id) return;

  const tasks = readData(STORAGE.planner);

  const updated = tasks.map(task =>
    task.id === id
      ? { ...task, completed: event.target.checked }
      : task
  );

  writeData(STORAGE.planner, updated);
  renderPlanner();
});

$("plannerList").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-task]");
  if (!button) return;

  const tasks = readData(STORAGE.planner);

  writeData(
    STORAGE.planner,
    tasks.filter(task => task.id !== button.dataset.deleteTask)
  );

  renderPlanner();
});

/* =====================================
   LIBRARY
===================================== */

function renderLibrary() {
  const files = readData(STORAGE.library);

  if (!files.length) {
    $("libraryList").innerHTML =
      '<div class="empty-state">No resources added yet.</div>';
    return;
  }

  $("libraryList").innerHTML = files.map(file => `
    <div class="library-item">
      <span>▥</span>
      <strong>${escapeHTML(file.name)}</strong>
      <button class="delete-btn"
        data-delete-file="${escapeHTML(file.id)}">Remove</button>
    </div>
  `).join("");
}

$("libraryFileInput").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  const files = readData(STORAGE.library);

  files.unshift({
    id: crypto.randomUUID(),
    name: file.name,
    size: file.size
  });

  writeData(STORAGE.library, files);
  renderLibrary();
  addActivity(`Added library resource: ${file.name}`);

  event.target.value = "";

  alert("Resource name saved. File contents are not yet stored.");
});

$("libraryList").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-file]");
  if (!button) return;

  const files = readData(STORAGE.library);

  writeData(
    STORAGE.library,
    files.filter(file => file.id !== button.dataset.deleteFile)
  );

  renderLibrary();
});

/* =====================================
   AI TUTOR
===================================== */

function addMessage(role, content) {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${role === "user" ? "user-message" : "assistant-message"}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "user" ? "S" : "✧";

  const contentBox = document.createElement("div");
  contentBox.className = "message-content";

  const name = document.createElement("strong");
  name.textContent = role === "user" ? "YOU" : "STUDYGEN AI";

  const paragraph = document.createElement("p");
  paragraph.textContent = content;

  contentBox.append(name, paragraph);
  wrapper.append(avatar, contentBox);

  $("chatMessages").appendChild(wrapper);
  $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
}

async function restoreChat() {
  try {
    const history = await loadConversation();

    if (!Array.isArray(history) || !history.length) return;

    $("chatMessages").innerHTML = "";

    history.forEach(message => {
      addMessage(message.role, message.content);
    });
  } catch (error) {
    console.error("Chat restore error:", error);
  }
}

async function initializeModelList() {
  try {
    const models = getAvailableModels();

    $("modelSelect").innerHTML = "";

    if (!models.length) {
      $("modelSelect").innerHTML =
        '<option value="">No compatible small models found</option>';
      return;
    }

    models.forEach(model => {
      const option = document.createElement("option");
      option.value = model;
      option.textContent = model;
      $("modelSelect").appendChild(option);
    });
  } catch (error) {
    console.error(error);
    $("modelSelect").innerHTML =
      '<option value="">Unable to load models</option>';
  }
}

async function startLocalAI() {
  const model = $("modelSelect").value;

  if (!model) {
    alert("Please select an AI model first.");
    return;
  }

  if (!isWebGPUSupported()) {
    $("aiStatus").textContent = "WebGPU is unavailable in this browser.";
    alert("Your browser does not currently provide WebGPU. Try an updated Chrome or Edge browser with hardware acceleration enabled.");
    return;
  }

  const button = $("loadModelBtn");

  button.disabled = true;
  button.textContent = "Loading...";

  $("modelProgressContainer").hidden = false;
  $("aiStatus").textContent = "Downloading and preparing your local AI...";

  try {
    await loadLocalAI(model, progress => {
      const percent = Math.round((progress.progress || 0) * 100);

      $("modelProgressFill").style.width = `${percent}%`;
      $("modelProgressPercent").textContent = `${percent}%`;
      $("modelProgressText").textContent =
        progress.text || "Preparing AI model...";
    });

    aiReady = true;
    $("aiStatus").textContent = "Local AI is ready!";
    button.textContent = "AI Ready";

    $("modelProgressText").textContent = "Model loaded successfully";
    $("modelProgressPercent").textContent = "100%";
    $("modelProgressFill").style.width = "100%";

    addActivity("Loaded local AI model");
  } catch (error) {
    console.error(error);

    $("aiStatus").textContent = "Unable to load AI model.";
    $("modelProgressText").textContent = error.message || "Model loading failed.";

    button.disabled = false;
    button.textContent = "Try again";

    alert("AI model could not be loaded. Check the browser console and make sure your device supports WebGPU.");
  }
}

$("loadModelBtn").addEventListener("click", startLocalAI);

$("chatForm").addEventListener("submit", async event => {
  event.preventDefault();

  const message = $("chatInput").value.trim();

  if (!message) return;

  if (!aiReady) {
    alert("Please load your local AI model before sending a message.");
    return;
  }

  $("chatInput").value = "";
  addMessage("user", message);

  $("typingIndicator").hidden = false;
  $("sendMessageBtn").disabled = true;

  try {
    const response = await askLocalAI(message);

    addMessage("assistant", response);

    const chats = Number(localStorage.getItem(STORAGE.chats) || 0) + 1;
    localStorage.setItem(STORAGE.chats, String(chats));

    await saveConversation(
      Array.from($("chatMessages").querySelectorAll(".message")).map(item => ({
        role: item.classList.contains("user-message") ? "user" : "assistant",
        content: item.querySelector("p").textContent
      }))
    );

    updateDashboard();
    addActivity("Had an AI tutoring session");
  } catch (error) {
    console.error(error);
    addMessage("assistant", "I encountered a problem while generating a response. Please try again.");
  } finally {
    $("typingIndicator").hidden = true;
    $("sendMessageBtn").disabled = false;
  }
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    $("chatInput").value = button.dataset.prompt;
    $("chatInput").focus();
  });
});

$("clearChatBtn").addEventListener("click", async () => {
  if (!confirm("Clear this conversation?")) return;

  $("chatMessages").innerHTML = "";

  await clearConversation();

  addMessage(
    "assistant",
    "Hello again! What would you like to learn today?"
  );
});

/* =====================================
   MATH SOLVER
===================================== */

$("solveMathBtn").addEventListener("click", () => {
  const problem = $("mathInput").value.trim();

  if (!problem) {
    alert("Enter a mathematics problem first.");
    return;
  }

  if (!aiReady) {
    alert("Load your local AI model first to use the Math Solver.");
    return;
  }

  $("mathResult").hidden = false;
  $("mathResult").textContent = "Sending your problem to the AI Tutor...";

  navigate("chat");

  $("chatInput").value =
    `Solve this mathematics problem step by step. Explain each step clearly: ${problem}`;

  $("chatInput").focus();

  $("mathResult").textContent =
    "Your problem has been prepared in the AI Tutor. Press Send to get the solution.";
});

/* =====================================
   SETTINGS
===================================== */

$("clearDataBtn").addEventListener("click", async () => {
  const confirmed = confirm(
    "This will delete your saved notes, planner tasks, library list, quiz history and chat history. Continue?"
  );

  if (!confirmed) return;

  Object.values(STORAGE).forEach(key => localStorage.removeItem(key));

  await clearConversation();

  updateDashboard();
  renderNotes();
  renderPlanner();
  renderLibrary();
  renderActivity();
  renderProgress();

  alert("Your STUDYGEN AI data has been cleared.");
});

/* =====================================
   INITIALIZE APPLICATION
===================================== */

async function initializeApp() {
  updateConnection();
  updateDashboard();
  renderActivity();
  renderNotes();
  renderPlanner();
  renderLibrary();
  renderFlashcard();

  await restoreChat();
  await initializeModelList();

  if (!isWebGPUSupported()) {
    $("aiStatus").textContent =
      "WebGPU unavailable. Try Chrome or Edge.";
  }

  // Register the offline service worker when hosted
  // by Vite or another secure local server.
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    try {
      await navigator.serviceWorker.register("/service-worker.js");
    } catch (error) {
      console.error("Service worker registration failed:", error);
    }
  }
}

initializeApp();
