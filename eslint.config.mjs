import next from "eslint-config-next";

const config = [{ ignores: [".next/**", "art/**", "next-env.d.ts"] }, ...next];

export default config;
