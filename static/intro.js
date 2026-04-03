(function () {
  const html = `
  <div class="logoBackground">
    <div class="center-box">
      <p class="logo typewriter-anim">b</p>
      <svg class="logo sitelogo" viewBox="400 350 300 300" xmlns="http://www.w3.org/2000/svg">
        <g id="layer1" style="display:inline">
          <path fill="#000000" opacity="1" stroke="none"
            d="m 504.06802,501.427 c -0.99205,-3.39609 0.76853,-5.43579 2.54868,-7.46319 9.09625,-10.3595 18.17343,-20.73594 27.30159,-31.06729 4.8974,-5.54297 10.6232,-5.6424 15.61575,-0.0509 2.53362,2.83759 4.79393,5.98825 6.75093,9.25324 2.18384,3.64343 1.24286,6.83893 -2.09329,9.62231 -6.87862,5.73917 -13.58902,11.67996 -20.55023,17.6947 2.31993,3.60248 5.54004,5.64099 8.41377,8.01789 4.35384,3.60101 8.73491,7.16955 13.13079,10.71923 3.54428,2.862 4.09588,6.28229 1.91033,10.16633 -2.54321,4.51971 -5.51651,8.78015 -9.51945,12.09265 -3.07305,2.5429 -6.62337,4.34668 -10.06685,0.41784 -10.74013,-12.25384 -21.43127,-24.55059 -32.11391,-36.85467 -0.53053,-0.61102 -0.80119,-1.44763 -1.32811,-2.54816 z"
            id="path9" />
          <path fill="#000000" opacity="1" stroke="none"
            d="m 470.75278,616.49036 c -25.71923,-9.23902 -46.03862,-24.53064 -59.45095,-48.2652 -7.61065,-13.4679 -11.27724,-28.09296 -11.5666,-43.44043 -0.33607,-17.82507 -0.59074,-35.68088 0.0681,-53.48825 0.80671,-21.80271 8.53259,-41.16144 22.97496,-57.7424 9.29379,-10.67005 20.05801,-19.42347 32.47995,-26.19379 14.22328,-7.75211 29.7112,-10.60242 45.59485,-11.17145 17.95271,-0.64316 35.96031,-0.81277 53.61606,3.50394 18.60946,4.5498 33.51883,15.05105 46.24514,29.00705 1.37024,1.50256 2.00086,3.05777 0.47745,4.86481 -5.4382,6.4505 -9.89062,13.77148 -17.79034,17.91787 -4.00675,2.10312 -6.80384,2.10236 -10.15314,-1.21374 -8.88571,-8.79767 -18.8121,-16.13227 -31.72479,-17.58704 -18.74222,-2.1116 -37.62682,-2.84552 -56.17037,0.85395 -25.90083,5.1672 -49.18307,29.79656 -50.33029,57.42746 -0.6918,16.66186 -0.65736,33.29601 -0.59147,49.93487 0.13967,35.2644 23.16479,57.79333 52.19029,64.11237 14.23991,3.10009 28.8407,1.90814 43.27536,1.24359 7.73492,-0.35608 15.57547,-1.01953 22.85472,-4.34693 7.97412,-3.64502 15.26016,-8.23193 20.85718,-15.08325 3.00845,-3.68268 6.2586,-3.85736 10.10904,-1.6015 7.26776,4.25787 12.16253,10.80737 16.76165,17.55969 1.94712,2.85871 0.84226,5.74896 -1.47918,8.13178 -15.46976,15.8786 -33.82938,26.60498 -56.02256,29.13666 -20.20117,2.30444 -40.53471,2.52215 -60.73367,-0.7052 -3.7534,-0.5998 -7.40987,-1.80646 -11.49142,-2.85486 z"
            id="path1" />
        </g>
      </svg>
      <p class="logo typewriter">Project</p>
    </div>
  </div>
  `;

  const fontCss = `
  @font-face {
  font-family: 'Untitled1';
  src: url('data:font/woff2;charset=utf-8;base64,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') format('woff2'),
      url('data:font/woff;charset=utf-8;base64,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') format('woff'),
      url('subset-Untitled1.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: swap;
  font-weight: bold;
  font-size: 6em;
  }
  `;

  const css = `
  @font-face {
  font-family: 'Untitled1';
  src: url('data:font/woff2;charset=utf-8;base64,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') format('woff2'),
      url('data:font/woff;charset=utf-8;base64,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') format('woff'),
      url('subset-Untitled1.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: swap;
  font-weight: bold;
  font-size: 6em;
  }

  .logo {
      font-family: 'Untitled1', sans-serif; /* fallback translated translated translated */
      font-style: normal;
      font-weight: normal;
      font-size: 5em;
      letter-spacing: -0.35em;
      word-spacing: 10px; /* translated translated/translated translated */
  }

  .logo, .typewriter {
    color: black !important;
  }

  .center-box {
    position: relative;
    opacity: 0;
    display: flex;
    align-items: center;
    animation: fadeIn 0.5s ease-out forwards, slideIn 1s ease-out 1s forwards;
  }

  .logo {
    font-size: 4rem;
    font-weight: bold;
  }

  .typewriter {
    position: absolute;
    margin-left: 4vw;
    overflow: hidden;
    white-space: nowrap;
    border-right: none;
    width: 0;
    opacity: 1;
    animation:
      fadeInTypewriter 0.1s ease-out 1s forwards,       /* translated'translated translated b */
      typingManual8 1s steps(1, end) 2s forwards,     /* typing translated fade */
      blink 0.75s step-end 4.2s;               /* translated — translated translated */
  }

  .typewriter-anim {
    animation:
      rotate 1s ease-out 3.0s forwards;
  }

  .sitelogo {
    position: absolute;
    white-space: nowrap;
    margin-left: 1vw;
    font-size: 6em;
    opacity: 0; /* translated translated */
    transform: scale(4.5);
    transform-origin: center;
    animation: fadeIn 0.5s ease-out 4.0s forwards; /* fadeIn translated 5translated */
  }

  .logoBackground {
    background: radial-gradient(circle at center, #e0e0e0, #c0c0c0);
    position: fixed;
    top: 0;
    left: 0;
    z-index: 9999;
    pointer-events: none;
    height: 100vh;
    width: 100vw;
    display: flex;
    justify-content: center;
    align-items: center;
    background-color: #08f8f8;
    animation: Hide 0.5s ease-out 5s forwards;
  }

  .bottomNote {
    cursor: default;
    transition: opacity 0.3s ease;
  }

  .bottomNote:hover {
    opacity: 0;
  }

  /* translated translated translated translated */
  @keyframes fadeIn {
    0% {
      opacity: 0;
    }
    100% {
      opacity: 1;
    }
  }

  @keyframes Hide {
    0% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  } 

  /* translated translated translated */
  @keyframes slideIn {
    0% {
      transform: translateX(0);
      opacity: 1;
    }
    100% {
      transform: translateX(-12.5vw);
      opacity: 1;
    }
  }

  @keyframes typingManual8 {
    0%      { width: 0ch; border-right: 2px solid black;}
    12.5%   { width: 1.55ch; }
    25%     { width: 2.7ch; }
    37.5%   { width: 3.8ch; }
    50%     { width: 4.9ch; }
    62.5%   { width: 6.3ch; }
    75%     { width: 7.3ch; }
    87.5%   { width: 8.6ch; border-right: none; }
    100%    { width: 8.6ch; border-right: none; }
  }

  /* translated translated */
  @keyframes blink {
    0%, 100% { border-color: transparent; }
    50% { border-color: black; }
  }

  @keyframes rotate {
    0%   { transform: rotate(0deg) scale(1) translateX(0px) translateY(0px); }
    100% { transform: rotate(180deg) scale(0.9) translateX(-0.2em) translateY(-0.2em); }
  }
  `;

  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.insertBefore(container, document.body.firstChild);

  const bottomNote = document.createElement("div");
  bottomNote.innerHTML = "<span class='logo first-part' style='font-size: 1rem;'>C</span> <span class='logo second-part' style='font-size: 0.9rem; transform: scaleX(0.9);'>ustosh</span> © | 2025";
  bottomNote.style.position = "fixed";
  bottomNote.style.bottom = "10px";
  bottomNote.style.left = "50%";
  bottomNote.style.transform = "translateX(-50%)";
  bottomNote.style.color = "#000";
  bottomNote.style.padding = "6px 12px";
  bottomNote.style.fontFamily = "sans-serif";
  bottomNote.style.fontWeight = "bold";
  bottomNote.style.fontSize = "14px";
  bottomNote.style.zIndex = "9999";
  bottomNote.classList.add("bottomNote");

  document.body.appendChild(bottomNote);

  function hideNote() {
    bottomNote.classList.add("hide");
  }

  function showNote() {
    bottomNote.style.display = "block";
    requestAnimationFrame(() => {
      bottomNote.classList.remove("hide");
    });
  }

  function getReadableLightColor() {
    let r, g, b, brightness;
    do {
      r = Math.floor(Math.random() * 256);
      g = Math.floor(Math.random() * 256);
      b = Math.floor(Math.random() * 256);
      brightness = 0.299 * r + 0.587 * g + 0.114 * b;
    } while (brightness < 160);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function setGradientBackground() {
    const color1 = getReadableLightColor();
    const color2 = getReadableLightColor();
    const angle = Math.floor(Math.random() * 360);
    const gradient = `linear-gradient(${angle}deg, ${color1}, ${color2})`;
    console.log(gradient);
    const bg = document.querySelector('.logoBackground');
    if (bg) bg.style.background = gradient;
  }

  setGradientBackground();
  showNote();

  bottomNote.addEventListener("transitionend", () => {
    if (getComputedStyle(bottomNote).opacity === "0") {
      bottomNote.style.display = "none";
    }
  });

  setTimeout(() => {
    container.remove();
    style.remove();
    const style = document.createElement('style');
    style.textContent = fontCss;

    document.head.appendChild(style);
    bottomNote.remove();
  }, 5500); // match animation duration

})();


