import { useEffect } from "react"
import { RouterProvider } from "react-router-dom"
import { router } from "./router"
import { Toaster } from "./components/ui/toaster"
import { usePageStore } from "./stores/page"

function App() {
  useEffect(() => {
    // 1. Mouse wheel prevention on number inputs
    const handleWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement;
      if (target && target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'number') {
        target.blur();
      }
    };
    document.addEventListener('wheel', handleWheel, { passive: true });

    // 2. Global Enter-key navigation (Enter moves to next input field)
    const handleKeyDown = (e: KeyboardEvent) => {
      // Alt + J toggles Tamil/English typing mode
      if (e.altKey && (e.key === 'j' || e.key === 'J')) {
        e.preventDefault();
        const current = usePageStore.getState().englishMode;
        usePageStore.getState().setEnglishMode(!current);
        return;
      }

      if (e.key === 'Enter') {
        const target = e.target as HTMLElement;
        if (!target) return;

        // Skip textareas, buttons, submit inputs, or elements inside open modal overlays where Enter is needed
        if (
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'BUTTON' ||
          (target as HTMLInputElement).type === 'submit' ||
          (target as HTMLInputElement).type === 'button'
        ) {
          return;
        }

        if (target.tagName === 'INPUT' || target.tagName === 'SELECT') {
          const form = target.closest('form') || target.closest('[role="dialog"]') || document.body;
          const focusables = Array.from(
            form.querySelectorAll<HTMLElement>(
              'input:not([disabled]):not([type="hidden"]):not([type="submit"]):not([type="button"]), select:not([disabled]), textarea:not([disabled])'
            )
          ).filter(el => el.offsetParent !== null && !el.hasAttribute('disabled'));

          const index = focusables.indexOf(target);
          if (index > -1 && index + 1 < focusables.length) {
            e.preventDefault();
            focusables[index + 1].focus();
          }
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    const handleResize = () => {
      if (window.visualViewport) {
        // If the visual viewport is significantly smaller than the window innerHeight,
        // it's highly likely the keyboard is open on a mobile device.
        const isKeyboardOpen = window.visualViewport.height < window.innerHeight * 0.85;
        if (isKeyboardOpen) {
          document.body.classList.add('keyboard-open');
        } else {
          document.body.classList.remove('keyboard-open');
        }
      }
    };

    // Fallback for older browsers or situations where visualViewport isn't resizing properly
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        if (!window.visualViewport) document.body.classList.add('keyboard-open');
      }
    };
    
    const handleFocusOut = () => {
      if (!window.visualViewport) document.body.classList.remove('keyboard-open');
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleResize);
      handleResize(); // Initial check
    } else {
      document.addEventListener('focusin', handleFocusIn);
      document.addEventListener('focusout', handleFocusOut);
    }

    return () => {
      document.removeEventListener('wheel', handleWheel);
      document.removeEventListener('keydown', handleKeyDown);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleResize);
      } else {
        document.removeEventListener('focusin', handleFocusIn);
        document.removeEventListener('focusout', handleFocusOut);
      }
    };
  }, []);

  return (
    <>
      <RouterProvider router={router} />
      <Toaster />
    </>
  )
}

export default App
