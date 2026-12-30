import React from "react";
import ReactDOM from "react-dom/client";
import { ThemeProvider } from "@openuidev/react-ui";
import App from "./App";
import "@openuidev/react-ui/styles/index.css";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider mode="dark">
      <App />
    </ThemeProvider>
  </React.StrictMode>
);
