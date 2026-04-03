loadPosts("all");

let current = "all";

function changeView(name) {
  const sections = {
    news: document.querySelectorAll('.news'),
    projects: document.querySelectorAll('.projects'),
    articles: document.querySelectorAll('.articles'),
    experiments: document.querySelectorAll('.experiments')
  };

  const buttons = {
    news: document.getElementById('newsButton'),
    projects: document.getElementById('projectsButton'),
    articles: document.getElementById('articlesButton'),
    experiments: document.getElementById('experimentsButton')
  };

  const nothing = document.querySelectorAll('.nothing');

  // translated translated translated translated translated, translated translated "all"
  if (name === current) {
    for (let key in sections) {
      sections[key].forEach(el => el.style.display = 'flex');
    }
    nothing.forEach(el => el.style.display = 'none');
    current = "all";
  } else {
    // translated translated translated
    for (let key in sections) {
      if (key === name) {
        if (sections[key].length > 0) {
          sections[key].forEach(el => el.style.display = 'flex');
          nothing.forEach(el => el.style.display = 'none');
        } else {
          nothing.forEach(el => el.style.display = 'flex');
        }
      } else {
        sections[key].forEach(el => el.style.display = 'none');
      }
    }
    current = name;
  }

  // translated translated
  for (let key in buttons) {
    if (key === current) {
      buttons[key].style.backgroundColor = "#14ffb3";
      buttons[key].style.color = "#000";
    } else {
      buttons[key].style.backgroundColor = "#0a0c10";
      buttons[key].style.color = "#14ffb3";
    }
  }
}

