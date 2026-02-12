const supabaseClient = supabase.createClient(
  "https://hansidudiqywdskxzwcm.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbnNpZHVkaXF5d2Rza3h6d2NtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NDU5ODQsImV4cCI6MjA4NjQyMTk4NH0.HexpYjZYUhu2C9RjEawZUCueVd90ilFzlu2fAUA3ctc",
);

// Initialize EmailJS
emailjs.init("s_lsUAWtSPhRnodCP");

let tasks = [];
let currentUser = null;

// Auth state listener
supabaseClient.auth.onAuthStateChange((event, session) => {
  if (session) {
    currentUser = session.user;
    showDashboard();
    loadTasks();
    checkNotifications();
  } else {
    currentUser = null;
    showAuth();
  }
});

// Check if user is already logged in
supabaseClient.auth.getSession().then(({ data: { session } }) => {
  if (session) {
    currentUser = session.user;
    showDashboard();
    loadTasks();
    // Delay notification check to ensure tasks are loaded
    setTimeout(checkNotifications, 1000);
  } else {
    showAuth();
  }
});

async function addTask() {
  const text = document.getElementById("taskInput").value;
  const date = document.getElementById("taskDate").value;
  const priority = document.getElementById("priority").value;

  if (!text) return;
  if (!currentUser) {
    alert("Please log in to add tasks.");
    return;
  }

  const { error } = await supabaseClient
    .from("tasks")
    .insert([
      { text, date, priority, completed: false, user_id: currentUser.id },
    ]);

  if (error) {
    alert("Failed to add task: " + error.message);
    console.error(error);
    return;
  }

  document.getElementById("taskInput").value = "";
  document.getElementById("taskDate").value = "";

  loadTasks();
}

async function loadTasks() {
  const { data, error } = await supabaseClient
    .from("tasks")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("id", { ascending: false });

  if (error) {
    console.log(error);
    return;
  }

  tasks = data;
  displayTasks();
  updateStats();
  // Check notifications after loading tasks
  checkNotifications();
}

function displayTasks() {
  const list = document.getElementById("taskList");
  list.innerHTML = "";

  tasks.forEach((task) => {
    const li = document.createElement("li");

    li.classList.add(`priority-${task.priority}`);
    if (task.completed) li.classList.add("completed");

    li.innerHTML = `
            <div onclick="toggleComplete(${task.id}, ${task.completed})">
                <strong>${task.text}</strong><br>
                <small>${task.date || ""}</small>
            </div>
            <button onclick="deleteTask(${task.id})">❌</button>
        `;

    list.appendChild(li);
  });
}

async function toggleComplete(id, currentStatus) {
  const { error } = await supabaseClient
    .from("tasks")
    .update({ completed: !currentStatus })
    .eq("id", id);

  if (error) {
    alert("Failed to update task: " + error.message);
    console.error(error);
    return;
  }

  loadTasks();
}

async function deleteTask(id) {
  const { error } = await supabaseClient.from("tasks").delete().eq("id", id);

  if (error) {
    alert("Failed to delete task: " + error.message);
    console.error(error);
    return;
  }

  loadTasks();
}

// Authentication functions
async function login() {
  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    alert("Login failed: " + error.message);
  }
}

async function signup() {
  const email = document.getElementById("signupEmail").value;
  const password = document.getElementById("signupPassword").value;

  const { error } = await supabaseClient.auth.signUp({
    email,
    password,
  });

  if (error) {
    alert("Signup failed: " + error.message);
  } else {
    alert(
      "Signup successful! Please check your email to confirm your account.",
    );
  }
}

async function logout() {
  await supabaseClient.auth.signOut();
}

// UI functions
function showAuth() {
  document.getElementById("authContainer").style.display = "block";
  document.getElementById("dashboardContainer").style.display = "none";
}

function showDashboard() {
  document.getElementById("authContainer").style.display = "none";
  document.getElementById("dashboardContainer").style.display = "block";
}

function showSignup() {
  document.getElementById("loginForm").style.display = "none";
  document.getElementById("signupForm").style.display = "block";
}

function showLogin() {
  document.getElementById("signupForm").style.display = "none";
  document.getElementById("loginForm").style.display = "block";
}

// Stats and notifications functions
function updateStats() {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((task) => task.completed).length;
  const pendingTasks = totalTasks - completedTasks;
  const dueSoonTasks = tasks.filter((task) => {
    if (!task.date || task.completed) return false;
    const dueDate = new Date(task.date);
    const now = new Date();
    const diffTime = dueDate - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 1 && diffDays >= 0;
  }).length;

  document.getElementById("totalTasks").textContent = totalTasks;
  document.getElementById("completedTasks").textContent = completedTasks;
  document.getElementById("pendingTasks").textContent = pendingTasks;
  document.getElementById("dueSoonTasks").textContent = dueSoonTasks;
}

async function checkNotifications() {
  if (!currentUser) {
    console.log("No current user, skipping notifications");
    return;
  }

  console.log("Checking notifications for user:", currentUser.email);

  const dueSoonTasks = tasks.filter((task) => {
    if (!task.date || task.completed || task.notified) return false;
    const dueDate = new Date(task.date);
    const now = new Date();
    const diffTime = dueDate - now;
    const diffHours = diffTime / (1000 * 60 * 60);
    console.log(
      `Task: ${task.text}, Due: ${task.date}, Hours until due: ${diffHours}`,
    );
    return diffHours <= 24 && diffHours > 0;
  });

  console.log("Tasks due soon:", dueSoonTasks.length);

  for (const task of dueSoonTasks) {
    console.log("Sending notification for task:", task.text);
    try {
      const result = await emailjs.send("service_ru74x49", "template_sixnn3j", {
        user_email: currentUser.email,
        task_text: task.text,
        due_date: task.date || "No date",
        priority: task.priority,
      });
      console.log("Email sent successfully:", result);

      await supabaseClient
        .from("tasks")
        .update({ notified: true })
        .eq("id", task.id);
      console.log("Task marked as notified");
    } catch (error) {
      console.error("Failed to send notification:", error);
    }
  }
}
