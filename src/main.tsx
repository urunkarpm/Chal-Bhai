import React from "react";
import ReactDOM from "react-dom/client";
import { createTheme, ThemeProvider } from "@openuidev/react-ui";
import App from "./App";
import "@openuidev/react-ui/styles/index.css";
import "./styles.css";

const chalBhaiTheme = createTheme({
  interactiveAccentDefault: "#39FF88",
  background: "#07090F",
  textNeutralPrimary: "#F4F7F5",
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider mode="dark" darkTheme={chalBhaiTheme}>
      <App />
    </ThemeProvider>
  </React.StrictMode>
);
