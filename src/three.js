let THREE;

try {
  THREE = await import('https://esm.sh/three@0.170.0');
} catch (esmError) {
  try {
    THREE = await import('./three.module.js');
    console.warn('Three.js loaded from the local copy after esm.sh was unavailable.', esmError);
  } catch (localError) {
    try {
      THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
      console.warn('Three.js loaded from jsDelivr after the primary and local copies failed.', { esmError, localError });
    } catch (jsDelivrError) {
      const message = 'Three.js could not load. Check your internet connection and refresh.';
      const loadingScreen = document.querySelector('#loading-screen');
      if (loadingScreen) {
        loadingScreen.querySelector('strong').textContent = 'The valley could not load';
        loadingScreen.querySelector('span').textContent = message;
      }
      console.error(message, { esmError, localError, jsDelivrError });
      throw new Error(message, { cause: jsDelivrError });
    }
  }
}

export default THREE;
