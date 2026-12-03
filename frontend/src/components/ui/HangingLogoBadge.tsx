import { lazy, Suspense } from "react";

const Lanyard = lazy(() => import("./Lanyard.jsx"));

export function HangingLogoBadge() {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 hidden xl:block">
      <Suspense fallback={null}>
        <Lanyard
          frontImage="/dsa-logo.png"
          imageFit="contain"
          cardColor="#121024"
          strapColor="#262148"
          finish="holographic"
          metal="silver"
          orientation="portrait"
          anchor="left"
          size={0.32}
          strapLength={0.55}
          breeze={0}
          damping={0.6}
          interactive={true}
          intro={true}
        />
      </Suspense>
    </div>
  );
}
