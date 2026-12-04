import { ref } from 'vue';

const isMobile = ref(
  typeof window !== 'undefined' ? window.innerWidth < 768 : false
);

let initialized = false;

export function useIsMobile() {
  if (!initialized && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    initialized = true;
    const mq = window.matchMedia('(max-width: 767px)');
    isMobile.value = mq.matches;
    mq.addEventListener('change', (e) => {
      isMobile.value = e.matches;
    });
  }
  return isMobile;
}
