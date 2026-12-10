import "./styles.css";
import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import App from "./app";
import { SIMULATED_DEMO_PATH } from "./simulated-demo-steps";

const SimulatedDemo = lazy(() => import("./simulated-demo"));

const root = createRoot(document.getElementById("root")!);
root.render(
  window.location.pathname === SIMULATED_DEMO_PATH ? (
    <Suspense fallback={null}>
      <SimulatedDemo />
    </Suspense>
  ) : (
    <App />
  )
);
