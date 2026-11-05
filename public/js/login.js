const loginForm = document.getElementById("loginForm");

const loginButton = document.getElementById("loginButton");
const buttonText = document.getElementById("buttonText");
const buttonLoader = document.getElementById("buttonLoader");
const errorMessage = document.getElementById("errorMessage");

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = "block";
}

function setLoading(loading) {
    loginButton.disabled = loading;

    buttonText.textContent = loading ? "Signing in..." : "Sign In";

    buttonLoader.classList.toggle("hidden", !loading);
}

// Check whether an administrator is already authenticated.
async function checkExistingSession() {
    try {
        const response = await fetch("/api/auth/me", {
            method: "GET",
            credentials: "same-origin"
        });

        if (response.ok) {
            window.location.replace("/dashboard");
        }
    } catch (error) {
        console.error("Session check failed:", error);
    }
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    errorMessage.style.display = "none";

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    if (!username || !password) {
        showError("Please enter your username and password.");
        return;
    }

    setLoading(true);

    try {
        const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                username,
                password
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Login failed.");
        }

        // The browser stores the session cookie automatically.
        window.location.replace("/dashboard");

    } catch (error) {
        showError(error.message || "Unable to connect to the server.");
        setLoading(false);
    }
});

// Redirect an already logged-in administrator.
checkExistingSession();