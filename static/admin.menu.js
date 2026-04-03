let currentPage = "Dashboard";
let oldCurrentPage = "Dashboard";
let content = document.querySelector(".content");  // translated querySelector translated translated translated

// translated translated translated translated translated
document.getElementById("Dashboard").style.backgroundColor = "rgb(58, 75, 92)";
updateUsersCount();

async function updateUsersCount() {
    try {
        console.log('translated translated translated...');

        // translated translated translated translated translated translated translated
        const usersResponse = await fetch(`${window.api}/admin/dashboard/userscount`);
        const usersData = await usersResponse.json();
        const usersCount = usersData.users_count;
        console.log('translated translated:', usersCount);

        const usersCountElement = document.getElementById('usersCount');
        if (usersCountElement) {
            usersCountElement.textContent = usersCount;
        } else {
            console.error('translated translated ID "usersCount" translated translated.');
        }

        // translated translated translated translated translated translated
        const newUsersResponse = await fetch(`${window.api}/admin/dashboard/newsignups`);
        const newUsersData = await newUsersResponse.json();
        const newUsersCount = newUsersData.new_users;
        console.log('translated translated translated:', newUsersCount);

        const newUsersCountElement = document.getElementById('newUsersCount');
        if (newUsersCountElement) {
            newUsersCountElement.textContent = newUsersCount;
        } else {
            console.error('translated translated ID "newUsersCount" translated translated.');
        }

        // translated translated translated translated translated translated
        const activeUsersResponse = await fetch(`${window.api}/admin/dashboard/activeusers`);
        console.log('activeUsersResponse translated:', activeUsersResponse.status);
        const activeUsersData = await activeUsersResponse.json();
        console.log('activeUsersData:', activeUsersData);
        const activeUsersCount = activeUsersData.active_users;
        console.log('translated translated translated:', activeUsersCount);

        const activeUsersCountElement = document.getElementById('activeUsersCount');
        if (activeUsersCountElement) {
            activeUsersCountElement.textContent = activeUsersCount;
        } else {
            console.error('translated translated ID "activeUsersCount" translated translated.');
        }

        // translated translated translated translated translated
        const pagesCountResponse = await fetch(`${window.api}/admin/dashboard/pagescount`);
        const pagesCountsData = await pagesCountResponse.json();  // translated translated'translated translated
        const pagesCount = pagesCountsData.pages_count;
        console.log('translated translated:', pagesCount);

        const pagesCountElement = document.getElementById('pagesCount');
        if (pagesCountElement) {
            pagesCountElement.textContent = pagesCount;
        } else {
            console.error('translated translated ID "pagesCount" translated translated.');
        }
        fetchAndRenderActivities();
        // translated translated translated translated translated translated
        console.log('translated translated translated...');
        animateCounters();

        console.log('translated translated translated translated!');
    } catch (error) {
        console.error('translated translated translated translated:', error);
    }
}

function animateCounters() {
  const counters = document.querySelectorAll('.text-container h2, .timeText');
  
  counters.forEach(counter => {
    const target = +counter.innerText.replace(/,/g, '');
    let startTimestamp = null;
    counter.innerText = '0';

    // translated translated translated translated translated translated translated translated
    const duration = Math.min(2000 + target / 10, 5000); // translated translated translated translated translated translated

    // translated easing translated translated translated translated translated
    const easeOutCubic = (t) => {
      return 1 - Math.pow(1 - t, 3); // translated translated translated translated translated
    };

    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      let progress = Math.min(elapsed / duration, 1);
      progress = easeOutCubic(progress); // translated translated translated

      const value = Math.floor(progress * target);
      counter.innerText = value.toLocaleString('en-US');

      if (elapsed < duration) {
        window.requestAnimationFrame(step);
      } else {
        counter.innerText = target.toLocaleString('en-US'); // translated translated
      }
    };

    window.requestAnimationFrame(step);
  });
}

async function fetchAndRenderActivities() {
    try {
        const response = await fetch(`${window.api}/admin/dashboard/activities`);
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        const data = await response.json();
        const messages = data.messages;

        const container = document.getElementById("activityContainer");
        container.innerHTML = ""; // translated translated

        messages.forEach((entry, index) => {
            const msg = entry.message;

            const activityDiv = document.createElement("div");
            if (index == 0) {
              activityDiv.className = "activity top-border";
            } else {
              activityDiv.className = "activity";
            }

            // translated translated translated translated
            const messageP = document.createElement("p");
            messageP.textContent = msg.data;

            const timeDiv = document.createElement("div");
            timeDiv.className = "time";

            const timeWrapperP = document.createElement("p");

            // translated translated, translated translated translated translated, translated translated translated
            const timeTextWrapper = document.createElement("span");

            const timeParts = msg.time.split(' '); // translated translated, translated: "5 hours ago"
            const timeTextP = document.createElement("span");
            timeTextP.className = "timeText";
            timeTextP.textContent = timeParts[0]; // translated translated, translated "5"
            timeTextWrapper.appendChild(timeTextP); // translated translated translated translated

            // translated translated translated (translated "hours ago")
            const timeAgo = document.createTextNode(` ${timeParts.slice(1).join(' ')}  `);
            timeTextWrapper.appendChild(timeAgo); // translated translated translated translated translated translated translated

            timeWrapperP.appendChild(timeTextWrapper);

            activityDiv.appendChild(messageP);
            activityDiv.appendChild(timeDiv);
            activityDiv.appendChild(timeWrapperP);

            container.appendChild(activityDiv);
        });

    } catch (error) {
        console.error("Error fetching activity logs:", error);
    }
}

