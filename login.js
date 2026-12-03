document.getElementById("login-form").addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = document.getElementById("email").value.trim().toLowerCase();
  const password = document.getElementById("password").value;

  if (!isValidKECEmail(email)) {
    return alert("Security Alert: Only @kongu.edu or @kongu.ac.in emails allowed.");
  }

  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

  if (error) {
    alert("Login Failed: " + error.message);
  } else {
    window.location.href = "home.html";
  }
});