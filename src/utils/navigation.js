export function initNavigation() {
  window.mainViewForwardStack = [];

  const navLinks = document.querySelectorAll('.nav-links li');
  const views = document.querySelectorAll('.view');

  let viewStack = [];
  let forwardStack = [];
  let isForwardReplay = false;
  const closeHooks = new Map();

  function closeAllSubs() {
    while (viewStack.length > 0) {
      const top = viewStack.pop();
      const hook = closeHooks.get(top);
      if (typeof hook === 'function') hook();
    }
    document.querySelectorAll('.sub-view').forEach(sv => sv.classList.remove('active-sub'));
    viewStack = [];
    forwardStack = [];
    window.mainViewForwardStack = [];
  }

  window.onMainSubViewOpened = () => {
    forwardStack = [];
    if (!isForwardReplay) {
      window.mainViewForwardStack = [];
    }
  };

  function openSub(el) {
    if (!el) return;
    if (!viewStack.includes(el)) {
      viewStack.push(el);
      forwardStack = [];
      window.mainViewForwardStack = [];
    }
    el.classList.add('active-sub');
  }

  function closeSub(el) {
    if (!el) return;
    el.classList.remove('active-sub');
    if (viewStack[viewStack.length - 1] === el) {
      forwardStack.push(viewStack.pop());
    }

    const hook = closeHooks.get(el);
    if (typeof hook === 'function') {
      hook();
    }
  }

  function registerCloseHook(el, fn) {
    if (el && typeof fn === 'function') {
      closeHooks.set(el, fn);
    }
  }

  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      views.forEach(view => view.classList.remove('active'));
      closeAllSubs();

      const targetId = link.getAttribute('data-target');
      const targetEl = document.getElementById(targetId);
      if (targetEl) targetEl.classList.add('active');
    });
  });

  const aboutBtn = document.getElementById('about-btn');
  if (aboutBtn) {
    aboutBtn.addEventListener('click', () => {
      navLinks.forEach(l => l.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      closeAllSubs();
      const aboutView = document.getElementById('about');
      if (aboutView) aboutView.classList.add('active');
    });
  }

  function handleNavigateBack() {
    if (viewStack.length > 0) {
      const topView = viewStack[viewStack.length - 1];
      closeSub(topView);
    } else {
      const svTweaks = document.getElementById('subview-tweaks');
      const svShutdown = document.getElementById('subview-shutdown');
      const svDesktop = document.getElementById('subview-desktop-layouts');
      if (svTweaks && svTweaks.classList.contains('active')) {
        const btn = document.getElementById('btn-back-tweaks');
        if (btn) btn.click();
      } else if (svShutdown && svShutdown.classList.contains('active')) {
        const btn = document.getElementById('btn-back-shutdown');
        if (btn) btn.click();
      } else if (svDesktop && svDesktop.classList.contains('active')) {
        const btn = document.getElementById('btn-back-desktop-layout');
        if (btn) btn.click();
      }
    }
  }

  function handleNavigateForward() {
    if (forwardStack.length > 0) {
      const nextView = forwardStack.pop();
      viewStack.push(nextView);
      nextView.classList.add('active-sub');
    } else if (viewStack.length === 0 && window.mainViewForwardStack && window.mainViewForwardStack.length > 0) {
      const svTweaks = document.getElementById('subview-tweaks');
      const svShutdown = document.getElementById('subview-shutdown');
      const svDesktop = document.getElementById('subview-desktop-layouts');
      const inMainSubView = (svTweaks && svTweaks.classList.contains('active')) ||
                            (svShutdown && svShutdown.classList.contains('active')) ||
                            (svDesktop && svDesktop.classList.contains('active'));
      if (inMainSubView) return;
      const btn = window.mainViewForwardStack.pop();
      if (btn) {
        isForwardReplay = true;
        try {
          btn.click();
        } finally {
          isForwardReplay = false;
        }
      }
    }
  }

  window.addEventListener('mouseup', (e) => {
    if (e.button === 3) {
      handleNavigateBack();
    } else if (e.button === 4) {
      handleNavigateForward();
    }
  });

  window.addEventListener('app-command', (e) => {
    if (e.cmd === 'browser-backward') {
      handleNavigateBack();
    } else if (e.cmd === 'browser-forward') {
      handleNavigateForward();
    }
  });

  return { openSub, closeSub, registerCloseHook };
}
