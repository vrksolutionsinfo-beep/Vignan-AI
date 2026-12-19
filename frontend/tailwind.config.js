module.exports = {
  content: ["./src/**/*.{tsx,ts}"],
  theme: {
    extend: {
      colors: {
        ocean: "var(--blue)",
        navy: "var(--navy)",
        emerald: "var(--green)",
        aqua: "var(--aqua)",
        leaf: "var(--leaf)",
        softwhite: "var(--paper)",
      },
      borderRadius: { card: "20px", control: "12px" },
    },
  },
};
