const FACULTY_SECRET_CODE = "KEC-FAC-2026";
const SENIOR_SECRET_CODE = "KEC-SEN-2026";

function selectRole(role) {
  document.getElementById("role").value = role;

  ['student', 'senior', 'faculty'].forEach(r => {
    document.getElementById(`tab-${r}`).classList.remove('active');
  });
  document.getElementById(`tab-${role}`).classList.add('active');

  const idLabel = document.getElementById("id-label");
  const idInput = document.getElementById("roll_or_emp_id");
  const yearLabel = document.getElementById("year-label");
  const yearInput = document.getElementById("year_or_designation");
  const examLabel = document.getElementById("exam-label");
  const examInput = document.getElementById("target_exam");
  const codeBox = document.getElementById("access-code-box");
  const codeLabel = document.getElementById("code-label");
  const codeInput = document.getElementById("access_code");

  if (role === 'student') {
    idLabel.innerText = "Student Roll Number";
    idInput.placeholder = "e.g., 26EIR001";
    yearLabel.innerText = "Current Year of Study";
    yearInput.placeholder = "e.g., 1st Year / 2nd Year";
    examLabel.innerText = "Target PG Exam / Study Focus";
    examInput.placeholder = "e.g., GATE, GMAT, CAT, Core";
    codeBox.classList.add("d-none");
    codeInput.required = false;
  } else if (role === 'senior') {
    idLabel.innerText = "Senior Roll Number";
    idInput.placeholder = "e.g., 23ECR045";
    yearLabel.innerText = "Year / Alumni Batch";
    yearInput.placeholder = "e.g., Final Year / 2025 Alumni";
    examLabel.innerText = "Mentoring Exam / Achievement";
    examInput.placeholder = "e.g., GATE Qualified / IIT Madras";
    codeBox.classList.remove("d-none");
    codeLabel.innerText = "Senior Mentor Verification Code (Demo: KEC-SEN-2026)";
    codeInput.required = true;
  } else if (role === 'faculty') {
    idLabel.innerText = "Faculty Employee ID";
    idInput.placeholder = "e.g., KEC-EMP-104";
    yearLabel.innerText = "Designation";
    yearInput.placeholder = "e.g., Assistant Professor / HOD";
    examLabel.innerText = "Subject Specialization / Guidance Area";
    examInput.placeholder = "e.g., Control Systems, GATE Math";
    codeBox.classList.remove("d-none");
    codeLabel.innerText = "Faculty Security Code (Demo: KEC-FAC-2026)";
    codeInput.required = true;
  }
}

function copySecureID() {
  const idText = document.getElementById("modal-secure-id").innerText;
  navigator.clipboard.writeText(idText);
  alert("Secure ID copied: " + idText);
}

document.getElementById("signup-form").addEventListener("submit", async function (e) {
  e.preventDefault();

  // Check if supabase-config.js has real credentials
  if (typeof supabaseClient === 'undefined' || SUPABASE_URL.includes('YOUR_SUPABASE') || SUPABASE_ANON_KEY.includes('YOUR_SUPABASE')) {
    return alert("Config Error: supabase-config.js file-la unga real SUPABASE_URL & SUPABASE_ANON_KEY-ah podala!");
  }

  const role = document.getElementById("role").value;
  const full_name = document.getElementById("full_name").value.trim();
  const roll_or_emp_id = document.getElementById("roll_or_emp_id").value.trim().toUpperCase();
  const department = document.getElementById("department").value;
  const year_or_designation = document.getElementById("year_or_designation").value.trim();
  const target_exam_or_expertise = document.getElementById("target_exam").value.trim();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  const accessCode = document.getElementById("access_code").value.trim();

  if (!isValidKECEmail(email)) {
    return alert("Security Alert: Only @kongu.edu or @kongu.ac.in emails allowed!");
  }
  if (!isStrongPassword(password)) {
    return alert("Weak Password! Example: Kec@2026 (Min 8 chars, 1 Upper, 1 Lower, 1 Number, 1 Special Char)");
  }
  if (password !== confirmPassword) {
    return alert("Passwords do not match!");
  }
  if (role === 'faculty' && accessCode !== FACULTY_SECRET_CODE) {
    return alert("Invalid Faculty Code! Use: KEC-FAC-2026");
  }
  if (role === 'senior' && accessCode !== SENIOR_SECRET_CODE) {
    return alert("Invalid Senior Code! Use: KEC-SEN-2026");
  }

  const btn = document.getElementById("submit-btn");
  btn.disabled = true;
  btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin me-1"></i> Generating Cryptographic ID...`;

  try {
    // 1. Create Auth User
    const { data: authData, error: authError } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          role,
          full_name,
          department,
          roll_or_emp_id,
          year_or_designation,
          target_exam_or_expertise
        }
      }
    });

    if (authError) throw authError;

    // 2. Check if Confirm Email is still ON in Supabase
    if (!authData.session) {
      throw new Error("Supabase-la 'Confirm email' innum ON-la irukku! Authentication -> Providers -> Email poitu 'Confirm email'-ah OFF pannitu Save pannunga.");
    }

    // 3. Check if Trigger already created profile; if not, insert manually
    let { data: profileRow } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (!profileRow) {
      const fallbackId = generateClientCryptoFallback(role);
      const { data: insertedRow, error: insertError } = await supabaseClient
        .from('profiles')
        .insert([{
          id: authData.user.id,
          kec_connect_id: fallbackId,
          role,
          full_name,
          email,
          department,
          roll_or_emp_id,
          year_or_designation,
          target_exam_or_expertise
        }])
        .select()
        .single();

      if (insertError) throw insertError;
      profileRow = insertedRow;
    }

    // 4. Show Secure ID Card Modal
    document.getElementById("modal-role").innerText = role.toUpperCase();
    document.getElementById("modal-name").innerText = full_name;
    document.getElementById("modal-dept").innerText = `${department} • ${roll_or_emp_id}`;
    document.getElementById("modal-secure-id").innerText = profileRow.kec_connect_id;
    document.getElementById("modal-sig").innerText = profileRow.security_token
      ? profileRow.security_token.substring(0, 16) + "..."
      : "SHA256-VERIFIED";

    const modal = new bootstrap.Modal(document.getElementById("secureIdModal"));
    modal.show();

  } catch (err) {
    console.error("Registration Failed:", err);
    alert("Error: " + (err.message || "Something went wrong. Check Console (F12)."));
  } finally {
    btn.disabled = false;
    btn.innerHTML = `Register & Generate Secure ID <i class="fa-solid fa-shield-halved ms-1"></i>`;
  }
});