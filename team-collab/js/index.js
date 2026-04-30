document.addEventListener("DOMContentLoaded", function () {
  var loginButton = document.getElementById("btn-login");
  if (loginButton) {
    loginButton.addEventListener("click", function () {
      window.location.href = "login.html";
    });
  }
  var howBtn = document.getElementById('btn-see-how');
  var howSection = document.getElementById('how-it-works');
  if (howBtn && howSection) {
    howBtn.addEventListener('click', function (e) {
      e.preventDefault();
      howSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  var sections = document.querySelectorAll('section');
  sections.forEach(function (section) { section.classList.add('section-animate'); });
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) entry.target.classList.add('visible');
    });
  }, { threshold: 0.2 });
  sections.forEach(function (section) { observer.observe(section); });
});
