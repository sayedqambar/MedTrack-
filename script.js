document.getElementById("medicineForm").addEventListener("submit", function(e) {
  e.preventDefault();

  let dosage = parseFloat(document.getElementById("dosage").value);
  let min = parseFloat(document.getElementById("min").value);
  let max = parseFloat(document.getElementById("max").value);

  if (dosage < min || dosage > max) {
    alert("⚠️ Warning: Dosage is outside the safe range!");
  } else {
    alert("✅ Medicine added successfully!");
  }
});
