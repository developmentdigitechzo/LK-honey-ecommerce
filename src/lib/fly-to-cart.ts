/**
 * Luxury Fly-to-Bag / Fly-to-Cart Animation
 * Matching the exact signature parabolic arc glide, sparkle trails,
 * impact shockwave, and floating +1 badge.
 */
export function flyToCart(
  sourceOrigin?: HTMLElement | React.MouseEvent | MouseEvent | TouchEvent | null,
  imgSrc?: string,
  onComplete?: () => void
) {
  if (typeof window === "undefined") return;
  // Reduced motion: no flight. The toast, button state and cart badge already confirm the add.
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    onComplete?.();
    return;
  }

  const targetCartBtn =
    document.getElementById("header-cart-btn") ||
    document.querySelector(".cart-trigger-btn") ||
    document.getElementById("shopCartTriggerBtn");

  let endX = window.innerWidth - 60;
  let endY = 40;

  if (targetCartBtn) {
    const cRect = targetCartBtn.getBoundingClientRect();
    if (cRect.width > 0 && cRect.height > 0) {
      endX = Math.min(window.innerWidth - 20, Math.max(20, cRect.left + cRect.width / 2));
      endY = Math.min(window.innerHeight - 20, Math.max(15, cRect.top + cRect.height / 2));
    }
  }

  let startX = window.innerWidth / 2;
  let startY = window.innerHeight / 2;

  if (sourceOrigin) {
    let el: HTMLElement | null = null;
    if ("clientX" in (sourceOrigin as MouseEvent) && typeof (sourceOrigin as MouseEvent).clientX === "number") {
      const mouseEv = sourceOrigin as MouseEvent;
      el = (mouseEv.currentTarget || mouseEv.target) as HTMLElement | null;
      if (!el || !el.getBoundingClientRect) {
        startX = mouseEv.clientX;
        startY = mouseEv.clientY;
      }
    } else if (sourceOrigin instanceof Element) {
      el = sourceOrigin as HTMLElement;
    }

    if (el && typeof el.getBoundingClientRect === "function") {
      const sRect = el.getBoundingClientRect();
      startX = Math.min(window.innerWidth - 25, Math.max(25, sRect.left + sRect.width / 2));
      startY = Math.min(window.innerHeight - 25, Math.max(25, sRect.top + sRect.height / 2));
    }
  }

  const safeImg = imgSrc || "/brand/lk-logo-badge.png";
  const isMobile = window.innerWidth <= 600;
  const pSize = isMobile ? 52 : 66;
  const pRadius = pSize / 2;
  const duration = 1150; // Smooth 1.15s luxury glide

  const particle = document.createElement("div");
  particle.className = "fly-particle";
  particle.setAttribute("aria-hidden", "true");
  const jar = document.createElement("img");
  jar.src = safeImg;
  jar.alt = "";
  const bee = document.createElement("img");
  bee.src = "/images/hero/bee-landed.webp";
  bee.alt = "";
  bee.className = "fly-bee";
  // Face the direction of travel (the artwork faces right).
  if (endX < startX) bee.style.transform = "translateX(-50%) scaleX(-1)";
  particle.append(jar, bee);
  document.body.appendChild(particle);

  const midX = (startX + endX) / 2;
  const dist = Math.hypot(endX - startX, endY - startY);
  const arcHeight = isMobile
    ? Math.min(Math.max(dist * 0.25, 45), 110)
    : Math.min(Math.max(dist * 0.28, 70), 220);
  const midY = Math.max(15, Math.min(startY, endY) - arcHeight);

  const p1X = startX + (midX - startX) * 0.45;
  const p1Y = startY + (midY - startY) * 0.75;
  const p2X = midX + (endX - midX) * 0.55;
  const p2Y = midY + (endY - midY) * 0.35;

  const keyframes = [
    { transform: `translate3d(${startX - pRadius}px, ${startY - pRadius}px, 0) scale(0.5)`, opacity: 0, offset: 0 },
    { transform: `translate3d(${startX - pRadius}px, ${startY - pRadius - 28}px, 0) scale(1.22)`, opacity: 1, offset: 0.12 },
    { transform: `translate3d(${p1X - pRadius}px, ${p1Y - pRadius}px, 0) scale(1.12)`, opacity: 1, offset: 0.32 },
    { transform: `translate3d(${midX - pRadius}px, ${midY - pRadius}px, 0) scale(1.0)`, opacity: 1, offset: 0.58 },
    { transform: `translate3d(${p2X - pRadius}px, ${p2Y - pRadius}px, 0) scale(0.75)`, opacity: 0.95, offset: 0.82 },
    { transform: `translate3d(${endX - pRadius}px, ${endY - pRadius}px, 0) scale(0.32)`, opacity: 0.9, offset: 0.96 },
    { transform: `translate3d(${endX - pRadius}px, ${endY - pRadius}px, 0) scale(0)`, opacity: 0, offset: 1 },
  ];

  function spawnSparkle(x: number, y: number) {
    const sp = document.createElement("div");
    sp.className = "fly-sparkle-trail";
    sp.innerHTML = "✦";
    sp.style.left = `${x}px`;
    sp.style.top = `${y}px`;
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 650);
  }

  setTimeout(() => spawnSparkle(p1X, p1Y), 240);
  setTimeout(() => spawnSparkle(midX, midY), 540);
  setTimeout(() => spawnSparkle(p2X, p2Y), 820);

  const animation = particle.animate(keyframes, {
    duration: duration,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    fill: "forwards",
  });

  animation.onfinish = () => {
    particle.remove();

    if (targetCartBtn) {
      targetCartBtn.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.4) rotate(-14deg)", offset: 0.3 },
          { transform: "scale(1.18) rotate(9deg)", offset: 0.65 },
          { transform: "scale(1)", offset: 1 },
        ],
        {
          duration: 420,
          easing: "cubic-bezier(0.175, 0.885, 0.32, 1.275)",
        }
      );

      const ripple = document.createElement("div");
      ripple.className = "fly-impact-shockwave";
      ripple.style.left = `${endX}px`;
      ripple.style.top = `${endY}px`;
      document.body.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);

      const plusOne = document.createElement("div");
      plusOne.className = "fly-plus-one";
      plusOne.textContent = "+1";
      plusOne.style.left = `${endX}px`;
      plusOne.style.top = `${endY - 10}px`;
      document.body.appendChild(plusOne);
      setTimeout(() => plusOne.remove(), 850);
    }

    const badge =
      document.getElementById("shopCartCount") ||
      document.querySelector("#header-cart-btn span.rounded-full");
    if (badge) {
      // LK honey token (resolved here: keyframe values do not reliably resolve var())
      const honey = getComputedStyle(document.documentElement).getPropertyValue("--lk-honey").trim() || "#D9A441";
      badge.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.55)", color: honey, offset: 0.5 },
          { transform: "scale(1)" },
        ],
        { duration: 320 }
      );
    }

    if (typeof onComplete === "function") onComplete();
  };
}
