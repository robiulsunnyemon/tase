import type React from "react";

declare module "*.css";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "ui-save-bar": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

export {};
