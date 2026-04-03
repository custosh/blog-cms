function saveElementWithStyles(element) {
  const computed = getComputedStyle(element);
  return {
    tag: element.tagName.toLowerCase(),
    id: element.id || null,
    classes: Array.from(element.classList),
    text: element.childNodes.length === 1 && element.childNodes[0].nodeType === Node.TEXT_NODE
          ? element.textContent
          : null,
    children: Array.from(element.children).map(saveElementWithStyles),
    styles: (() => {
      const styleProps = [
        'color', 'background-color', 'font-size', 'font-family', 'font-weight',
        'display', 'position', 'top', 'left', 'right', 'bottom',
        'width', 'height', 'margin', 'padding',
        'border', 'border-radius', 'opacity', 'z-index',
        'box-shadow', 'text-align', 'line-height',
        'overflow', 'cursor', 'transition', 'backdrop-filter'
      ];
      let styles = '';
      styleProps.forEach(prop => {
        styles += `${prop}:${computed.getPropertyValue(prop)};`;
      });
      return styles;
    })()
  };
}

function createElementFromData(data) {
  const el = document.createElement(data.tag);
  if (data.id) el.id = data.id;
  if (data.classes.length) el.classList.add(...data.classes);
  if (data.text) el.textContent = data.text;
  el.style.cssText = '';
  return {el, childrenData: data.children};
}

function appendElementsSequentially(parent, data, delay = 50) {
  return new Promise(async (resolve) => {
    for (let i = 0; i < data.length; i++) {
      const {el, childrenData} = createElementFromData(data[i]);
      parent.appendChild(el);
      await new Promise(r => setTimeout(r, delay));
      if (childrenData.length > 0) {
        await appendElementsSequentially(el, childrenData, delay);
      }
    }
    resolve();
  });
}

async function applyStylesSequentially(element, data, delay = 50) {
  element.style.cssText = data.styles;
  await new Promise(r => setTimeout(r, delay));
  for (let i = 0; i < data.children.length; i++) {
    await applyStylesSequentially(element.children[i], data.children[i], delay);
  }
}

async function animateLoadingAnimation() {
  const container = document.getElementById('pageContainer');
  const loadingElement = document.querySelector('.loading');

  const savedData = saveElementWithStyles(container);
  container.innerHTML = '';

  await appendElementsSequentially(container, savedData.children, 100);

  for (let i = 0; i < container.children.length; i++) {
    await applyStylesSequentially(container.children[i], savedData.children[i], 50);
  }

  // translated translated translated translated .loading
  if (loadingElement) {
    loadingElement.style.transition = 'opacity 0.5s ease';
    loadingElement.style.opacity = '0';
    setTimeout(() => {
      loadingElement.style.display = 'none';
    }, 500);
  }
}

animateLoadingAnimation();


