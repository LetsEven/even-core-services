import { useCallback } from "react";

// Portado de Tap Order & Pay. Sin #cart-icon en pantalla (carrito vacío) solo agrega.
export const useFlyToCart = (speed = 250, curveDelay = 150) => {
  const flyToCart = useCallback(
    (buttonElement: HTMLElement, onComplete?: () => void) => {
      const cart = document.querySelector("#cart-icon");
      if (!cart) {
        onComplete?.();
        return;
      }

      const btnRect = buttonElement.getBoundingClientRect();
      const cartRect = cart.getBoundingClientRect();
      const circle = document.createElement("div");
      circle.classList.add("flying-to-cart");
      Object.assign(circle.style, {
        position: "fixed",
        top: `${btnRect.top + btnRect.height / 2 - 15}px`,
        left: `${btnRect.left + btnRect.width / 2 - 15}px`,
        width: "15px",
        height: "15px",
        backgroundColor: "var(--color-even-grass)",
        borderRadius: "50%",
        opacity: "1",
        zIndex: "9999",
        pointerEvents: "none",
        transition: `width ${speed / 1000}s ease, height ${speed / 1000}s ease, top ${
          (speed + curveDelay) / 1000
        }s ease, left ${speed / 1000}s ease, transform ${speed / 1000}s ease ${
          (speed - 10) / 1000
        }s, opacity ${(speed * 1.6) / 1000}s ease`,
      });
      document.body.appendChild(circle);

      requestAnimationFrame(() => {
        circle.style.top = `${cartRect.top + cartRect.height / 2}px`;
        circle.style.left = `${cartRect.left + cartRect.width / 2}px`;
        circle.style.width = "10px";
        circle.style.height = "10px";
        circle.style.transform = "scale(0)";
      });

      setTimeout(() => {
        circle.remove();
        onComplete?.();
        setTimeout(() => {
          const badge = document.querySelector("#cart-badge");
          if (badge) {
            badge.classList.remove("cart-badge-animate");
            void badge.getBoundingClientRect();
            badge.classList.add("cart-badge-animate");
          }
        }, 10);
      }, speed * 1.5);
    },
    [speed, curveDelay],
  );

  return { flyToCart };
};
