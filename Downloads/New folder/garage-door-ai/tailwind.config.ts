import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["'Inter'", "ui-sans-serif", "system-ui"] },
      colors: { slate: colors.slate, emerald: colors.emerald }
    }
  },
  plugins: [],
};
export default config;
